'use client'
import Link from 'next/link'
import { HeartHandshake, Users } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useUser } from '@/lib/useUser'
import { useCached, fetchKey } from '@/lib/cache'
import { K, Q } from '@/lib/queries'
import { splitPrice } from '@/lib/utils'
import { GiftPhoto, StoreLink, Loading, LoadError } from '@/components/ui'

export default function GivingPage() {
  const user = useUser()
  const [items, load, itemsError] = useCached(K.claims, () => Q.claims(user.id))
  const [sharedData, loadShared, sharedError] = useCached(K.pitches, () => Q.pitches(user.id))
  // Si los regalos "entre varios" fallan, igual se muestra lo demás
  const shared = sharedData || (sharedError ? [] : undefined)

  const refreshList = (g) => fetchKey(K.gifts(g.owner_id), () => Q.gifts(g.owner_id)).catch(() => {})

  async function release(gift) {
    if (!confirm(`¿Soltar "${gift.name}"? Otra persona podrá elegirlo.`)) return
    await supabase.from('claims').delete().eq('gift_id', gift.id)
    load().catch(() => {}); refreshList(gift)
  }

  async function leave(gift) {
    if (!confirm(`¿Salir de "${gift.name}"? A los demás les tocará poner un poco más.`)) return
    await supabase.from('gift_pitches').delete().eq('gift_id', gift.id).eq('user_id', user.id)
    loadShared().catch(() => {}); refreshList(gift)
  }

  if (!items && itemsError) return <LoadError error={itemsError} onRetry={load} />
  if (!items || !shared) return <Loading />
  const total = items.length + shared.length

  const Row = ({ g, children, extra }) => (
    <article className="card row" style={{ padding: 10, borderRadius: 24, gap: 14 }}>
      <GiftPhoto gift={g} small />
      <div className="gift-info" style={{ gap: 4 }}>
        <p className="muted" style={{ fontSize: 13, fontWeight: 800 }}>Para {g.profiles?.name || 'alguien'}</p>
        <Link href={`/lista/${g.owner_id}`} className="gift-name" style={{ fontSize: 16 }}>{g.name}</Link>
        {extra}
        <div className="row" style={{ gap: 8 }}>
          {g.price && <span className="muted" style={{ fontWeight: 700, fontSize: 14 }}>{g.price}</span>}
          <StoreLink url={g.link} />
        </div>
      </div>
      {children}
    </article>
  )

  return (
    <main className="app">
      <header>
        <p className="sub">{total} {total === 1 ? 'regalo' : 'regalos'}</p>
        <h1 className="title">Yo regalo</h1>
      </header>

      {sharedError && !sharedData && (
        <p className="error">No se pudieron cargar los regalos entre varios. Ejecuta en Supabase el archivo 03-regalo-entre-varios.sql.</p>
      )}

      {total === 0 && (
        <div className="empty">
          <HeartHandshake size={34} color="var(--accent)" />
          Todavía no elegiste ningún regalo.<br />Entra a un grupo y mira las listas.
          <Link href="/" className="btn sm" style={{ marginTop: 8 }}>Ver mis grupos</Link>
        </div>
      )}

      {items.length > 0 && (
        <section className="stack" style={{ gap: 10 }}>
          {shared.length > 0 && <h2 className="section-title">Los regalo yo</h2>}
          {items.map(({ gifts: g }) => (
            <Row key={g.id} g={g}>
              <button className="pill-btn" style={{ background: 'var(--bg)' }} onClick={() => release(g)}>Soltar</button>
            </Row>
          ))}
        </section>
      )}

      {shared.length > 0 && (
        <section className="stack" style={{ gap: 10 }}>
          <h2 className="section-title row" style={{ gap: 8 }}><Users size={20} color="var(--accent)" /> Entre varios</h2>
          {shared.map(({ gifts: g }) => {
            const n = g.gift_pitches?.[0]?.count || 1
            const each = splitPrice(g.price, n)
            return (
              <Row key={g.id} g={g} extra={
                <p style={{ fontSize: 14, fontWeight: 800, color: 'var(--accent)' }}>
                  {n} {n === 1 ? 'persona' : 'personas'}{each ? ` · ${each} c/u` : ''}
                </p>
              }>
                <button className="pill-btn" style={{ background: 'var(--bg)' }} onClick={() => leave(g)}>Salir</button>
              </Row>
            )
          })}
        </section>
      )}
    </main>
  )
}
