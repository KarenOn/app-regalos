'use client'
import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useUser } from '@/lib/useUser'
import { useCached, setCached } from '@/lib/cache'
import { K, Q } from '@/lib/queries'
import { Avatar } from '@/components/ui'
import AvatarPicker, { hasAvatars } from '@/components/AvatarPicker'

// Solo se permiten rutas internas de la app como destino
const safeNext = (n) => (n && n.startsWith('/') && !n.startsWith('//') ? n : '/')

function Welcome() {
  const user = useUser()
  const router = useRouter()
  const next = safeNext(useSearchParams().get('next'))
  const [profile] = useCached(K.profile(user.id), () => Q.profile(user.id))
  const [choice, setChoice] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { if (!hasAvatars) router.replace(next) }, [])

  const name = profile?.name || user.user_metadata?.name || ''
  const first = name.split(' ')[0]

  async function save() {
    if (!choice || busy) return
    setBusy(true); setError('')
    const { error } = await supabase.from('profiles').update({ avatar: choice }).eq('id', user.id)
    if (error) { setBusy(false); return setError('No se pudo guardar. Puedes omitir y elegirlo después en tu Perfil.') }
    setCached(K.profile(user.id), { name, avatar: choice })
    router.replace(next)
  }

  return (
    <main className="app no-tabs" style={{ paddingTop: 36 }}>
      <div className="stack" style={{ alignItems: 'center', textAlign: 'center', gap: 14 }}>
        <div style={{ padding: 8, borderRadius: '50%', background: 'var(--cream)' }}>
          <Avatar name={name} avatar={choice} size={104} />
        </div>
        <h1 className="title">¡Hola{first ? `, ${first}` : ''}! 👋</h1>
        <p className="muted" style={{ fontSize: 17, lineHeight: 1.4 }}>
          Elige un avatar para que tu grupo te reconozca.
        </p>
      </div>

      <AvatarPicker name={name} value={choice} onChange={setChoice} allowNone={false} />

      {error && <p className="error">{error}</p>}

      <div className="stack" style={{ gap: 6 }}>
        <button className="btn" disabled={!choice || busy} onClick={save}>
          {busy ? 'Guardando…' : 'Continuar'} <ArrowRight size={20} />
        </button>
        <button className="btn" style={{ background: 'transparent', color: 'var(--muted)', fontSize: 16 }} onClick={() => router.replace(next)}>
          Omitir por ahora
        </button>
        <p className="muted" style={{ fontSize: 13, textAlign: 'center' }}>Puedes cambiarlo cuando quieras en tu Perfil.</p>
      </div>
    </main>
  )
}

export default function WelcomePage() {
  return <Suspense><Welcome /></Suspense>
}
