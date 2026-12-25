import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import PublicBrand from '../components/PublicBrand'
import { useAuth } from '../useAuth'
import { getApiErrorMessage } from '../services/apiClient'

export default function Signup() {
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const { register } = useAuth()
  const navigate = useNavigate()

  const submit = async (event) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    if (data.get('password') !== data.get('confirm')) {
      setError('Passwords do not match.')
      return
    }

    setError('')
    setSubmitting(true)

    try {
      await register({
        name: data.get('name'),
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
          <div className="text-center"><h1 className="font-headline text-headline-lg font-bold">Create your student account</h1><p className="mt-1 text-body-md text-on-surface-variant">Join peers trading skills for free across campuses.</p></div>
          <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
            <label className="flex flex-col gap-1.5 text-sm font-medium">Full Name<input name="name" required placeholder="Alex Rivera" className="rounded border border-outline-variant px-3.5 py-2.5" /></label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">Email<input name="email" type="email" required placeholder="alex.rivera@example.com" className="rounded border border-outline-variant px-3.5 py-2.5" /></label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">Password<input name="password" type="password" required minLength={8} placeholder="At least 8 characters" className="rounded border border-outline-variant px-3.5 py-2.5" /></label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">Confirm Password<input name="confirm" type="password" required minLength={8} placeholder="Re-enter your password" className="rounded border border-outline-variant px-3.5 py-2.5" /></label>
            {error && <p role="alert" className="text-sm text-error">{error}</p>}
            <button type="submit" disabled={submitting} className="mt-2 rounded bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60">{submitting ? 'Creating account...' : 'Create Free Account'}</button>
          </form>
          <p className="mt-6 text-center text-sm text-on-surface-variant">Already have an account? <Link to="/login" className="font-semibold text-primary hover:underline">Log in</Link></p>
        </section>
      </div>
    </main>
  )
}
