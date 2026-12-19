'use client'
import { useEffect, useState, useCallback } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { sb, useMe } from '@/lib/supabase'
export default function Article() {
  const { id } = useParams<{ id: string }>(); const { me } = useMe()
  const [a, setA] = useState<any>(null); const [cs, setCs] = useState<any[]>([]); const [n, setN] = useState({ l: 0, liked: false, b: false })
  const [txt, setTxt] = useState(''); const [note, setNote] = useState('')
  const load = useCallback(async () => {
    const { data } = await sb.from('articles').select('*,profiles(pen_name)').eq('id', id).single(); setA(data)
    const c = await sb.from('comments').select('*,profiles(pen_name)').eq('article_id', id).order('created_at'); setCs(c.data || [])
    const l = await sb.from('likes').select('user_id').eq('article_id', id)
    const bk = me ? await sb.from('bookmarks').select('user_id').eq('article_id', id).eq('user_id', me.id) : { data: [] }
    setN({ l: l.data?.length || 0, liked: !!me && !!l.data?.some(x => x.user_id === me.id), b: !!bk.data?.length })
  }, [id, me])
  useEffect(() => { load() }, [load])
  if (!a) return <p className="mut">找不到文章或尚未公開。</p>
  const need = () => { if (!me) { setNote('請先登入'); return true } return false }
  const tog = async (t: 'likes' | 'bookmarks', on: boolean) => { if (need()) return
    on ? await sb.from(t).delete().eq('user_id', me.id).eq('article_id', id) : await sb.from(t).insert({ user_id: me.id, article_id: id }); load() }
  const send = async () => { if (need() || !txt.trim()) return
    const { error } = await sb.from('comments').insert({ article_id: id, user_id: me.id, content: txt.trim() }); if (error) setNote(error.message); else { setTxt(''); load() } }
  const report = async (type: string, tid: string) => { if (need()) return
    const reason = prompt('檢舉原因？'); if (!reason) return
    const { error } = await sb.from('reports').insert({ reporter_id: me.id, target_type: type, target_id: tid, reason }); setNote(error ? error.message : '已送出檢舉，謝謝') }
  return (<><h1>{a.title}</h1>
    <div className="mut"><Link href={`/author/${a.author_id}`}>{a.profiles?.pen_name}</Link> · {new Date(a.created_at).toLocaleDateString('zh-TW')}</div>
    <pre>{a.content}</pre>
    <button onClick={() => tog('likes', n.liked)}>{n.liked ? '♥' : '♡'} {n.l}</button>
    <button className="ghost" onClick={() => tog('bookmarks', n.b)}>{n.b ? '已收藏' : '收藏'}</button>
    <button className="ghost" onClick={() => report('article', a.id)}>檢舉</button>
    <button className="ghost" onClick={() => navigator.clipboard?.writeText(location.href)}>複製連結</button>
    <div className="mut">{note}</div><h3>留言</h3>
    {a.comments_open ? <><textarea rows={3} value={txt} onChange={e => setTxt(e.target.value)} placeholder="友善留言…" /><button onClick={send}>送出</button></> : <p className="mut">作者已關閉留言。</p>}
    {cs.map(c => <div className="card" key={c.id}><b>{c.profiles?.pen_name}</b><div>{c.content}</div>
      <button className="ghost" onClick={() => report('comment', c.id)}>檢舉</button>
      {me && (me.id === c.user_id || me.id === a.author_id || ['admin', 'moderator'].includes(me.role)) && <button className="ghost" onClick={async () => { await sb.from('comments').delete().eq('id', c.id); load() }}>刪除</button>}</div>)}</>)
}
