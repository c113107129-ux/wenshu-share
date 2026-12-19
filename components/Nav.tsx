'use client'
import Link from 'next/link'
import { sb, useMe } from '@/lib/supabase'
export default function Nav() {
  const { me } = useMe()
  return (<nav><b>📖 文書共享</b><Link href="/">首頁</Link>
    {me && <Link href="/studio">創作</Link>}
    {me && <Link href={`/author/${me.id}`}>我的頁面</Link>}
    {me && ['admin', 'moderator'].includes(me.role) && <Link href="/admin">管理</Link>}
    {me && <button className="ghost" onClick={() => sb.auth.signOut()}>登出（{me.pen_name}）</button>}</nav>)
}
