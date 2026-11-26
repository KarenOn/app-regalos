'use client'
import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { Check, Plus, PartyPopper } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useUser } from '@/lib/useUser'
import { useCached, setCached, getCached, fetchKey } from '@/lib/cache'
import { K, Q } from '@/lib/queries'
import { formatPrice } from '@/lib/utils'
import { BackButton, GiftPhoto, Hearts, Loading, LoadError } from '@/components/ui'

// Elegir cuáles de MIS regalos se ven en este grupo
function ChooseGifts() {
  const { id } = useParams()
  const isNew = useSearchParams().get('nuevo') === '1'
  const user = useUser()
  const router = useRouter()
  const [group] = useCached(K.group(id), () => Q.group(id))
  const [myGifts, reloadMine, mineError] = useCached(K.myGifts, () => Q.myGifts(user.id))
  const [inGroup, reloadInGroup, inGroupError] = useCached(K.groupGiftIds(id), () => Q.groupGiftIds(id))
  const [selected, setSelected] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // Al cargar: marca los que ya están. Si acabas de entrar y no hay ninguno, se marcan todos.
  useEffect(() => {
    if (selected || !myGifts || !inGroup) return
    const current = myGifts.filter((g) => inGroup.includes(g.id)).map((g) => g.id)
    setSelected(new Set(isNew && current.length === 0 ? myGifts.map((g) => g.id) : current))
  }, [myGifts, inGroup])

  const loadError = mineError || inGroupError
  if (!myGifts || !inGroup || !selected) {
    return loadError ? <LoadError error={loadError} onRetry={() => Promise.all([reloadMine(), reloadInGroup()])} /> : <Loading />
  }

  const toggle = (giftId) => {
    const next = new Set(selected)
    next.has(giftId) ? next.delete(giftId) : next.add(giftId)
    setSelected(next)
  }
  const allOn = myGifts.length > 0 && selected.size === myGifts.length
  const goBack = () => router.replace(`/grupo/${id}`)

  async function save() {
    if (busy) return
    setBusy(true); setError('')
    const mineIds = myGifts.map((g) => g.id)
    const current = new Set(inGroup.filter((x) => mineIds.includes(x)))
    const add = [...selected].filter((x) => !current.has(x))
    const remove = [...current].filter((x) => !selected.has(x))
    const results = await Promise.all([
      add.length ? supabase.from('group_gifts').insert(add.map((gift_id) => ({ group_id: id, gift_id }))) : { error: null },
      remove.length ? supabase.from('group_gifts').delete().eq('group_id', id).in('gift_id', remove) : { error: null },
    ])
    const failed = results.find((r) => r.error)
    if (failed) { setBusy(false); return setError('No se pudo guardar. Intenta de nuevo.') }
    // Actualiza lo guardado en memoria para que todo se vea al instante
    setCached(K.groupGiftIds(id), [...inGroup.filter((x) => !remove.includes(x)), ...add])
    const map = { ...(getCached(K.myGiftGroups) || {}) }
    for (const g of add) map[g] = [...new Set([...(map[g] || []), id])]
    for (const g of remove) map[g] = (map[g] || []).filter((x) => x !== id)
    setCached(K.myGiftGroups, map)
    fetchKey(K.progress(id), () => Q.progress(id), true).catch(() => {})
    goBack()
  }

  return (
    <main className="app no-tabs">
      {!isNew && <div className="row"><BackButton href={`/grupo/${id}`} /></div>}

      <header className="stack" style={{ gap: 6, textAlign: isNew ? 'center' : 'left', alignItems: isNew ? 'center' : 'stretch', paddingTop: isNew ? 16 : 0 }}>
        {isNew && (
          <div style={{ width: 72, height: 72, borderRadius: 36, background: 'var(--pink-soft)', display: 'grid', placeItems: 'center', color: 'var(--accent)', marginBottom: 4 }}>
            <PartyPopper size={34} />
          </div>
        )}
        {isNew && <p className="sub">¡Listo! Ya estás en {group?.name || 'el grupo'}</p>}
        <h1 className="title" style={{ fontSize: 28 }}>¿Qué regalos quieres mostrar aquí?</h1>
        <p className="muted" style={{ fontSize: 16, lineHeight: 1.4 }}>
          {isNew ? 'Elige de tu lista los regalos que este grupo podrá ver.' : `Elige qué regalos de tu lista verá ${group?.name || 'este grupo'}.`}
        </p>
      </header>

      {myGifts.length === 0 ? (
        <div className="empty">
          Aún no tienes regalos en tu lista.
          <Link href={`/mi-lista/nuevo?g=${id}&volver=${encodeURIComponent(`/grupo/${id}/mis-regalos${isNew ? '?nuevo=1' : ''}`)}`} className="btn sm" style={{ marginTop: 6 }}>
            <Plus size={18} /> Agregar mi primer regalo
          </Link>
        </div>
      ) : (
        <>
          <div className="row between">
            <span className="label">{selected.size} de {myGifts.length} elegidos</span>
            <button className="pill-btn" style={{ border: '1.5px solid var(--line)' }}
              onClick={() => setSelected(new Set(allOn ? [] : myGifts.map((g) => g.id)))}>
              {allOn ? 'Quitar todos' : 'Elegir todos'}
            </button>
          </div>

          <section className="stack" style={{ gap: 10 }}>
            {myGifts.map((g) => {
              const on = selected.has(g.id)
              return (
                <button key={g.id} type="button" role="checkbox" aria-checked={on} onClick={() => toggle(g.id)}
                  className="card row" style={{ padding: 10, borderRadius: 24, gap: 14, textAlign: 'left', borderColor: on ? 'var(--accent)' : 'var(--line)', borderWidth: on ? 2 : 1.5 }}>
                  <GiftPhoto gift={g} small />
                  <div className="gift-info" style={{ gap: 4 }}>
                    <p className="gift-name" style={{ fontSize: 16 }}>{g.name}</p>
                    <div className="row" style={{ gap: 8 }}>
                      {g.price && <span className="muted" style={{ fontWeight: 700, fontSize: 14 }}>{formatPrice(g.price)}</span>}
                      <Hearts value={g.priority} size={13} />
                    </div>
                  </div>
                  <span className={'check-box' + (on ? ' on' : '')}>{on && <Check size={18} strokeWidth={3} />}</span>
                </button>
              )
            })}
          </section>

          <Link href={`/mi-lista/nuevo?g=${id}&volver=${encodeURIComponent(`/grupo/${id}/mis-regalos${isNew ? '?nuevo=1' : ''}`)}`} className="btn outline sm">
            <Plus size={18} /> Agregar un regalo nuevo
          </Link>
        </>
      )}

      {error && <p className="error">{error}</p>}

      <div className="stack" style={{ gap: 6 }}>
        {myGifts.length > 0 && (
          <button className="btn" disabled={busy} onClick={save}>
            {busy ? 'Guardando…' : `Guardar (${selected.size})`} <Check size={20} />
          </button>
        )}
        <button className="btn" style={{ background: 'transparent', color: 'var(--muted)', fontSize: 16 }} onClick={goBack}>
          {isNew ? 'Omitir por ahora' : 'Cancelar'}
        </button>
      </div>
    </main>
  )
}

export default function ChooseGiftsPage() {
  return <Suspense><ChooseGifts /></Suspense>
}
