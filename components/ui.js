'use client'
import { useRouter } from 'next/navigation'
import { ChevronLeft, Gift, Heart, ExternalLink, RefreshCw } from 'lucide-react'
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

// Mensaje cuando algo no se pudo cargar, con botón para reintentar
export function LoadError({ error, onRetry }) {
  const missing = /does not exist|schema cache|could not find/i.test(error?.message || '')
  return (
    <div className="center" style={{ padding: 20 }}>
      <div className="empty" style={{ width: '100%' }}>
        <p style={{ color: 'var(--danger)', fontSize: 17, fontWeight: 900 }}>No se pudo cargar</p>
        <p style={{ fontSize: 14 }}>
          {missing
            ? 'Falta actualizar la base de datos: ejecuta en Supabase los archivos SQL 02 y 03.'
            : 'Revisa tu conexión a internet e intenta de nuevo.'}
        </p>
        {error?.message && <p style={{ fontSize: 12, opacity: 0.7 }}>{error.message}</p>}
        {onRetry && <button className="btn sm" style={{ marginTop: 6 }} onClick={() => onRetry().catch(() => {})}><RefreshCw size={18} /> Reintentar</button>}
      </div>
    </div>
  )
}

export function Loading() {
  return <div className="center">Cargando…</div>
}
