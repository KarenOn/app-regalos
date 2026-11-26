import { Nunito } from 'next/font/google'
import './globals.css'

const nunito = Nunito({ subsets: ['latin'], variable: '--font-nunito', weight: ['400', '600', '700', '800', '900'] })

export const metadata = {
  title: 'Regalos sin repetir',
  description: 'Crea tu lista de deseos y elijan regalos en secreto.',
}

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#FFFBF7',
}

export default function RootLayout({ children }) {
  return (
    <html lang="es" className={nunito.variable}>
      <body>{children}</body>
    </html>
  )
}
