'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronLeft, Gift, Heart, ExternalLink, RefreshCw } from 'lucide-react'
import { softColor, initial, fixUrl, storeName } from '@/lib/utils'

export function Avatar({ name, avatar, size = 42, style }) {
  return (
    <div className="avatar" style={{ width: size, height: size, background: softColor(name), fontSize: size * 0.4, overflow: 'hidden', ...style }}>
      {avatar
        ? <img src={`/avatares/${avatar}`} alt="" width={size} height={size} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        : initial(name)}
    </div>
  )
}

// people: [{ name, avatar }]
export function AvatarStack({ people, max = 3, size = 34, border = 'var(--surface)' }) {
  const shown = people.slice(0, max)
  const extra = people.length - shown.length
  const style = { width: size, height: size, border: `2.5px solid ${border}`, fontSize: size * 0.38, color: 'var(--ink)' }
  return (
    <div className="avatars">
      {shown.map((p, i) => <Avatar key={i} name={p.name} avatar={p.avatar} size={size} style={style} />)}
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
            ? 'Falta actualizar la base de datos: ejecuta en Supabase los archivos SQL nuevos de la carpeta supabase (hasta el 05).'
            : 'Revisa tu conexión a internet e intenta de nuevo.'}
        </p>
        {error?.message && <p style={{ fontSize: 12, opacity: 0.7 }}>{error.message}</p>}
        {onRetry && <button className="btn sm" style={{ marginTop: 6 }} onClick={() => onRetry().catch(() => {})}><RefreshCw size={18} /> Reintentar</button>}
      </div>
    </div>
  )
}

// Confirmación dentro de la app (no depende de las ventanitas del navegador)
// Uso: const [confirmEl, ask] = useConfirm(); if (await ask({ title: '¿Seguro?' })) { ... }
export function useConfirm() {
  const [req, setReq] = useState(null)
  const ask = (opts) => new Promise((resolve) => setReq({ ...opts, resolve }))
  const close = (value) => { req?.resolve(value); setReq(null) }
  const el = req && (
    <div className="overlay" onClick={() => close(false)}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="grabber" />
        <div className="stack" style={{ gap: 8 }}>
          <h2 className="title" style={{ fontSize: 24 }}>{req.title}</h2>
          {req.text && <p className="muted" style={{ fontSize: 16, lineHeight: 1.45 }}>{req.text}</p>}
        </div>
        <div className="stack" style={{ width: '100%', gap: 10 }}>
          <button className={'btn' + (req.danger ? ' danger' : '')} onClick={() => close(true)}>{req.ok || 'Sí'}</button>
          <button className="btn soft" onClick={() => close(false)}>{req.cancel || 'Cancelar'}</button>
        </div>
      </div>
    </div>
  )
  return [el, ask]
}

export function Loading() {
  return <div className="center">Cargando…</div>
}
