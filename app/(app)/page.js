'use client'
import { useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CalendarHeart, ArrowRight, Plus, Ticket, Users, X, Archive, ChevronDown } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useUser } from '@/lib/useUser'
import { useCached, fetchKey } from '@/lib/cache'
import { K, Q } from '@/lib/queries'
import { daysLeft, formatDate, softColor, errorText } from '@/lib/utils'
import { Loading, AvatarStack, LoadError } from '@/components/ui'

const sortKey = (g) => { const d = daysLeft(g.event_date); return d === null || d < 0 ? 9999 : d }

export default function Home() {
  const user = useUser()
  const router = useRouter()
  const [groups, reloadGroups, groupsError] = useCached(K.groups, Q.groups)
  const [panel, setPanel] = useState(null) // 'crear' | 'unirse'
  const [name, setName] = useState('')
  const [date, setDate] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [showArchived, setShowArchived] = useState(false)
  const lock = useRef(false)

  const active = (groups || []).filter((g) => !g.archived).sort((a, b) => sortKey(a) - sortKey(b))
  const archived = (groups || []).filter((g) => g.archived)
  const [featured, ...others] = active
  const [progress] = useCached(featured ? K.progress(featured.id) : null, () => Q.progress(featured.id))
  const [featMembers] = useCached(featured ? K.members(featured.id) : null, () => Q.members(featured.id))

  async function submit(e) {
    e.preventDefault()
    if (lock.current) return
    lock.current = true; setError(''); setBusy(true)
    const { data, error } = panel === 'crear'
      ? await supabase.rpc('create_group', { p_name: name, p_date: date || null })
      : await supabase.rpc('join_group', { p_code: code })
    if (error) { lock.current = false; setBusy(false); return setError(errorText(error.message)) }
    fetchKey(K.groups, Q.groups).catch(() => {})
    router.push(`/grupo/${data}`) // el botón sigue en "Un momento…" hasta que cambia la pantalla
  }

  if (!groups) return groupsError ? <LoadError error={groupsError} onRetry={reloadGroups} /> : <Loading />
  const firstName = (user.user_metadata?.name || '').split(' ')[0]
  const members = (g) => g.group_members?.[0]?.count ?? 0

  return (
    <main className="app">
      <header>
        <p className="sub">Hola{firstName ? `, ${firstName}` : ''} 👋</p>
        <h1 className="title">Tus grupos</h1>
      </header>

      {!featured && (
        <div className="empty">
          <Users size={34} color="var(--accent)" />
          No tienes grupos activos.<br />Crea uno o únete con un código.
        </div>
      )}

      {featured && (
        <section className="featured">
          <div className="row between" style={{ minHeight: 34 }}>
            {featured.event_date && daysLeft(featured.event_date) >= 0 ? (
              <span className="row" style={{ gap: 6, padding: '7px 12px', borderRadius: 16, background: 'var(--pink)', color: '#2A2138', fontWeight: 800, fontSize: 13 }}>
                <CalendarHeart size={16} />
                {daysLeft(featured.event_date) === 0 ? '¡Es hoy!' : `Faltan ${daysLeft(featured.event_date)} días`}
              </span>
            ) : <span />}
            {featMembers && <AvatarStack names={featMembers.map((m) => m.name)} border="var(--purple)" />}
          </div>
          <div>
            <h2 style={{ fontSize: 26, fontWeight: 900 }}>{featured.name}</h2>
            <p style={{ opacity: 0.8, fontWeight: 600 }}>
              {members(featured)} {members(featured) === 1 ? 'persona' : 'personas'}
              {featured.event_date ? ` · ${formatDate(featured.event_date)}` : ''}
            </p>
          </div>
          {progress && Number(progress.total) > 0 && (
            <div className="stack" style={{ gap: 8 }}>
              <div className="row between" style={{ fontSize: 14, fontWeight: 700 }}>
                <span>Regalos apartados</span>
                <span style={{ color: '#FFECD6', fontWeight: 900 }}>{progress.taken} de {progress.total}</span>
              </div>
              <div className="track"><div style={{ width: `${(progress.taken / progress.total) * 100}%` }} /></div>
            </div>
          )}
          <Link href={`/grupo/${featured.id}`} className="btn sm" style={{ background: '#FFFFFF', color: '#7A4C9F' }}>
            Ver listas del grupo <ArrowRight size={18} />
          </Link>
        </section>
      )}

      {others.length > 0 && (
        <section className="stack">
          <h2 className="section-title">Otros grupos</h2>
          {others.map((g) => (
            <Link key={g.id} href={`/grupo/${g.id}`} className="card row" style={{ gap: 14 }}>
              <div className="icon-box" style={{ background: softColor(g.name) }}><Users size={24} /></div>
              <div className="grow">
                <p style={{ fontSize: 17, fontWeight: 800 }}>{g.name}</p>
                <p className="muted" style={{ fontSize: 14 }}>
                  {members(g)} personas{g.event_date ? ` · ${formatDate(g.event_date)}` : ''}
                </p>
              </div>
              <ArrowRight size={20} color="var(--muted)" />
            </Link>
          ))}
        </section>
      )}

      {archived.length > 0 && (
        <section className="stack">
          <button className="row" style={{ gap: 8, fontWeight: 800, color: 'var(--muted)' }} onClick={() => setShowArchived(!showArchived)}>
            <Archive size={18} /> Archivados · {archived.length}
            <ChevronDown size={18} style={{ transform: showArchived ? 'rotate(180deg)' : 'none' }} />
          </button>
          {showArchived && archived.map((g) => (
            <Link key={g.id} href={`/grupo/${g.id}`} className="card row" style={{ gap: 14, opacity: 0.7 }}>
              <div className="icon-box" style={{ background: 'var(--line)' }}><Archive size={22} /></div>
              <div className="grow">
                <p style={{ fontSize: 17, fontWeight: 800 }}>{g.name}</p>
                <p className="muted" style={{ fontSize: 14 }}>{members(g)} personas</p>
              </div>
              <ArrowRight size={20} color="var(--muted)" />
            </Link>
          ))}
        </section>
      )}

      {!panel && (
        <div className="row">
          <button className="btn soft sm" onClick={() => setPanel('crear')}><Plus size={18} /> Crear grupo</button>
          <button className="btn blue sm" onClick={() => setPanel('unirse')}><Ticket size={18} /> Unirme</button>
        </div>
      )}

      {panel && (
        <form className="card stack" style={{ gap: 16 }} onSubmit={submit}>
          <div className="row between">
            <h2 className="section-title">{panel === 'crear' ? 'Nuevo grupo' : 'Unirme a un grupo'}</h2>
            <button type="button" className="icon-btn" aria-label="Cerrar" onClick={() => { setPanel(null); setError('') }}><X size={20} /></button>
          </div>
          {panel === 'crear' ? (
            <>
              <div className="field">
                <label htmlFor="gname">Nombre del grupo</label>
                <div className="input"><input id="gname" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Navidad en familia 🎄" /></div>
              </div>
              <div className="field">
                <label htmlFor="gdate">Fecha del evento (opcional)</label>
                <div className="input"><input id="gdate" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
              </div>
            </>
          ) : (
            <div className="field">
              <label htmlFor="gcode">Código de invitación</label>
              <div className="input">
                <input id="gcode" required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Ej. NAV624" maxLength={6}
                  style={{ letterSpacing: 4, fontWeight: 900, fontSize: 20 }} />
              </div>
            </div>
          )}
          {error && <p className="error">{error}</p>}
          <button className="btn" disabled={busy}>{busy ? 'Un momento…' : panel === 'crear' ? 'Crear grupo' : 'Unirme'}</button>
        </form>
      )}
    </main>
  )
}
