import './globals.css'
import type { Metadata, Viewport } from 'next'
import Nav from '@/components/Nav'

export const viewport: Viewport = {
  themeColor: '#000000',
}

export const metadata: Metadata = {
  title: '文書共享',
  description: '讓文字被看見，讓想法有地方安放。',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: '文書共享',
  },
  icons: {
    apple: '/icon-192x192.png',
  },
}

export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hant">
      <body>
        <Nav />
        <main>{children}</main>
      </body>
    </html>
  )
}
