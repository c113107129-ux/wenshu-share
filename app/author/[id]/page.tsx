'use client'
import { useEffect, useState, useCallback } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { sb, useMe } from '@/lib/supabase'
export default function Author() {
  const { id } = useParams<{ id: string }>(); const { me } = useMe()
  const [p, setP] = useState<any>(null); const [arts, setArts] = useState<any[]>([]); const [fc, setFc] = useState(0); const [fl, setFl] = useState(false)
  const [edit, setEdit] = useState({ pen_name: '', bio: '' }); const [msg, setMsg] = useState('')
  const load = useCallback(async () => {
    const { data } = await sb.from('profiles').select('id,pen_name,bio').eq('id', id).single(); setP(data); if (data) setEdit({ pen_name: data.pen_name, bio: data.bio || '' })
    const a = await sb.from('articles').select('id,title,created_at').eq('author_id', id).eq('status', 'published').order('created_at', { ascending: false }); setArts(a.data || [])
    const f = await sb.from('follows').select('follower_id').eq('following_id', id); setFc(f.data?.length || 0); setFl(!!me && !!f.data?.some(x => x.follower_id === me.id)) }, [id, me])
  useEffect(() => { load() }, [load])
  if (!p) return <p className="mut">找不到作者。</p>
  const follow = async () => { if (!me) { setMsg('請先登入'); return }
    fl ? await sb.from('follows').delete().eq('follower_id', me.id).eq('following_id', id) : await sb.from('follows').insert({ follower_id: me.id, following_id: id }); load() }
  const saveP = async () => { const { error } = await sb.from('profiles').update({ pen_name: edit.pen_name.trim(), bio: edit.bio }).eq('id', id); setMsg(error ? error.message : '已更新'); load() }
  return (<><h1>{p.pen_name}</h1><p>{p.bio}</p><div className="mut">追蹤者 {fc}</div>
    {me?.id !== id && <button onClick={follow}>{fl ? '取消追蹤' : '追蹤'}</button>}
    {me?.id === id && <div className="card"><input value={edit.pen_name} onChange={e => setEdit({ ...edit, pen_name: e.target.value })} /><textarea rows={3} value={edit.bio} onChange={e => setEdit({ ...edit, bio: e.target.value })} placeholder="自我介紹（請勿放真實姓名、學校、住址或聯絡方式）" /><button onClick={saveP}>儲存</button></div>}
    <div className="mut">{msg}</div><h3>作品</h3>{arts.map(a => <div className="card" key={a.id}><Link href={`/a/${a.id}`}>{a.title}</Link></div>)}</>)
}
