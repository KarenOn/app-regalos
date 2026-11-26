'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { House, Gift, HeartHandshake, UserRound } from 'lucide-react'

const TABS = [
  { href: '/', label: 'Inicio', Icon: House },
  { href: '/mi-lista', label: 'Mi lista', Icon: Gift },
  { href: '/yo-regalo', label: 'Yo regalo', Icon: HeartHandshake },
  { href: '/perfil', label: 'Perfil', Icon: UserRound },
]

export default function TabBar() {
  const path = usePathname()
  if (path.startsWith('/mi-lista/') || path.startsWith('/unirse') || path.startsWith('/bienvenida') || path.endsWith('/mis-regalos')) return null
  return (
    <nav className="tabbar">
      {TABS.map(({ href, label, Icon }) => {
        const on = href === '/' ? path === '/' || path.startsWith('/grupo') || path.startsWith('/lista') : path.startsWith(href)
        return (
          <Link key={href} href={href} prefetch className={'tab' + (on ? ' on' : '')}>
            <Icon size={22} strokeWidth={2.2} />
            {label}
          </Link>
        )
      })}
    </nav>
  )
}
