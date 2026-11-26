'use client'
import { Suspense, useEffect, useState } from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { EyeOff, Gift, Lock, CircleCheck, PartyPopper, ExternalLink, Users } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useUser } from '@/lib/useUser'
import { fixUrl, splitPrice, formatPrice } from '@/lib/utils'
import { useCached, fetchKey, getCached, setCached } from '@/lib/cache'
import { K, Q } from '@/lib/queries'
import { Avatar, BackButton, Hearts, GiftPhoto, StoreLink, Loading, LoadError, useConfirm } from '@/components/ui'

const FILTERS = [['todos', 'Todos'], ['libres', 'Disponibles'], ['apartados', 'Apartados']]

// Barra dividida: un pedacito por persona
function SplitBar({ count, iPitch }) {
  const total = Math.min(Math.max(iPitch ? count : count + 1, 2), 10)
  return (
    <div className="split-bar" aria-hidden>
      {Array.from({ length: total }, (_, i) => {
        let cls = ''
        if (iPitch) cls = i === 0 ? 'me' : i < count ? 'on' : ''
        else cls = i < count ? 'on' : i === count ? 'next' : ''
        return <span key={i} className={cls} />
      })}
    </div>
  )
}

function SharedInfo({ g }) {
  const n = g.pitch_count
  if (g.i_pitch) {
    const each = splitPrice(g.price, n)
    const next = splitPrice(g.price, n + 1)
    return (
      <div className="split">
        <SplitBar count={n} iPitch />
        <p style={{ fontWeight: 800 }}>
          {n === 1 ? 'Por ahora solo estás tú' : `Son ${n}: tú y ${g.pitchers.join(', ')}`}
        </p>
        {each && <p style={{ fontSize: 20, fontWeight: 900, color: 'var(--accent)' }}>{each} <span style={{ fontSize: 14, color: 'var(--muted)' }}>cada uno</span></p>}
        {next && <p className="muted" style={{ fontSize: 13, fontWeight: 700 }}>Si se suma alguien más, baja a {next}</p>}
      </div>
    )
  }
  const ifJoin = splitPrice(g.price, n + 1)
  return (
    <div className="split">
      <SplitBar count={n} />
      <p style={{ fontWeight: 800 }}>
        {n === 0 ? '¡Sé el primero en sumarte!' : `${n} ${n === 1 ? 'persona ya se sumó' : 'personas ya se sumaron'}`}
      </p>
      {ifJoin && (
        <p style={{ fontSize: 15, fontWeight: 700 }}>
          Si te sumas: <span style={{ fontSize: 20, fontWeight: 900, color: 'var(--accent)' }}>{ifJoin}</span> <span className="muted">cada uno</span>
        </p>
      )}
    </div>
  )
}

