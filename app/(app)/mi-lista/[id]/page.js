'use client'
import { useParams } from 'next/navigation'
import { useUser } from '@/lib/useUser'
import { useCached } from '@/lib/cache'
import { K, Q } from '@/lib/queries'
import GiftForm from '@/components/GiftForm'
import { Loading, LoadError } from '@/components/ui'

export default function EditGiftPage() {
  const { id } = useParams()
  const user = useUser()
  const [gifts, reload, error] = useCached(K.myGifts, () => Q.myGifts(user.id))
  const gift = gifts?.find((g) => g.id === id)

  if (!gift && error) return <LoadError error={error} onRetry={reload} />
  if (gifts && !gift) return <div className="center">Este regalo ya no existe.</div>
  if (!gift) return <Loading />
  return <GiftForm gift={gift} />
}
