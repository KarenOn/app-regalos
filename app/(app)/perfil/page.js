'use client'
import { useEffect, useState } from 'react'
import { useCached, setCached, getCached } from '@/lib/cache'
import { K, Q } from '@/lib/queries'
import { User, LogOut, Check, Sun, Moon, SunMoon } from 'lucide-react'
import { getTheme, setTheme } from '@/lib/theme'
import { supabase } from '@/lib/supabase'
import { useUser } from '@/lib/useUser'
import { Avatar } from '@/components/ui'
import AVATARS from '@/lib/avatars.json'

export default function ProfilePage() {
  const user = useUser()
  const [profile] = useCached(K.profile(user.id), () => Q.profile(user.id))
  const [name, setName] = useState(profile?.name || user.user_metadata?.name || '')
  const [avatar, setAvatar] = useState(profile?.avatar || null)
  const [saved, setSaved] = useState(false)
  const [avatarError, setAvatarError] = useState('')
  const [theme, setThemeState] = useState('auto')

  useEffect(() => { setThemeState(getTheme()) }, [])
  const pickTheme = (t) => { setTheme(t); setThemeState(t) }

  useEffect(() => {
    if (!profile) return
    setName(profile.name)
    setAvatar(profile.avatar)
  }, [profile])

  // Después de un cambio, refresca los grupos para que se vea el nombre/avatar nuevo
  const refreshGroups = () => {
    for (const g of getCached(K.groups) || []) Q.members(g.id).then((m) => setCached(K.members(g.id), m)).catch(() => {})
  }

  async function save(e) {
    e.preventDefault()
    await supabase.from('profiles').update({ name: name.trim() }).eq('id', user.id)
    setCached(K.profile(user.id), { ...profile, name: name.trim() })
    await supabase.auth.updateUser({ data: { name: name.trim() } })
    refreshGroups()
    setSaved(true); setTimeout(() => setSaved(false), 2000)
  }

  async function pickAvatar(file) {
    const before = avatar
    setAvatar(file); setAvatarError('')
    const { error } = await supabase.from('profiles').update({ avatar: file }).eq('id', user.id)
    if (error) {
      setAvatar(before)
      return setAvatarError(/avatar/i.test(error.message) ? 'Falta ejecutar en Supabase el archivo 04-avatares.sql.' : 'No se pudo guardar. Intenta de nuevo.')
    }
    setCached(K.profile(user.id), { ...profile, avatar: file })
    refreshGroups()
  }

  return (
    <main className="app">
      <h1 className="title">Perfil</h1>
      <div className="row" style={{ gap: 14 }}>
        <Avatar name={name} avatar={avatar} size={72} />
        <div className="grow">
          <p style={{ fontSize: 20, fontWeight: 900 }}>{name || 'Sin nombre'}</p>
          <p className="muted" style={{ fontSize: 15 }}>{user.email}</p>
        </div>
      </div>

      {AVATARS.length > 0 && (
        <div className="field">
          <span className="label">Elige tu avatar</span>
          <div className="avatar-grid" role="radiogroup" aria-label="Avatar">
            <button role="radio" aria-checked={!avatar} className={'avatar-option' + (!avatar ? ' on' : '')} onClick={() => pickAvatar(null)} aria-label="Solo mi inicial">
              <Avatar name={name} size={56} />
            </button>
            {AVATARS.map((file) => (
              <button key={file} role="radio" aria-checked={avatar === file} className={'avatar-option' + (avatar === file ? ' on' : '')} onClick={() => pickAvatar(file)}>
                <Avatar name={name} avatar={file} size={56} />
                {avatar === file && <span className="avatar-check"><Check size={14} strokeWidth={3} /></span>}
              </button>
            ))}
          </div>
          {avatarError && <p className="error">{avatarError}</p>}
        </div>
      )}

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
