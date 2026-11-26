'use client'
import { UserProvider } from '@/lib/useUser'
import TabBar from '@/components/TabBar'
import { Loading } from '@/components/ui'

// Todo lo que está dentro de (app) comparte sesión y barra de pestañas,
// así cambiar de pestaña no vuelve a cargar nada.
export default function AppLayout({ children }) {
  return (
    <UserProvider fallback={<Loading />}>
      {children}
      <TabBar />
    </UserProvider>
  )
}
