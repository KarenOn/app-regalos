import { Nunito } from 'next/font/google'
import { themeScript } from '@/lib/theme'
import './globals.css'

const nunito = Nunito({ subsets: ['latin'], variable: '--font-nunito', weight: ['400', '600', '700', '800', '900'] })

export const metadata = {
  title: 'Regalos sin repetir',
  description: 'Crea tu lista de deseos y elijan regalos en secreto.',
}

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FFFBF7' },
    { media: '(prefers-color-scheme: dark)', color: '#15111C' },
  ],
}

export default function RootLayout({ children }) {
  return (
    <html lang="es" className={nunito.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  )
}
