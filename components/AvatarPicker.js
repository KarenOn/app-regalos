'use client'
import { Check } from 'lucide-react'
import { Avatar } from '@/components/ui'
import AVATARS from '@/lib/avatars.json'

export const hasAvatars = AVATARS.length > 0

// Cuadrícula para elegir avatar. value = nombre del archivo o null (solo inicial)
export default function AvatarPicker({ name, value, onChange, allowNone = true }) {
  return (
    <div className="avatar-grid" role="radiogroup" aria-label="Avatar">
      {allowNone && (
        <button type="button" role="radio" aria-checked={!value} aria-label="Solo mi inicial"
          className={'avatar-option' + (!value ? ' on' : '')} onClick={() => onChange(null)}>
          <Avatar name={name} size={56} />
          {!value && <span className="avatar-check"><Check size={14} strokeWidth={3} /></span>}
        </button>
      )}
      {AVATARS.map((file) => (
        <button type="button" key={file} role="radio" aria-checked={value === file} aria-label={file.replace(/\.\w+$/, '').replace(/-/g, ' ')}
          className={'avatar-option' + (value === file ? ' on' : '')} onClick={() => onChange(file)}>
          <Avatar name={name} avatar={file} size={56} />
          {value === file && <span className="avatar-check"><Check size={14} strokeWidth={3} /></span>}
        </button>
      ))}
    </div>
  )
}
