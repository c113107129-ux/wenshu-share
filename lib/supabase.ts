'use client'
import { createClient } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
export const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
export function useMe() {
  const [me, setMe] = useState<any>(null); const [ready, setReady] = useState(false)
  useEffect(() => {
    const load = async (uid?: string) => {
      if (!uid) { setMe(null); setReady(true); return }
      const { data } = await sb.from('profiles').select('*').eq('id', uid).single()
      setMe(data); setReady(true)
    }
    sb.auth.getSession().then(({ data }) => load(data.session?.user.id))
    const { data: l } = sb.auth.onAuthStateChange((_e, s) => load(s?.user.id))
    return () => l.subscription.unsubscribe()
  }, [])
  return { me, ready }
}
