'use client'
import { Suspense, useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { X, Gift, Link as LinkIcon, Palette, ImagePlus, Heart, Check, Trash2, Users } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useConfirm } from '@/components/ui'
import { parseAmount, formatAmountInput, currencyOf, CURRENCIES } from '@/lib/utils'
import { useUser } from '@/lib/useUser'
import { getCached, setCached, fetchKey, useCached } from '@/lib/cache'
import { K, Q } from '@/lib/queries'

const PRIORITIES = [[1, 'Me gusta'], [2, 'Mucho'], [3, '¡Lo amo!']]

function GiftFormInner({ gift }) {
  const router = useRouter()
  const user = useUser()
  const [form, setForm] = useState({
    name: gift?.name || '',
    link: gift?.link || '',
    price: gift?.price && parseAmount(gift.price) != null ? formatAmountInput(String(parseAmount(gift.price))) : '',
    note: gift?.note || '',
    image_url: gift?.image_url || '',
    priority: gift?.priority || 2,
    shared: gift?.shared || false,
    currency: currencyOf(gift?.price),
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const [confirmEl, ask] = useConfirm()
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  // A dónde volver al terminar (por ejemplo, a elegir regalos de un grupo)
  const params = useSearchParams()
  const rawBack = params.get('volver')
  const back = rawBack && rawBack.startsWith('/') && !rawBack.startsWith('//') ? rawBack : '/mi-lista'
  const preGroup = params.get('g')

  // ¿En qué grupos se verá este regalo?
  const [groups] = useCached(K.groups, Q.groups)
  const activeGroups = (groups || []).filter((g) => !g.archived)
  const [savedGroups] = useCached(gift ? K.giftGroups(gift.id) : null, () => Q.giftGroups(gift.id))
  const [chosen, setChosen] = useState(null)
  useEffect(() => {
    if (chosen || !groups) return
    if (gift) { if (savedGroups) setChosen(new Set(savedGroups)) }
    else setChosen(new Set(preGroup ? [preGroup] : activeGroups.map((g) => g.id)))
  }, [groups, savedGroups])
  const toggleGroup = (gid) => {
    const next = new Set(chosen || [])
    next.has(gid) ? next.delete(gid) : next.add(gid)
    setChosen(next)
  }

  // Guarda en qué grupos está el regalo y actualiza la memoria
  async function syncGroups(giftId) {
    if (!chosen) return null
    const before = new Set(gift ? savedGroups || [] : [])
    const add = [...chosen].filter((g) => !before.has(g))
    const remove = [...before].filter((g) => !chosen.has(g))
    const results = await Promise.all([
      add.length ? supabase.from('group_gifts').insert(add.map((group_id) => ({ group_id, gift_id: giftId }))) : { error: null },
      remove.length ? supabase.from('group_gifts').delete().eq('gift_id', giftId).in('group_id', remove) : { error: null },
    ])
    const failed = results.find((r) => r.error)
    if (failed) return failed.error
    setCached(K.giftGroups(giftId), [...chosen])
    setCached(K.myGiftGroups, { ...(getCached(K.myGiftGroups) || {}), [giftId]: [...chosen] })
    for (const g of [...add, ...remove]) {
      const ids = getCached(K.groupGiftIds(g))
      if (ids) setCached(K.groupGiftIds(g), add.includes(g) ? [...ids, giftId] : ids.filter((x) => x !== giftId))
    }
    return null
  }

  // Actualiza "Mi lista" al instante y luego confirma con el servidor
  function updateList(change) {
    setCached(K.myGifts, change(getCached(K.myGifts) || []))
    fetchKey(K.myGifts, () => Q.myGifts(user.id)).catch(() => {})
  }

  async function paste() {
    try { const t = await navigator.clipboard.readText(); if (t) setForm({ ...form, link: t.trim() }) } catch {}
  }

  async function save(e) {
    e.preventDefault()
    if (!form.name.trim()) return setError('Escribe qué te gustaría.')
    if (lock.current) return
    lock.current = true; setBusy(true); setError('')
    const data = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, typeof v === 'string' ? v.trim() || null : v]))
    delete data.currency
    data.price = form.price ? `${form.currency === 'USD' ? 'US$' : 'RD$'} ${form.price}` : null
    const { data: saved, error } = gift
      ? await supabase.from('gifts').update(data).eq('id', gift.id).select().single()
      : await supabase.from('gifts').insert(data).select().single()
    if (!error) updateList((list) => gift ? list.map((g) => (g.id === saved.id ? saved : g)) : [saved, ...list])
    if (error) { lock.current = false; setBusy(false); return setError('No se pudo guardar. Intenta de nuevo.') }
    const groupError = await syncGroups(saved.id)
    if (groupError) {
      console.error(groupError)
      lock.current = false; setBusy(false)
      return setError('El regalo se guardó, pero no se pudo elegir en qué grupos se ve. Intenta de nuevo.')
    }
    router.push(back) // sigue en "Guardando…" hasta que cambia la pantalla
  }

  async function remove() {
    if (!(await ask({ title: '¿Borrar este regalo?', text: `«${gift.name}» se quitará de tu lista.`, ok: 'Sí, borrar', danger: true }))) return
    await supabase.from('gifts').delete().eq('id', gift.id)
    updateList((list) => list.filter((g) => g.id !== gift.id))
    router.push(back)
  }

  return (
    <main className="app no-tabs">
      <div className="row between">
        <button className="icon-btn" aria-label="Cerrar" onClick={() => router.push(back)}><X size={22} /></button>
        <h1 style={{ fontSize: 18, fontWeight: 900 }}>{gift ? 'Editar regalo' : 'Nuevo regalo'}</h1>
        <div style={{ width: 46 }} />
      </div>

      <div style={{
        height: 170, borderRadius: 28, border: form.image_url ? 0 : '2px dashed var(--dash)', background: form.image_url ? `center/cover url("${form.image_url}")` : 'var(--cream)',
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10,
      }}>
        {!form.image_url && (
          <>
            <div style={{ width: 58, height: 58, borderRadius: 29, background: 'var(--surface)', display: 'grid', placeItems: 'center', color: 'var(--accent)' }}><ImagePlus size={26} /></div>
            <p style={{ fontWeight: 800 }}>Foto del regalo</p>
            <p className="muted" style={{ fontSize: 13 }}>Pega abajo el link de una imagen (opcional)</p>
          </>
        )}
      </div>

      <form className="stack" style={{ gap: 16 }} onSubmit={save}>
        <div className="field">
          <label htmlFor="name">¿Qué te gustaría?</label>
          <div className="input"><Gift size={20} /><input id="name" value={form.name} onChange={set('name')} placeholder="Ej. Audífonos inalámbricos" /></div>
        </div>

        <div className="field">
          <div className="row between">
            <label className="label" htmlFor="link">Link de la tienda</label>
            <span className="muted" style={{ fontSize: 12, fontWeight: 600 }}>Para comprar o de referencia</span>
          </div>
          <div className="input blue">
            <LinkIcon size={20} />
            <input id="link" value={form.link} onChange={set('link')} placeholder="amazon.com/…" inputMode="url" />
            <button type="button" className="pill-btn" style={{ color: 'var(--ink)', padding: '10px 14px' }} onClick={paste}>Pegar</button>
          </div>
        </div>

        <div className="field">
          <div className="row between">
            <label className="label" htmlFor="price">Precio aprox.</label>
            <div className="row" style={{ gap: 4, padding: 4, borderRadius: 16, background: 'var(--surface)', border: '1.5px solid var(--line)' }} role="radiogroup" aria-label="Moneda">
              {CURRENCIES.map(([code, label]) => {
                const on = form.currency === code
                return (
                  <button type="button" key={code} role="radio" aria-checked={on} onClick={() => setForm({ ...form, currency: code })}
                    style={{ padding: '6px 12px', borderRadius: 12, fontWeight: 900, fontSize: 14, background: on ? 'var(--purple)' : 'transparent', color: on ? '#fff' : 'var(--muted)' }}>
                    {label}
                  </button>
                )
              })}
            </div>
          </div>
          <div className="input">
            <span style={{ fontWeight: 900, color: 'var(--ink)' }}>{form.currency === 'USD' ? 'US$' : 'RD$'}</span>
            <input id="price" value={form.price} onChange={(e) => setForm({ ...form, price: formatAmountInput(e.target.value) })} placeholder="1,500" inputMode="decimal" />
          </div>
        </div>

        <div className="field">
          <label htmlFor="note">Talla / color</label>
          <div className="input"><Palette size={20} /><input id="note" value={form.note} onChange={set('note')} placeholder="Ej. Talla M, color rosado" /></div>
        </div>

        <div className="field">
          <label htmlFor="img">Link de la foto (opcional)</label>
          <div className="input"><ImagePlus size={20} /><input id="img" value={form.image_url} onChange={set('image_url')} placeholder="https://…/foto.jpg" inputMode="url" /></div>
        </div>

        <div className="field">
          <span className="label">¿Cuánto lo quieres?</span>
          <div className="row" style={{ gap: 8 }}>
            {PRIORITIES.map(([n, l]) => {
              const on = form.priority === n
              return (
                <button type="button" key={n} onClick={() => setForm({ ...form, priority: n })}
                  style={{ flex: 1, height: 72, borderRadius: 22, background: on ? 'var(--coral-soft)' : 'var(--surface)', border: `${on ? 2 : 1.5}px solid ${on ? 'var(--coral)' : 'var(--line)'}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, fontWeight: 900, fontSize: 15, color: on ? 'var(--danger)' : 'var(--ink)' }}>
                  <span style={{ display: 'flex', gap: 2 }}>{Array.from({ length: n }, (_, i) => <Heart key={i} size={18} color="var(--coral)" fill={on ? 'var(--coral)' : 'var(--coral-soft)'} />)}</span>
                  {l}
                </button>
              )
            })}
          </div>
        </div>

        <div className="field">
          <span className="label">¿En qué grupos se verá?</span>
          {activeGroups.length === 0 ? (
            <p className="muted" style={{ fontSize: 14 }}>Cuando estés en un grupo podrás elegir mostrarlo ahí.</p>
          ) : (
            <>
              <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                {activeGroups.map((g) => {
                  const on = chosen?.has(g.id)
                  return (
                    <button type="button" key={g.id} role="checkbox" aria-checked={!!on} onClick={() => toggleGroup(g.id)}
                      className={'chip row' + (on ? ' on' : '')} style={{ gap: 6, padding: '10px 14px' }}>
                      {on && <Check size={15} strokeWidth={3} />} {g.name}
                    </button>
                  )
                })}
              </div>
              {chosen && chosen.size === 0 && <p className="muted" style={{ fontSize: 13 }}>Nadie lo verá hasta que lo pongas en un grupo.</p>}
            </>
          )}
        </div>

        <button type="button" className="card row" style={{ gap: 14, textAlign: 'left', borderColor: form.shared ? 'var(--accent)' : 'var(--line)' }}
          onClick={() => setForm({ ...form, shared: !form.shared })} aria-pressed={form.shared}>
          <div className="icon-box" style={{ width: 46, height: 46, borderRadius: 16, background: 'var(--purple-soft)', color: 'var(--accent)' }}><Users size={22} /></div>
          <div className="grow">
            <p style={{ fontWeight: 900, fontSize: 16 }}>Regalo entre varios</p>
            <p className="muted" style={{ fontSize: 13, lineHeight: 1.35 }}>¿Es caro? Varias personas se suman y el precio se divide entre todos.</p>
          </div>
          <span className={'switch' + (form.shared ? ' on' : '')} />
        </button>
        {form.shared && !form.price.trim() && <p className="ok">Escribe el precio para que cada persona vea cuánto le toca poner.</p>}
        {gift && gift.shared !== form.shared && <p className="ok">Al cambiar esto se reinicia quién lo había elegido.</p>}

        {error && <p className="error">{error}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Guardando…' : gift ? 'Guardar cambios' : 'Guardar en mi lista'} <Check size={20} /></button>
        {gift && <button type="button" className="btn danger sm" onClick={remove}><Trash2 size={18} /> Borrar regalo</button>}
      </form>
      {confirmEl}
    </main>
  )
}

export default function GiftForm(props) {
  return <Suspense><GiftFormInner {...props} /></Suspense>
}
