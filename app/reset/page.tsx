'use client'
import { useEffect, useState } from 'react'
import { sb } from '@/lib/supabase'
export default function Reset() {
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [rec, setRec] = useState(false); const [msg, setMsg] = useState('')
  useEffect(() => { const { data } = sb.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY') setRec(true) }); return () => data.subscription.unsubscribe() }, [])
  const send = async () => { const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/reset' }); setMsg(error ? error.message : '若此信箱已註冊，重設連結已寄出') }
  const save = async () => { if (pw.length < 6) { setMsg('密碼至少 6 字元'); return }
    const { error } = await sb.auth.updateUser({ password: pw }); setMsg(error ? error.message : '密碼已更新，請回首頁'); if (!error) setPw('') }
  return (<><h1>重設密碼</h1>{rec ? <div className="card"><input type="password" placeholder="新密碼" value={pw} onChange={e => setPw(e.target.value)} /><button onClick={save}>更新密碼</button></div>
    : <div className="card"><input placeholder="註冊用 Email" value={email} onChange={e => setEmail(e.target.value)} /><button onClick={send}>寄送重設連結</button></div>}<div className="mut">{msg}</div></>)
}
