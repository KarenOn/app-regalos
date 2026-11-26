'use client'
import { useCallback, useEffect, useState } from 'react'

// Caché en memoria: las pantallas muestran al instante lo último que se cargó
// y en segundo plano piden datos frescos.
const store = new Map()
const errors = new Map()
const listeners = new Map()
const inflight = new Map()

function notify(key) {
  listeners.get(key)?.forEach((fn) => fn({ data: store.get(key), error: errors.get(key) }))
}

export function getCached(key) {
  return store.get(key)
}

export function setCached(key, value) {
  store.set(key, value)
  errors.delete(key)
  notify(key)
}

export function fetchKey(key, fetcher) {
  if (inflight.has(key)) return inflight.get(key)
  const p = Promise.resolve()
    .then(fetcher)
    .then((value) => { setCached(key, value); return value })
    .catch((err) => {
      console.error(`[datos] no se pudo cargar "${key}":`, err)
      errors.set(key, err)
      notify(key)
      throw err
    })
    .finally(() => inflight.delete(key))
  inflight.set(key, p)
  return p
}

export function clearCache() {
  store.clear()
  errors.clear()
}

// Devuelve [datos, recargar, error]. Si algo falla, "error" trae el motivo
// en vez de quedarse cargando para siempre.
export function useCached(key, fetcher) {
  const [state, setState] = useState(() => ({ data: key ? store.get(key) : undefined, error: null }))

  useEffect(() => {
    if (!key) return
    setState({ data: store.get(key), error: errors.get(key) })
    const set = listeners.get(key) || new Set()
    set.add(setState)
    listeners.set(key, set)
    fetchKey(key, fetcher).catch(() => {})
    return () => set.delete(setState)
  }, [key])

  const reload = useCallback(() => (key ? fetchKey(key, fetcher) : Promise.resolve()), [key])
  return [state.data, reload, state.error]
}
