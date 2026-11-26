'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { Copy, Check, MessageCircle, Share2, ArrowRight, Settings, Archive, ArchiveRestore, Trash2, LogOut, X } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useUser } from '@/lib/useUser'
import { useCached, setCached, fetchKey } from '@/lib/cache'
import { K, Q } from '@/lib/queries'
import { formatDate, errorText } from '@/lib/utils'
import { Avatar, BackButton, Loading, LoadError, useConfirm } from '@/components/ui'

export default function GroupPage() {
  const { id } = useParams()
  const user = useUser()
  const [group, reloadGroup, groupError] = useCached(K.group(id), () => Q.group(id))
  const [rawMembers, reloadMembers, membersError] = useCached(K.members(id), () => Q.members(id))
  const [myGifts] = useCached(K.myGifts, () => Q.myGifts(user.id))
  const [inGroup] = useCached(K.groupGiftIds(id), () => Q.groupGiftIds(id))
  const [copied, setCopied] = useState(false)
  const [settings, setSettings] = useState(false)
  const [edit, setEdit] = useState({ name: '', date: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()
  const [confirmEl, ask] = useConfirm()

  useEffect(() => { if (group) setEdit({ name: group.name, date: group.event_date || '' }) }, [group])

  const members = [...(rawMembers || [])].sort((a, b) => (a.id === user.id ? -1 : b.id === user.id ? 1 : a.name.localeCompare(b.name)))
  const setGroup = (g) => { setCached(K.group(id), g); fetchKey(K.groups, Q.groups).catch(() => {}) }

  if (group === null) return <main className="app"><BackButton href="/" /><div className="empty">No encontramos este grupo.</div></main>
  if (!group) return groupError ? <LoadError error={groupError} onRetry={reloadGroup} /> : <Loading />

  const link = typeof window !== 'undefined' ? `${window.location.origin}/unirse/${group.invite_code}` : ''
  const message = `¡Únete a "${group.name}" para ver nuestras listas de regalos! 🎁 ${link}`

  const isOwner = group.created_by === user.id

  async function run(action) {
    if (busy) return
    setBusy(true); setError('')
    const msg = await action()
    if (msg) { setError(msg); setBusy(false) }
  }

  const saveEdit = (e) => { e.preventDefault(); run(async () => {
    if (!edit.name.trim()) return 'Ponle un nombre al grupo.'
    const { data, error } = await supabase.from('groups').update({ name: edit.name.trim(), event_date: edit.date || null }).eq('id', id).select().single()
    if (error) return errorText(error.message)
    setGroup(data); setSettings(false); setBusy(false)
  }) }

  const toggleArchive = () => run(async () => {
    const { data, error } = await supabase.from('groups').update({ archived: !group.archived }).eq('id', id).select().single()
    if (error) return errorText(error.message)
    setGroup(data); setSettings(false); setBusy(false)
  })

  const removeGroup = async () => {
    setSettings(false)
    if (!(await ask({ title: '¿Eliminar el grupo?', text: `«${group.name}» se borrará para todos. Esto no se puede deshacer.`, ok: 'Sí, eliminar', danger: true }))) return
    run(async () => {
      const { error } = await supabase.from('groups').delete().eq('id', id)
      if (error) return errorText(error.message)
      await fetchKey(K.groups, Q.groups).catch(() => {})
      router.replace('/')
    })
  }

  const leaveGroup = async () => {
    if (!(await ask({ title: '¿Salir del grupo?', text: `Ya no verás las listas de «${group.name}».`, ok: 'Sí, salir', danger: true }))) return
    run(async () => {
      const { error } = await supabase.from('group_members').delete().eq('group_id', id).eq('user_id', user.id)
      if (error) return errorText(error.message)
      await fetchKey(K.groups, Q.groups).catch(() => {})
      router.replace('/')
    })
  }

  async function copy() {
    await navigator.clipboard.writeText(link)
    setCopied(true); setTimeout(() => setCopied(false), 2000)
  }
  async function share() {
    if (navigator.share) navigator.share({ title: group.name, text: message }).catch(() => {})
    else copy()
  }

  return (
    <main className="app">
      <div className="row between">
        <BackButton href="/" />
        {isOwner && (
          <button className="icon-btn" aria-label="Opciones del grupo" onClick={() => { setSettings(true); setError('') }}>
            <Settings size={22} />
          </button>
        )}
      </div>

      {group.archived && (
        <div className="banner" style={{ background: 'var(--line)' }}>
          <Archive size={20} style={{ flex: 'none' }} /> Este grupo está archivado.
        </div>
      )}
      <header className="stack" style={{ gap: 4 }}>
        <h1 className="title">{group.name}</h1>
        <p className="sub">{rawMembers ? `${members.length} ${members.length === 1 ? 'persona' : 'personas'}` : ''}{rawMembers && group.event_date ? ' · ' : ''}{group.event_date ? formatDate(group.event_date) : ''}</p>
      </header>

      <section className="stack">
        <h2 className="section-title">Listas de regalos</h2>
        {!rawMembers && membersError && (
          <div className="error row between">
            <span>No se pudieron cargar las listas.</span>
            <button className="pill-btn" style={{ color: 'var(--ink)' }} onClick={() => reloadMembers().catch(() => {})}>Reintentar</button>
          </div>
        )}
        {!rawMembers && !membersError && <p className="muted">Cargando…</p>}
        {members.map((m) => {
          const me = m.id === user.id
          return (
            <Link key={m.id} href={me ? `/grupo/${id}/mis-regalos` : `/lista/${m.id}?g=${id}`} className="card row" style={{ padding: '12px 14px', borderColor: me ? 'var(--accent)' : 'var(--line)' }}>
              <Avatar name={m.name} avatar={m.avatar} />
              <div className="grow">
                <p style={{ fontSize: 16, fontWeight: 800 }}>{me ? 'Mis regalos en este grupo' : `Lista de ${m.name}`}</p>
                {me && (
                  <p className="muted" style={{ fontSize: 13 }}>
                    {myGifts && inGroup
                      ? `${myGifts.filter((g) => inGroup.includes(g.id)).length} de ${myGifts.length} · Toca para elegir`
                      : 'Toca para elegir cuáles mostrar'}
                  </p>
                )}
              </div>
              <ArrowRight size={20} color="var(--muted)" />
            </Link>
          )
        })}
      </section>

      <section className="stack" style={{ gap: 16, background: 'var(--cream)', borderRadius: 30, padding: 22, alignItems: 'center' }}>
        <p style={{ fontSize: 13, fontWeight: 900, letterSpacing: 1.5, color: 'var(--muted)' }}>INVITA CON ESTE CÓDIGO</p>
        <div className="code">{group.invite_code.split('').map((c, i) => <span key={i}>{c}</span>)}</div>
        <button className="pill-btn row" style={{ gap: 8 }} onClick={copy}>
          {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? '¡Copiado!' : 'Copiar link'}
        </button>
      </section>

      <div className="row">
        <a className="btn blue sm" href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">
          <MessageCircle size={20} /> WhatsApp
        </a>
        <button className="btn soft sm" onClick={share}><Share2 size={20} /> Compartir</button>
      </div>

      {!isOwner && (
        <button className="btn outline sm" disabled={busy} onClick={leaveGroup}><LogOut size={18} /> Salir del grupo</button>
      )}
      {error && !settings && <p className="error">{error}</p>}

      {confirmEl}

      {settings && (
        <div className="overlay" onClick={() => setSettings(false)}>
          <div className="sheet" style={{ textAlign: 'left', alignItems: 'stretch' }} onClick={(e) => e.stopPropagation()}>
            <div className="row between">
              <h2 className="section-title">Opciones del grupo</h2>
              <button className="icon-btn" aria-label="Cerrar" onClick={() => setSettings(false)}><X size={20} /></button>
            </div>
            <form className="stack" style={{ gap: 14 }} onSubmit={saveEdit}>
              <div className="field">
                <label htmlFor="ename">Nombre</label>
                <div className="input"><input id="ename" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></div>
              </div>
              <div className="field">
                <label htmlFor="edate">Fecha del evento</label>
                <div className="input"><input id="edate" type="date" value={edit.date} onChange={(e) => setEdit({ ...edit, date: e.target.value })} /></div>
              </div>
              <button className="btn sm" disabled={busy}>{busy ? 'Un momento…' : 'Guardar cambios'}</button>
            </form>
            {error && <p className="error">{error}</p>}
            <button className="btn soft sm" disabled={busy} onClick={toggleArchive}>
              {group.archived ? <><ArchiveRestore size={18} /> Sacar del archivo</> : <><Archive size={18} /> Archivar grupo</>}
            </button>
            <button className="btn danger sm" disabled={busy} onClick={removeGroup}><Trash2 size={18} /> Eliminar grupo</button>
          </div>
        </div>
      )}

    </main>
  )
}
