// Lee las imágenes de public/avatares y arma la lista que usa la app.
// Se ejecuta solo antes de "npm run dev" y "npm run build" (también en Vercel).
import { readdirSync, writeFileSync, existsSync } from 'node:fs'

const dir = 'public/avatares'
const files = existsSync(dir)
  ? readdirSync(dir).filter((f) => /\.(png|jpe?g|webp|svg|gif|avif)$/i.test(f)).sort((a, b) => a.localeCompare(b, 'es', { numeric: true }))
  : []
writeFileSync('lib/avatars.json', JSON.stringify(files, null, 2) + '\n')
console.log(`Avatares encontrados: ${files.length}`)
