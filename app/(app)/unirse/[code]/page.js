'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { useUser } from '@/lib/useUser'
import { errorText } from '@/lib/utils'
import { fetchKey } from '@/lib/cache'
import { K, Q } from '@/lib/queries'

export default function JoinPage() {
  const { code } = useParams()
  const user = useUser()
  const router = useRouter()
  const [error, setError] = useState('')

  useEffect(() => {
    supabase.rpc('join_group', { p_code: code }).then(({ data, error }) => {
      if (error) setError(errorText(error.message))
      else { fetchKey(K.groups, Q.groups).catch(() => {}); router.replace(`/grupo/${data}/mis-regalos?nuevo=1`) }
    })
  }, [user, code])

  return (
    <main className="app no-tabs">
      {error ? (
        <>
          <p className="error">{error}</p>
          <Link href="/" className="btn">Ir al inicio</Link>
        </>
      ) : (
        <div className="center">Uniéndote al grupo… 🎁</div>
      )}
    </main>
  )
}
