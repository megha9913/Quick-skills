import { useState } from 'react'
import { ArrowLeft, CheckCircle2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import PublicBrand from '../components/PublicBrand'
import { getApiErrorMessage } from '../services/apiClient'
import { requestPasswordReset } from '../services/authService'

export default function ForgotPassword() {
  const [error, setError] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setConfirmation('')
    setSubmitting(true)

    const data = new FormData(event.currentTarget)

    try {
      const result = await requestPasswordReset(data.get('email'))
      setConfirmation(result.message)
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
          <div className="text-center">
            <h1 className="font-headline text-headline-lg font-bold">Reset your password</h1>
            <p className="mt-1 text-body-md text-on-surface-variant">
              Enter your registered email address to receive reset instructions.
            </p>
          </div>
          <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Email
              <input
                name="email"
                type="email"
                required
                placeholder="alex.rivera@example.com"
                className="rounded border border-outline-variant px-3.5 py-2.5"
              />
            </label>
            {error && <p role="alert" className="text-sm text-error">{error}</p>}
            {confirmation && (
              <p role="status" className="flex items-start gap-2 rounded-md bg-success-container p-4 text-sm text-on-success-container">
                <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
                {confirmation}
              </p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="mt-2 rounded bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Sending...' : 'Send Reset Link'}
            </button>
          </form>
          <Link to="/login" className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
            <ArrowLeft size={16} />
            Back to Log In
          </Link>
        </section>
      </div>
    </main>
  )
}
