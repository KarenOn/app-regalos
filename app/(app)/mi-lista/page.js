'use client'
import Link from 'next/link'
import { Sparkles, Pencil, Plus, Gift, Users } from 'lucide-react'
import { useUser } from '@/lib/useUser'
import { useCached } from '@/lib/cache'
import { formatPrice } from '@/lib/utils'
import { K, Q } from '@/lib/queries'
import { Hearts, GiftPhoto, StoreLink, Loading, LoadError } from '@/components/ui'

export default function MyListPage() {
  const user = useUser()
  const [gifts, reload, error] = useCached(K.myGifts, () => Q.myGifts(user.id))
  const [giftGroups] = useCached(K.myGiftGroups, () => Q.myGiftGroups(user.id))
  const [groups] = useCached(K.groups, Q.groups)
  const groupName = (gid) => groups?.find((g) => g.id === gid)?.name

  if (!gifts) return error ? <LoadError error={error} onRetry={reload} /> : <Loading />

  return (
    <main className="app">
      <header>
        <p className="sub">{gifts.length} {gifts.length === 1 ? 'deseo guardado' : 'deseos guardados'}</p>
        <h1 className="title">Mi lista</h1>
      </header>

      <div className="banner" style={{ background: 'var(--purple-soft)', padding: 18, gap: 14 }}>
        <div className="icon-box" style={{ width: 48, height: 48, borderRadius: 16, background: 'var(--purple)', color: '#fff' }}>
          <Sparkles size={24} />
        </div>
        <div>
          <p style={{ fontSize: 16, fontWeight: 900, color: 'var(--accent)' }}>Modo sorpresa activado</p>
          <p style={{ fontWeight: 400 }}>No verás qué regalos ya eligieron. ¡Así la sorpresa es de verdad!</p>
        </div>
      </div>

      {gifts.length === 0 && (
        <div className="empty">
          <Gift size={34} color="var(--accent)" />
          Tu lista está vacía.<br />Agrega lo que te gustaría recibir.
        </div>
      )}

      <section className="stack" style={{ gap: 10 }}>
        {gifts.map((g) => (
          <article key={g.id} className="card row" style={{ padding: 10, borderRadius: 24, gap: 14 }}>
            <GiftPhoto gift={g} small />
            <div className="gift-info" style={{ gap: 4 }}>
              <p className="gift-name" style={{ fontSize: 16 }}>{g.name}</p>
              <div className="row" style={{ gap: 8 }}>
                {g.price && <span className="muted" style={{ fontWeight: 700, fontSize: 14 }}>{formatPrice(g.price)}</span>}
                <Hearts value={g.priority} size={13} />
              </div>
              {g.shared && <span className="shared-badge" style={{ padding: '4px 10px', fontSize: 12 }}><Users size={13} /> Entre varios</span>}
              {giftGroups && groups && (() => {
                const names = (giftGroups[g.id] || []).map(groupName).filter(Boolean)
                return (
                  <p style={{ fontSize: 12, fontWeight: 700, color: names.length ? 'var(--muted)' : 'var(--danger)' }}>
                    {names.length ? `En: ${names.join(', ')}` : 'No está en ningún grupo'}
                  </p>
                )
              })()}
              <StoreLink url={g.link} />
            </div>
            <Link href={`/mi-lista/${g.id}`} className="icon-btn" aria-label="Editar" style={{ width: 40, height: 40, background: 'var(--bg)', border: 0 }}>
              <Pencil size={18} color="var(--muted)" />
            </Link>
          </article>
        ))}
      </section>

      <Link href="/mi-lista/nuevo" className="btn"><Plus size={20} /> Agregar un regalo</Link>

    </main>
  )
}
