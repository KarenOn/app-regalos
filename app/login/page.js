'use client'
import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Gift, Check, User, Mail, Lock, ArrowRight, Eye, EyeOff } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { errorText } from '@/lib/utils'

function LoginForm() {
  const router = useRouter()
  const rawNext = useSearchParams().get('next')
  const next = rawNext && rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/'
  const [mode, setMode] = useState('registro')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPass, setShowPass] = useState(false)
  const isSignup = mode === 'registro'

  async function submit(e) {
    e.preventDefault()
    setError(''); setInfo('')
    if (isSignup && !name.trim()) return setError('Escribe tu nombre.')
    setLoading(true)
    if (isSignup) {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(), password, options: { data: { name: name.trim() } },
      })
      if (error) setError(errorText(error.message))
      else if (!data.session) setInfo('¡Cuenta creada! Revisa tu correo para confirmarla y luego inicia sesión.')
      else router.replace('/bienvenida?next=' + encodeURIComponent(next)) // pantalla para elegir avatar
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (error) setError(errorText(error.message))
      else router.replace(next)
    }
    setLoading(false)
  }

  return (
    <main className="app no-tabs">
      <div className="hero" aria-hidden>
        <div className="shape" style={{ background: 'var(--blue)', left: -30, top: 138, width: 170, height: 120, transform: 'rotate(14deg)' }} />
        <div className="shape" style={{ background: 'var(--pink)', right: -40, top: -30, width: 150, height: 120, transform: 'rotate(-12deg)' }} />
        <div className="shape" style={{ background: 'var(--coral)', right: -30, bottom: -40, width: 120, height: 110, transform: 'rotate(8deg)' }} />
        <div className="shape" style={{ background: 'var(--purple)', left: 24, top: -46, width: 96, height: 96, transform: 'rotate(-20deg)' }} />
        <div className="bubble"><Gift size={54} /></div>
        <div className="tag"><Check size={14} strokeWidth={3} /> Apartado</div>
      </div>

      <div className="stack" style={{ gap: 8 }}>
        <h1 className="title" style={{ fontSize: 32 }}>Regala sin repetir 🎁</h1>
        <p className="muted" style={{ fontSize: 17, lineHeight: 1.4 }}>
          Crea tu lista de deseos, invita a tu grupo y elijan regalos en secreto.
        </p>
      </div>

      <form className="stack" style={{ gap: 16 }} onSubmit={submit}>
        {isSignup && (
          <div className="field">
            <label htmlFor="name">Tu nombre</label>
            <div className="input"><User size={20} />
              <input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Ana López" autoComplete="name" />
            </div>
          </div>
        )}
        <div className="field">
          <label htmlFor="email">Correo</label>
          <div className="input"><Mail size={20} />
            <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ana@correo.com" autoComplete="email" />
          </div>
        </div>
        <div className="field">
          <label htmlFor="password">Contraseña</label>
          <div className="input"><Lock size={20} />
            <input id="password" type={showPass ? 'text' : 'password'} required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo 6 caracteres" autoComplete={isSignup ? 'new-password' : 'current-password'} />
              <button type="button" onClick={() => setShowPass(!showPass)} aria-label={showPass ? 'Ocultar contraseña' : 'Ver contraseña'}
                style={{ display: 'grid', placeItems: 'center', width: 40, height: 40, marginRight: -10, color: 'var(--muted)' }}>
                {showPass ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
          </div>
        </div>

        {error && <p className="error">{error}</p>}
        {info && <p className="ok">{info}</p>}

        <button className="btn" disabled={loading}>
          {loading ? 'Un momento…' : isSignup ? 'Crear mi cuenta' : 'Entrar'} <ArrowRight size={20} />
        </button>
      </form>

      <p className="row" style={{ justifyContent: 'center', gap: 6, fontSize: 15 }}>
        <span className="muted">{isSignup ? '¿Ya tienes cuenta?' : '¿Eres nuevo?'}</span>
        <button type="button" style={{ fontWeight: 800, color: 'var(--accent)' }}
          onClick={() => { setMode(isSignup ? 'login' : 'registro'); setError(''); setInfo('') }}>
          {isSignup ? 'Inicia sesión' : 'Crea tu cuenta'}
        </button>
      </p>
    </main>
  )
}

export default function LoginPage() {
  return <Suspense><LoginForm /></Suspense>
}
