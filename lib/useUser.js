'use client'
import { createContext, useContext, useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { supabase } from './supabase'
import { clearCache } from './cache'
import { prefetchAll } from './queries'

const UserContext = createContext(null)

// Revisa la sesión UNA sola vez para toda la app (no en cada pestaña)
export function UserProvider({ children, fallback = null }) {
  const [user, setUser] = useState(null)
  const router = useRouter()
  const path = usePathname()

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const u = data.session?.user ?? null
      if (!u) return router.replace('/login?next=' + encodeURIComponent(path))
      setUser(u)
      prefetchAll(u.id)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') { clearCache(); router.replace('/login') }
      else if (session?.user) setUser(session.user)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  if (!user) return fallback
  return <UserContext.Provider value={user}>{children}</UserContext.Provider>
}

export function useUser() {
  return useContext(UserContext)
}
