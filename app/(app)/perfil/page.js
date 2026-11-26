'use client'
import { useEffect, useState } from 'react'
import { useCached, setCached } from '@/lib/cache'
import { K, Q } from '@/lib/queries'
import { User, LogOut, Check, Sun, Moon, SunMoon } from 'lucide-react'
import { getTheme, setTheme } from '@/lib/theme'
import { supabase } from '@/lib/supabase'
import { useUser } from '@/lib/useUser'
import { Avatar } from '@/components/ui'

export default function ProfilePage() {
  const user = useUser()
  const [savedName] = useCached(K.profile(user.id), () => Q.profile(user.id))
  const [name, setName] = useState(savedName || user.user_metadata?.name || '')
  const [saved, setSaved] = useState(false)
  const [theme, setThemeState] = useState('auto')

  useEffect(() => { setThemeState(getTheme()) }, [])
  const pickTheme = (t) => { setTheme(t); setThemeState(t) }

  useEffect(() => { if (savedName !== undefined) setName(savedName) }, [savedName])

  async function save(e) {
    e.preventDefault()
    await supabase.from('profiles').update({ name: name.trim() }).eq('id', user.id)
    setCached(K.profile(user.id), name.trim())
    await supabase.auth.updateUser({ data: { name: name.trim() } })
    setSaved(true); setTimeout(() => setSaved(false), 2000)
  }

  return (
    <main className="app">
      <h1 className="title">Perfil</h1>
      <div className="row" style={{ gap: 14 }}>
        <Avatar name={name} size={64} />
        <div className="grow">
          <p style={{ fontSize: 20, fontWeight: 900 }}>{name || 'Sin nombre'}</p>
          <p className="muted" style={{ fontSize: 15 }}>{user.email}</p>
        </div>
      </div>

      <form className="stack" style={{ gap: 16 }} onSubmit={save}>
        <div className="field">
          <label htmlFor="name">Tu nombre</label>
          <div className="input"><User size={20} /><input id="name" value={name} onChange={(e) => setName(e.target.value)} /></div>
        </div>
        <button className="btn">{saved ? <><Check size={20} /> ¡Guardado!</> : 'Guardar nombre'}</button>
      </form>

      <div className="field">
        <span className="label">Apariencia</span>
        <div className="segmented" role="radiogroup" aria-label="Apariencia">
          {[['auto', 'Automático', SunMoon], ['light', 'Claro', Sun], ['dark', 'Oscuro', Moon]].map(([v, l, Icon]) => (
            <button key={v} role="radio" aria-checked={theme === v} className={theme === v ? 'on' : ''} onClick={() => pickTheme(v)}>
              <Icon size={18} /> {l}
            </button>
          ))}
        </div>
        <p className="muted" style={{ fontSize: 13 }}>Automático usa el mismo modo que tu celular.</p>
      </div>

      <button className="btn outline" onClick={() => supabase.auth.signOut()}><LogOut size={20} /> Cerrar sesión</button>

    </main>
  )
}
