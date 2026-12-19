-- 文書共享 v1.2 核心資料庫（可重複執行；尚未在實際 Supabase 專案測試）
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  pen_name text not null check (char_length(pen_name) between 1 and 30),
  bio text default '' check (char_length(bio) <= 500),
  avatar_url text,
  role text not null default 'member' check (role in ('member','moderator','admin')),
  banned boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id serial primary key, name text not null unique, slug text not null unique
);
insert into public.categories(name,slug) values
 ('生活','life'),('文學','literature'),('日記','diary'),('閱讀','reading')
on conflict do nothing;

create table if not exists public.articles (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  content text not null default '',
  category_id int references public.categories(id),
  status text not null default 'draft'
    check (status in ('draft','published','hidden','under_review','rejected','deleted')),
  comments_open boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null references public.articles(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 1000),
  created_at timestamptz not null default now()
);
create table if not exists public.likes (
  user_id uuid references public.profiles(id) on delete cascade,
  article_id uuid references public.articles(id) on delete cascade,
  primary key (user_id, article_id)
);
create table if not exists public.bookmarks (
  user_id uuid references public.profiles(id) on delete cascade,
  article_id uuid references public.articles(id) on delete cascade,
  primary key (user_id, article_id)
);
create table if not exists public.follows (
  follower_id uuid references public.profiles(id) on delete cascade,
  following_id uuid references public.profiles(id) on delete cascade,
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('article','comment','profile')),
  target_id uuid not null,
  reason text not null check (char_length(reason) between 1 and 500),
  status text not null default 'open' check (status in ('open','processing','resolved','dismissed')),
  created_at timestamptz not null default now()
);
create table if not exists public.moderation_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references public.profiles(id),
  action text not null,
  target_id uuid,
  note text,
  created_at timestamptz not null default now()
);

-- 角色判斷（security definer 避免 RLS 遞迴）
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as
$$ select coalesce((select role from public.profiles where id = auth.uid() and not banned), 'guest') $$;

-- 註冊時自動建立 profile
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, pen_name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data->>'pen_name',''), '作者' || substr(new.id::text,1,6)));
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 防止一般會員改自己的 role / banned
create or replace function public.protect_profile_cols() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.role is distinct from old.role or new.banned is distinct from old.banned)
     and coalesce(current_setting('app.admin_rpc', true),'') <> 'on' then
    raise exception 'role/banned 只能由管理函式修改';
  end if;
  return new;
end $$;
drop trigger if exists protect_profile on public.profiles;
create trigger protect_profile before update on public.profiles
  for each row execute function public.protect_profile_cols();