function PersonList() {
  const { userId } = useParams()
  const groupId = useSearchParams().get('g') // si vienes de un grupo, solo sus regalos de ese grupo
  const user = useUser()
  const router = useRouter()
  const mine = user.id === userId
  const [profile] = useCached(mine ? null : K.profile(userId), () => Q.profile(userId))
  const name = profile?.name || ''
  const [gifts, load, loadErr] = useCached(mine ? null : K.gifts(userId, groupId), () => Q.gifts(userId, groupId))
  const [group] = useCached(groupId ? K.group(groupId) : null, () => Q.group(groupId))
  const [filter, setFilter] = useState('todos')
  const [busy, setBusy] = useState(null)
  const [sheet, setSheet] = useState(null) // { kind: 'claim' | 'pitch', gift }
  const [error, setError] = useState('')

  useEffect(() => { if (mine) router.replace('/mi-lista') }, [mine])
  const [confirmEl, ask] = useConfirm()

  const refreshMine = () => {
    fetchKey(K.claims, () => Q.claims(user.id), true).catch(() => {})
    fetchKey(K.pitches, () => Q.pitches(user.id), true).catch(() => {})
  }
  // Cambia el regalo en pantalla al instante (luego se confirma con el servidor)
  const patchGift = (id, changes) => setCached(K.gifts(userId, groupId), (getCached(K.gifts(userId, groupId)) || []).map((g) => (g.id === id ? { ...g, ...changes } : g)))

  async function act(gift, fn) {
    if (busy) return
    setBusy(gift.id); setError('')
    try { await fn() } catch (e) { console.error(e); setError('Algo salió mal. Intenta de nuevo.') }
    const fresh = await load().catch(() => null)
    refreshMine()
    setBusy(null)
    return fresh?.find((x) => x.id === gift.id)
  }

  const claim = (gift) => act(gift, async () => {
    const { error } = await supabase.from('claims').insert({ gift_id: gift.id })
    if (error) setError(error.code === '23505' ? `¡Uy! Alguien acaba de elegir "${gift.name}".` : 'No se pudo apartar. Intenta de nuevo.')
    else { patchGift(gift.id, { taken: true, mine: true }); setSheet({ kind: 'claim', gift }) }
  })

  const release = async (gift) => {
    const ok = await ask({ title: '¿Ya no lo regalas?', text: `«${gift.name}» quedará libre para que otra persona lo elija.`, ok: 'Sí, ya no lo regalo', danger: true })
    if (!ok) return
    act(gift, async () => {
      patchGift(gift.id, { taken: false, mine: false })
      const { data, error } = await supabase.from('claims').delete().eq('gift_id', gift.id).eq('claimer_id', user.id).select()
      if (error || !data?.length) setError('No se pudo quitar. Intenta de nuevo.')
    })
  }

  const join = async (gift) => {
    let ok = false
    const fresh = await act(gift, async () => {
      const { error } = await supabase.from('gift_pitches').insert({ gift_id: gift.id })
      if (error && error.code !== '23505') setError('No se pudo sumar. Intenta de nuevo.')
      else ok = true
    })
    if (ok) setSheet({ kind: 'pitch', gift: fresh || { ...gift, pitch_count: gift.pitch_count + 1 } })
  }

  const leave = async (gift) => {
    const ok = await ask({ title: '¿Salirte de este regalo?', text: `Dejarás de participar en «${gift.name}» y a los demás les tocará poner un poco más.`, ok: 'Sí, salirme', danger: true })
    if (!ok) return
    act(gift, async () => {
      patchGift(gift.id, { i_pitch: false, pitch_count: Math.max(0, gift.pitch_count - 1), pitchers: [] })
      const { data, error } = await supabase.from('gift_pitches').delete().eq('gift_id', gift.id).eq('user_id', user.id).select()
      if (error || !data?.length) setError('No se pudo salir. Intenta de nuevo.')
    })
  }

  if (!gifts) return loadErr ? <LoadError error={loadErr} onRetry={load} /> : <Loading />

  const first = name.split(' ')[0] || 'esta persona'
  const taken = gifts.filter((g) => g.taken).length
  const counts = { todos: gifts.length, libres: gifts.length - taken, apartados: taken }
  const shown = gifts.filter((g) => (filter === 'libres' ? !g.taken : filter === 'apartados' ? g.taken : true))

  return (
    <main className="app">
      <div className="row"><BackButton /></div>

      <header className="row" style={{ gap: 14 }}>
        <Avatar name={name} avatar={profile?.avatar} size={64} />
        <div className="grow">
          <h1 className="title" style={{ fontSize: 28 }}>Lista de {first}</h1>
          <p className="sub" style={{ fontSize: 15 }}>{gifts.length} {gifts.length === 1 ? 'deseo' : 'deseos'}{group ? ` · ${group.name}` : ''}</p>
        </div>
      </header>

      <div className="banner" style={{ background: 'var(--pink-soft)' }}>
        <EyeOff size={22} color="var(--accent)" style={{ flex: 'none' }} />
        Es secreto: nadie verá quién eligió cada regalo, ni siquiera {first}.
      </div>

      {gifts.length > 0 && (
        <div className="chips">
          {FILTERS.map(([k, l]) => (
            <button key={k} className={'chip' + (filter === k ? ' on' : '')} onClick={() => setFilter(k)}>{l} · {counts[k]}</button>
          ))}
        </div>
      )}

      {error && <p className="error">{error}</p>}

      {gifts.length === 0 && (
        <div className="empty"><Gift size={34} color="var(--accent)" />{first} todavía no agregó regalos.</div>
      )}

      <section className="stack" style={{ gap: 14 }}>
        {shown.map((g) => {
          const other = g.taken && !g.mine
          const highlighted = g.mine || g.i_pitch
          return (
            <article key={g.id} className={'card gift' + (highlighted ? ' mine' : '')}>
              {g.shared && <span className="shared-badge"><Users size={15} /> Regalo entre varios</span>}
              <div className="row" style={{ gap: 14 }}>
                <div className={other ? 'faded' : ''}><GiftPhoto gift={g} /></div>
                <div className={'gift-info' + (other ? ' faded' : '')}>
                  <p className="gift-name">{g.name}</p>
                  <div className="row" style={{ gap: 8 }}>
                    {g.price && <span className="muted" style={{ fontWeight: 700, fontSize: 15 }}>{g.shared ? 'Total ' : ''}{formatPrice(g.price)}</span>}
                    <Hearts value={g.priority} />
                  </div>
                  {g.note && <p className="muted" style={{ fontSize: 14 }}>{g.note}</p>}
                  <StoreLink url={g.link} />
                </div>
              </div>

              {g.shared && <SharedInfo g={g} />}

              {g.shared && !g.i_pitch && (
                <button className="btn sm" disabled={busy === g.id} onClick={() => join(g)}>
                  <Users size={18} /> {busy === g.id ? 'Un momento…' : 'Me sumo'}
                </button>
              )}
              {g.shared && g.i_pitch && (
                <div className="status-bar" style={{ background: 'var(--blue-soft)', color: 'var(--link)', justifyContent: 'space-between', padding: '0 8px 0 18px' }}>
                  <span className="row" style={{ gap: 8 }}><CircleCheck size={18} /> Te sumaste</span>
                  <button className="pill-btn" style={{ color: 'var(--ink)' }} disabled={busy === g.id} onClick={() => leave(g)}>Salirme</button>
                </div>
              )}

              {!g.shared && !g.taken && (
                <button className="btn sm" disabled={busy === g.id} onClick={() => claim(g)}>
                  <Gift size={18} /> {busy === g.id ? 'Apartando…' : 'Yo lo regalo'}
                </button>
              )}
              {other && (
                <div className="status-bar" style={{ background: 'var(--coral-soft)', color: 'var(--danger)' }}>
                  <Lock size={17} /> Ya alguien lo eligió
                </div>
              )}
              {g.mine && (
                <div className="status-bar" style={{ background: 'var(--blue-soft)', color: 'var(--link)', justifyContent: 'space-between', padding: '0 8px 0 18px' }}>
                  <span className="row" style={{ gap: 8 }}><CircleCheck size={18} /> Lo regalas tú</span>
                  <button className="pill-btn" style={{ color: 'var(--ink)' }} disabled={busy === g.id} onClick={() => release(g)}>Ya no lo regalo</button>
                </div>
              )}
            </article>
          )
        })}
      </section>

      {sheet && (
        <div className="overlay" onClick={() => setSheet(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="grabber" />
            <div style={{ width: 96, height: 96, borderRadius: 48, background: 'var(--pink-soft)', display: 'grid', placeItems: 'center' }}>
              <div style={{ width: 66, height: 66, borderRadius: 33, background: 'var(--purple)', display: 'grid', placeItems: 'center', color: '#fff' }}>
                {sheet.kind === 'pitch' ? <Users size={32} /> : <PartyPopper size={32} />}
              </div>
            </div>
            <div className="stack" style={{ gap: 8 }}>
              <h2 className="title" style={{ fontSize: 28 }}>{sheet.kind === 'pitch' ? '¡Te sumaste! 🎉' : '¡Listo, es tuyo! 🎉'}</h2>
              <p className="muted" style={{ fontSize: 16, lineHeight: 1.45 }}>
                {sheet.kind === 'pitch'
                  ? <>Ahora son {sheet.gift.pitch_count} para «{sheet.gift.name}».
                      {splitPrice(sheet.gift.price, sheet.gift.pitch_count) && <> Cada uno pondría <b style={{ color: 'var(--accent)' }}>{splitPrice(sheet.gift.price, sheet.gift.pitch_count)}</b>.</>}
                      {' '}Solo los que se sumaron saben quiénes son.</>
                  : <>Apartaste «{sheet.gift.name}». Los demás solo verán que ya fue elegido, nunca por quién.</>}
              </p>
            </div>
            <div className="stack" style={{ width: '100%', gap: 10 }}>
              {sheet.gift.link && (
                <a className="btn" href={fixUrl(sheet.gift.link)} target="_blank" rel="noopener noreferrer">
                  {sheet.kind === 'pitch' ? 'Ver en la tienda' : 'Ir a la tienda'} <ExternalLink size={20} />
                </a>
              )}
              <button className="btn soft" onClick={() => setSheet(null)}>Entendido</button>
            </div>
          </div>
        </div>
      )}
      {confirmEl}
    </main>
  )
}

export default function PersonListPage() {
  return <Suspense><PersonList /></Suspense>
}
