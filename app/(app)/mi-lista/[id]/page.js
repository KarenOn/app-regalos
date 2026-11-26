'use client'
import { useParams } from 'next/navigation'
import { useUser } from '@/lib/useUser'
import { useCached } from '@/lib/cache'
import { K, Q } from '@/lib/queries'
import GiftForm from '@/components/GiftForm'
import { Loading } from '@/components/ui'

export default function EditGiftPage() {
  const { id } = useParams()
  const user = useUser()
  const [gifts] = useCached(K.myGifts, () => Q.myGifts(user.id))
  const gift = gifts?.find((g) => g.id === id)

  if (!gift) return <Loading />
  return <GiftForm gift={gift} />
}
