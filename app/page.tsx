'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { sb, useMe } from '@/lib/supabase'
export default function Home() {
  const { me, ready } = useMe()
  const [list, setList] = useState<any[]>([]); const [cats, setCats] = useState<any[]>([])
  const [cat, setCat] = useState(''); const [q, setQ] = useState(''); const [hot, setHot] = useState(false)
  const [f, setF] = useState({ email: '', pw: '', pen: '' }); const [msg, setMsg] = useState('')
  useEffect(() => { sb.from('categories').select('*').then(r => setCats(r.data || [])) }, [])
  useEffect(() => {
    (async () => {
      if (hot) { const { data } = await sb.from('hot_articles').select('id,title,content,created_at,author_id').order('score', { ascending: false }).limit(20); setList(data || []); return }
      let qb = sb.from('articles').select('id,title,content,created_at,author_id,profiles(pen_name)').eq('status', 'published').order('created_at', { ascending: false }).limit(50)
      if (cat) qb = qb.eq('category_id', cat)
      if (q.trim()) qb = qb.ilike('title', `%${q.trim().replace(/[%,]/g, '')}%`)
      const { data } = await qb; setList(data || [])
    })()
  }, [cat, q, hot])
  const auth = async (signup: boolean) => {
    setMsg('')
    const r = signup ? await sb.auth.signUp({ email: f.email, password: f.pw, options: { data: { pen_name: f.pen } } }) : await sb.auth.signInWithPassword({ email: f.email, password: f.pw })
    setMsg(r.error ? r.error.message : signup ? '註冊成功，請至信箱完成驗證後登入' : '')
  }
  return (<>
    <h1>文書共享</h1><p className="mut">讓文字被看見，讓想法有地方安放。</p>
    {ready && !me && <div className="card"><b>登入 / 註冊</b>
      <input placeholder="Email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} />
      <input type="password" placeholder="密碼（至少 6 字元）" value={f.pw} onChange={e => setF({ ...f, pw: e.target.value })} />
      <input placeholder="公開筆名（註冊用，不要用真實姓名）" value={f.pen} onChange={e => setF({ ...f, pen: e.target.value })} />
      <button onClick={() => auth(false)}>登入</button><button className="ghost" onClick={() => auth(true)}>註冊</button><div className="mut">{msg}</div><a className="mut" href="/reset">忘記密碼？</a></div>}
    <input placeholder="搜尋標題…" value={q} onChange={e => setQ(e.target.value)} />
    <div><button className={cat === '' && !hot ? '' : 'ghost'} onClick={() => { setCat(''); setHot(false) }}>最新</button>
      <button className={hot ? '' : 'ghost'} onClick={() => setHot(true)}>熱門</button>
      {cats.map(c => <button key={c.id} className={String(c.id) === cat ? '' : 'ghost'} onClick={() => { setHot(false); setCat(String(c.id)) }}>{c.name}</button>)}</div>
    {list.map(a => <div className="card" key={a.id}><Link href={`/a/${a.id}`}><h3 style={{ margin: 0 }}>{a.title}</h3></Link>
      <div className="mut">{a.profiles?.pen_name && <Link href={`/author/${a.author_id}`}>{a.profiles.pen_name}</Link>} · {new Date(a.created_at).toLocaleDateString('zh-TW')}</div>
      <p>{a.content.slice(0, 100)}…</p></div>)}
    {!list.length && <p className="mut">目前沒有文章。</p>}</>)
}
