'use client'
// Apariencia: 'auto' (sigue al celular), 'light' o 'dark'. Se guarda en este dispositivo.
export function getTheme() {
  try { return localStorage.getItem('tema') || 'auto' } catch { return 'auto' }
}

export function setTheme(value) {
  try { localStorage.setItem('tema', value) } catch {}
  const root = document.documentElement
  if (value === 'light' || value === 'dark') root.dataset.theme = value
  else delete root.dataset.theme
}

// Se ejecuta antes de pintar la página para que no parpadee en blanco
export const themeScript =
  "try{var t=localStorage.getItem('tema');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}"
