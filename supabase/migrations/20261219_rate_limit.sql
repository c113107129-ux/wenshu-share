-- 垃圾內容防護：頻率限制（可重複執行）
create or replace function public.rate_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int; lim int; win interval; uid uuid;
begin
  if tg_table_name = 'comments' then uid := new.user_id; lim := 6; win := interval '1 minute';
    select count(*) into n from public.comments where user_id=uid and created_at > now()-win;
  elsif tg_table_name = 'articles' then uid := new.author_id; lim := 10; win := interval '1 hour';
    select count(*) into n from public.articles where author_id=uid and created_at > now()-win;
  elsif tg_table_name = 'reports' then uid := new.reporter_id; lim := 10; win := interval '1 hour';
    select count(*) into n from public.reports where reporter_id=uid and created_at > now()-win;
  end if;
  if n >= lim then raise exception '操作太頻繁，請稍後再試'; end if;
  return new;
end $$;
drop trigger if exists rl_comments on public.comments;
create trigger rl_comments before insert on public.comments for each row execute function public.rate_limit();
drop trigger if exists rl_articles on public.articles;
create trigger rl_articles before insert on public.articles for each row execute function public.rate_limit();
drop trigger if exists rl_reports on public.reports;
create trigger rl_reports before insert on public.reports for each row execute function public.rate_limit();
-- 同一人對同一目標只能檢舉一次
create unique index if not exists reports_once on public.reports(reporter_id, target_type, target_id);
