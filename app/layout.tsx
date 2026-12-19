import './globals.css'
import type { Metadata } from 'next'
import Nav from '@/components/Nav'
export const metadata: Metadata = { title: '文書共享', description: '讓文字被看見，讓想法有地方安放。' }
export default function Root({ children }: { children: React.ReactNode }) {
  return (<html lang="zh-Hant"><body><Nav /><main>{children}</main></body></html>)
}
