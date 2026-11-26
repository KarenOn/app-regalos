const SOFTS = ['var(--cream)', 'var(--blue-soft)', 'var(--pink-soft)', 'var(--coral-soft)', 'var(--purple-soft)']

export function softColor(text = '') {
  let h = 0
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return SOFTS[h % SOFTS.length]
}

export function initial(name = '') {
  return (name.trim()[0] || '?').toUpperCase()
}

export function daysLeft(date) {
  if (!date) return null
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const d = new Date(date + 'T00:00:00')
  return Math.round((d - today) / 86400000)
}

export function formatDate(date) {
  if (!date) return ''
  return new Date(date + 'T00:00:00').toLocaleDateString('es', { day: 'numeric', month: 'long' })
}

export function fixUrl(url) {
  if (!url) return ''
  const u = url.trim()
  return /^https?:\/\//i.test(u) ? u : 'https://' + u
}

export function storeName(url) {
  try { return new URL(fixUrl(url)).hostname.replace(/^www\./, '') } catch { return 'Ver link' }
}

export function errorText(message = '') {
  const m = message.toLowerCase()
  if (m.includes('invalid login')) return 'Correo o contraseña incorrectos.'
  if (m.includes('already registered')) return 'Ese correo ya tiene una cuenta. Inicia sesión.'
  if (m.includes('at least 6')) return 'La contraseña debe tener al menos 6 caracteres.'
  if (m.includes('email not confirmed')) return 'Primero confirma tu correo (revisa tu bandeja).'
  if (m.includes('valid email') || m.includes('invalid format')) return 'Revisa que el correo esté bien escrito.'
  return message || 'Algo salió mal. Intenta de nuevo.'
}

// "Bs 1.200,50" -> 1200.5  |  "Bs 450" -> 450
export function parseAmount(price) {
  const m = String(price || '').replace(/\s/g, '').match(/\d[\d.,]*/)
  if (!m) return null
  let s = m[0].replace(/[.,]$/, '')
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, '')
  else if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.')
  else s = s.replace(/,/g, '')
  const n = parseFloat(s)
  return isNaN(n) ? null : n
}

// Precio dividido entre varias personas, con la misma moneda que escribió el dueño
export function splitPrice(price, people) {
  const total = parseAmount(price)
  if (!total || !people) return null
  const cur = (String(price).match(/^[^\d]*/)?.[0] || '').trim() || 'Bs'
  const each = total / people
  return `${cur} ${Number.isInteger(each) ? each : each.toFixed(2)}`
}