-- 管理員專用：調整他人角色（不可改自己）
create or replace function public.admin_set_role(target uuid, new_role text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.my_role() <> 'admin' then raise exception '需要管理員權限'; end if;
  if target = auth.uid() then raise exception '不能修改自己的權限'; end if;
  if new_role not in ('member','moderator','admin') then raise exception '無效角色'; end if;
  perform set_config('app.admin_rpc','on',true);
  update public.profiles set role = new_role where id = target;
  insert into public.moderation_logs(admin_id,action,target_id,note)
    values (auth.uid(),'set_role',target,new_role);
end $$;

-- 管理員/版主：處理檢舉與下架文章
create or replace function public.mod_resolve_report(rid uuid, new_status text, hide_target boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare r public.reports;
begin
  if public.my_role() not in ('admin','moderator') then raise exception '需要管理權限'; end if;
  if new_status not in ('processing','resolved','dismissed') then raise exception '無效狀態'; end if;
  select * into r from public.reports where id = rid;
  if not found then raise exception '檢舉不存在'; end if;
  update public.reports set status = new_status where id = rid;
  if hide_target and r.target_type = 'article' then
    update public.articles set status = 'hidden' where id = r.target_id;
  elsif hide_target and r.target_type = 'comment' then
    delete from public.comments where id = r.target_id;
  end if;
  insert into public.moderation_logs(admin_id,action,target_id,note)
    values (auth.uid(),'report_'||new_status,r.target_id,r.target_type);
end $$;

-- 熱門排行（含時間衰減，僅公開文章）
create or replace view public.hot_articles as
select a.*,
  (3*coalesce(l.c,0) + 2*coalesce(c.c,0) + 2*coalesce(b.c,0))
  / power(extract(epoch from (now()-a.created_at))/86400 + 2, 1.3) as score
from public.articles a
left join (select article_id, count(*) c from public.likes group by 1) l on l.article_id=a.id
left join (select article_id, count(*) c from public.comments group by 1) c on c.article_id=a.id
left join (select article_id, count(*) c from public.bookmarks group by 1) b on b.article_id=a.id
where a.status='published';

-- RLS
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.articles enable row level security;
alter table public.comments enable row level security;
alter table public.likes enable row level security;
alter table public.bookmarks enable row level security;
alter table public.follows enable row level security;
alter table public.reports enable row level security;
alter table public.moderation_logs enable row level security;

drop policy if exists p_prof_read on public.profiles;
create policy p_prof_read on public.profiles for select using (true);
drop policy if exists p_prof_upd on public.profiles;
create policy p_prof_upd on public.profiles for update using (auth.uid()=id) with check (auth.uid()=id);

drop policy if exists p_cat_read on public.categories;
create policy p_cat_read on public.categories for select using (true);

drop policy if exists p_art_read on public.articles;
create policy p_art_read on public.articles for select using (
  status='published' or author_id=auth.uid() or public.my_role() in ('admin','moderator'));
drop policy if exists p_art_ins on public.articles;
create policy p_art_ins on public.articles for insert with check (
  author_id=auth.uid() and public.my_role() <> 'guest' and status in ('draft','published'));
drop policy if exists p_art_upd on public.articles;
create policy p_art_upd on public.articles for update
  using (author_id=auth.uid() and status <> 'hidden') 
  with check (author_id=auth.uid() and status in ('draft','published','deleted'));

drop policy if exists p_com_read on public.comments;
create policy p_com_read on public.comments for select using (true);
drop policy if exists p_com_ins on public.comments;
create policy p_com_ins on public.comments for insert with check (
  user_id=auth.uid() and public.my_role() <> 'guest'
  and exists (select 1 from public.articles a where a.id=article_id and a.status='published' and a.comments_open));
drop policy if exists p_com_del on public.comments;
create policy p_com_del on public.comments for delete using (
  user_id=auth.uid()
  or exists (select 1 from public.articles a where a.id=article_id and a.author_id=auth.uid())
  or public.my_role() in ('admin','moderator'));

do $$ declare t text; begin
  foreach t in array array['likes','bookmarks'] loop
    execute format('drop policy if exists p_%1$s_all on public.%1$s', t);
    execute format('create policy p_%1$s_all on public.%1$s for all using (user_id=auth.uid()) with check (user_id=auth.uid())', t);
  end loop;
end $$;
drop policy if exists p_like_read on public.likes;
create policy p_like_read on public.likes for select using (true);

drop policy if exists p_fol_read on public.follows;
create policy p_fol_read on public.follows for select using (true);
drop policy if exists p_fol_w on public.follows;
create policy p_fol_w on public.follows for all using (follower_id=auth.uid()) with check (follower_id=auth.uid());

drop policy if exists p_rep_ins on public.reports;
create policy p_rep_ins on public.reports for insert with check (reporter_id=auth.uid() and status='open');
drop policy if exists p_rep_read on public.reports;
create policy p_rep_read on public.reports for select using (
  reporter_id=auth.uid() or public.my_role() in ('admin','moderator'));
-- reports 無 update/delete policy：狀態只能經 mod_resolve_report 修改

drop policy if exists p_log_read on public.moderation_logs;
create policy p_log_read on public.moderation_logs for select using (public.my_role()='admin');
-- moderation_logs 無 insert policy：只能由 security definer 函式寫入

-- 創辦人第一次設定（把信箱換成你的，於 SQL Editor 單獨執行；此時 auth.uid() 為空，需走 trigger 繞過）
-- select set_config('app.admin_rpc','on',false);
-- update public.profiles set role='admin' where id=(select id from auth.users where email='創辦人註冊信箱');
