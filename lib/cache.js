'use client'
import { useCallback, useEffect, useState } from 'react'

// Caché en memoria: las pantallas muestran al instante lo último que se cargó
// y en segundo plano piden datos frescos.
const store = new Map()
const listeners = new Map()
const inflight = new Map()

export function getCached(key) {
  return store.get(key)
}

export function setCached(key, value) {
  store.set(key, value)
  listeners.get(key)?.forEach((fn) => fn(value))
}

export function fetchKey(key, fetcher) {
  if (inflight.has(key)) return inflight.get(key)
  const p = fetcher()
    .then((value) => { setCached(key, value); return value })
    .finally(() => inflight.delete(key))
  inflight.set(key, p)
  return p
}

export function clearCache() {
  store.clear()
}

export function useCached(key, fetcher) {
  const [data, setData] = useState(() => (key ? store.get(key) : undefined))

  useEffect(() => {
    if (!key) return
    setData(store.get(key))
    const set = listeners.get(key) || new Set()
    set.add(setData)
    listeners.set(key, set)
    fetchKey(key, fetcher).catch(() => {})
    return () => set.delete(setData)
  }, [key])

  const reload = useCallback(() => (key ? fetchKey(key, fetcher) : Promise.resolve()), [key])
  return [data, reload]
}
