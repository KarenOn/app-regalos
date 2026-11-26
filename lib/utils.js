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

// ---------- Monedas: pesos dominicanos (RD$) y dólares (US$) ----------
export const CURRENCIES = [['DOP', 'RD$'], ['USD', 'US$']]

// ¿En qué moneda está guardado este precio? Por defecto, pesos dominicanos
export function currencyOf(price) {
  return /US\$|USD|U\$S/i.test(String(price || '')) ? 'USD' : 'DOP'
}

// 1500 -> "RD$1,500"   433.333 -> "RD$433.33"   (o "US$1,500")
export function formatMoney(n, currency = 'DOP') {
  if (n == null || isNaN(n)) return ''
  const rounded = Math.round(n * 100) / 100
  const decimals = Number.isInteger(rounded) ? 0 : 2
  return new Intl.NumberFormat('es-DO', { style: 'currency', currency, minimumFractionDigits: decimals, maximumFractionDigits: 2 }).format(rounded)
}

// Muestra cualquier precio guardado con su moneda y separador de miles
export function formatPrice(price) {
  const n = parseAmount(price)
  return n == null ? price || '' : formatMoney(n, currencyOf(price))
}

// Precio dividido entre varias personas, en la misma moneda
export function splitPrice(price, people) {
  const total = parseAmount(price)
  if (!total || !people) return null
  return formatMoney(total / people, currencyOf(price))
}

// Mientras se escribe: "1500" -> "1,500"   "2500.5" -> "2,500.5"
export function formatAmountInput(value) {
  const clean = String(value).replace(/[^\d.]/g, '')
  const [int, ...rest] = clean.split('.')
  const withCommas = int.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return rest.length ? `${withCommas}.${rest.join('').slice(0, 2)}` : withCommas
}
