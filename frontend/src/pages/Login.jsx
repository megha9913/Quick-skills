import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../useAuth'
import PublicBrand from '../components/PublicBrand'
import { getApiErrorMessage } from '../services/apiClient'

export default function Login() {
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const { isAuthenticated, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const passwordChanged = location.state?.passwordChanged === true

  if (isAuthenticated) return <Navigate to="/dashboard" replace />

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setSubmitting(true)

    const data = new FormData(event.currentTarget)

    try {
      await login({
        email: data.get('email'),
        password: data.get('password'),
      })
      navigate('/dashboard', { replace: true })
    } catch (requestError) {
      setError(getApiErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-surface-subtle p-6">
      <div className="w-full max-w-md">
        <PublicBrand />
        <section className="mt-6 rounded-lg border border-outline-variant bg-surface p-8 shadow-sm">
          <div className="text-center"><h1 className="font-headline text-headline-lg font-bold">Welcome back</h1><p className="mt-1 text-body-md text-on-surface-variant">Log in to manage your skill exchanges and sessions.</p></div>
          {passwordChanged && <p role="status" className="mt-4 text-center text-sm text-success">Password changed successfully. Please log in again.</p>}
          <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
            <label className="flex flex-col gap-1.5 text-sm font-medium">Email<input name="email" type="email" required placeholder="alex.rivera@example.com" className="rounded border border-outline-variant px-3.5 py-2.5" /></label>
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between"><label htmlFor="login-password" className="text-sm font-medium">Password</label><Link to="/forgot-password" className="text-sm font-semibold text-primary hover:underline">Forgot password?</Link></div>
              <div className="relative"><input id="login-password" name="password" type={showPassword ? 'text' : 'password'} required placeholder="Enter your password" className="w-full rounded border border-outline-variant px-3.5 py-2.5 pr-10" /><button type="button" onClick={() => setShowPassword((current) => !current)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute right-3 top-3 text-on-surface-variant">{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
            </div>
            {error && <p role="alert" className="text-sm text-error">{error}</p>}
            <button type="submit" disabled={submitting} className="mt-2 rounded bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60">{submitting ? 'Logging in...' : 'Log In'}</button>
          </form>
          <p className="mt-6 text-center text-sm text-on-surface-variant">New to QuickSkill? <Link to="/signup" className="font-semibold text-primary hover:underline">Create a free student account</Link></p>
        </section>
      </div>
    </main>
  )
}
