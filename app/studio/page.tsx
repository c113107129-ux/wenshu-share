'use client'
import { useEffect, useState, useCallback } from 'react'
import { sb, useMe } from '@/lib/supabase'
const blank = { id: '', title: '', content: '', category_id: '', comments_open: true }
export default function Studio() {
  const { me, ready } = useMe(); const [mine, setMine] = useState<any[]>([]); const [cats, setCats] = useState<any[]>([]); const [e, setE] = useState<any>(blank); const [msg, setMsg] = useState('')
  const load = useCallback(async () => { if (!me) return
    const { data } = await sb.from('articles').select('*').eq('author_id', me.id).neq('status', 'deleted').order('updated_at', { ascending: false }); setMine(data || []) }, [me])
  useEffect(() => { load(); sb.from('categories').select('*').then(r => setCats(r.data || [])) }, [load])
  if (ready && !me) return <p>請先登入。</p>
  const save = async (status: string) => {
    if (!e.title.trim()) { setMsg('請輸入標題'); return }
    const row: any = { title: e.title.trim(), content: e.content, category_id: e.category_id ? Number(e.category_id) : null, comments_open: e.comments_open, status, updated_at: new Date().toISOString() }
    const r = e.id ? await sb.from('articles').update(row).eq('id', e.id).select().single() : await sb.from('articles').insert({ ...row, author_id: me.id }).select().single()
    if (r.error) { setMsg(r.error.message); return }
    setE({ ...blank, ...r.data, category_id: r.data.category_id ?? '' }); setMsg(status === 'published' ? '已發布' : '草稿已儲存'); load() }
  const del = async (id: string) => { if (!confirm('確定刪除？')) return; await sb.from('articles').update({ status: 'deleted' }).eq('id', id); if (e.id === id) setE(blank); load() }
  return (<><h1>創作中心</h1>
    <input placeholder="標題" value={e.title} onChange={x => setE({ ...e, title: x.target.value })} />
    <select value={e.category_id} onChange={x => setE({ ...e, category_id: x.target.value })}><option value="">未分類</option>{cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
    <textarea rows={14} placeholder="開始寫作…" value={e.content} onChange={x => setE({ ...e, content: x.target.value })} />
    <label><input type="checkbox" style={{ width: 'auto' }} checked={e.comments_open} onChange={x => setE({ ...e, comments_open: x.target.checked })} /> 開放留言</label><br />
    <button className="ghost" onClick={() => save('draft')}>存草稿</button><button onClick={() => save('published')}>發布</button>
    <button className="ghost" onClick={() => setE(blank)}>新文章</button><div className="mut">{msg}</div>
    <h3>我的文章</h3>{mine.map(a => <div className="card" key={a.id}><b>{a.title}</b> <span className="mut">［{a.status}］</span><br />
      <button className="ghost" onClick={() => setE({ ...a, category_id: a.category_id ?? '' })}>編輯</button>
      <button className="ghost" onClick={() => del(a.id)}>刪除</button>{a.status === 'hidden' && <span className="mut"> 已被管理員隱藏</span>}</div>)}</>)
}
