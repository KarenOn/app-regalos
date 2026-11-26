'use client'
import { useRouter } from 'next/navigation'
import { ChevronLeft, Gift, Heart, ExternalLink } from 'lucide-react'
import { softColor, initial, fixUrl, storeName } from '@/lib/utils'

export function Avatar({ name, size = 42 }) {
  return (
    <div className="avatar" style={{ width: size, height: size, background: softColor(name), fontSize: size * 0.4 }}>
      {initial(name)}
    </div>
  )
}

export function AvatarStack({ names, max = 3, size = 34, border = 'var(--surface)' }) {
  const shown = names.slice(0, max)
  const extra = names.length - shown.length
  const style = { width: size, height: size, border: `2.5px solid ${border}`, fontSize: size * 0.38, color: 'var(--ink)' }
  return (
    <div className="avatars">
      {shown.map((n, i) => <div key={i} className="avatar" style={{ ...style, background: softColor(n) }}>{initial(n)}</div>)}
      {extra > 0 && <div className="avatar" style={{ ...style, background: 'var(--pink-soft)', fontSize: size * 0.32 }}>+{extra}</div>}
    </div>
  )
}

export function BackButton({ href }) {
  const router = useRouter()
  return (
    <button className="icon-btn" aria-label="Volver" onClick={() => (href ? router.push(href) : router.back())}>
      <ChevronLeft size={22} />
    </button>
  )
}

export function Hearts({ value, size = 14 }) {
  return (
    <span className="hearts" style={{ display: 'inline-flex', gap: 1 }} aria-label={`Prioridad ${value} de 3`}>
      {[1, 2, 3].map((n) => (
        <Heart key={n} size={size} color={n <= value ? 'var(--coral)' : 'var(--line)'} fill={n <= value ? 'var(--coral)' : 'none'} />
      ))}
    </span>
  )
}

export function GiftPhoto({ gift, small }) {
  const style = gift.image_url
    ? { backgroundImage: `url("${gift.image_url}")` }
    : { background: softColor(gift.name) }
  return (
    <div className={'gift-photo' + (small ? ' sm' : '')} style={style}>
      {!gift.image_url && <Gift size={small ? 26 : 32} strokeWidth={1.8} />}
    </div>
  )
}

export function StoreLink({ url }) {
  if (!url) return null
  return (
    <a className="store-link" href={fixUrl(url)} target="_blank" rel="noopener noreferrer">
      <ExternalLink size={13} style={{ flex: 'none' }} />
      <span>{storeName(url)}</span>
    </a>
  )
}

export function Loading() {
  return <div className="center">Cargando…</div>
}
