'use client'
import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { sb, useMe } from '@/lib/supabase'
export default function Admin() {
  const { me, ready } = useMe(); const [rs, setRs] = useState<any[]>([]); const [ms, setMs] = useState<any[]>([]); const [logs, setLogs] = useState<any[]>([]); const [msg, setMsg] = useState('')
  const isAdmin = me?.role === 'admin'; const ok = me && ['admin', 'moderator'].includes(me.role)
  const load = useCallback(async () => { if (!ok) return
    setRs((await sb.from('reports').select('*').order('created_at', { ascending: false }).limit(100)).data || [])
    if (isAdmin) { setMs((await sb.from('profiles').select('id,pen_name,role').order('created_at', { ascending: false }).limit(100)).data || [])
      setLogs((await sb.from('moderation_logs').select('*').order('created_at', { ascending: false }).limit(50)).data || []) } }, [ok, isAdmin])
  useEffect(() => { load() }, [load])
  if (!ready) return null
  if (!ok) return <p>沒有權限。</p>
  const act = async (fn: string, args: any) => { const { error } = await sb.rpc(fn, args); setMsg(error ? error.message : '完成'); load() }
  return (<><h1>管理後台</h1><div className="mut">{msg}</div><h3>檢舉</h3>
    {rs.map(r => <div className="card" key={r.id}>［{r.status}］{r.target_type} · {r.reason}<br />
      {r.target_type === 'article' && <Link href={`/a/${r.target_id}`}>查看文章</Link>}<br />
      <button className="ghost" onClick={() => act('mod_resolve_report', { rid: r.id, new_status: 'processing', hide_target: false })}>處理中</button>
      <button onClick={() => act('mod_resolve_report', { rid: r.id, new_status: 'resolved', hide_target: true })}>下架/刪除並結案</button>
      <button className="ghost" onClick={() => act('mod_resolve_report', { rid: r.id, new_status: 'dismissed', hide_target: false })}>不成立</button></div>)}
    {isAdmin && <><h3>會員角色</h3>{ms.map(m => <div className="card" key={m.id}>{m.pen_name}
      <select value={m.role} disabled={m.id === me.id} onChange={e => act('admin_set_role', { target: m.id, new_role: e.target.value })}><option value="member">member</option><option value="moderator">moderator</option><option value="admin">admin</option></select></div>)}
      <h3>管理紀錄</h3>{logs.map(l => <div className="mut" key={l.id}>{new Date(l.created_at).toLocaleString('zh-TW')} · {l.action} · {l.note}</div>)}</>}</>)
}
