import { useState } from 'react'
import { CheckCircle2, Eye, EyeOff } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import PublicBrand from '../components/PublicBrand'
import { getApiErrorMessage } from '../services/apiClient'
import { resetAccountPassword } from '../services/authService'

export default function ResetPassword() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setSuccess('')

    const data = new FormData(event.currentTarget)
    const newPassword = data.get('newPassword')
    const confirmPassword = data.get('confirmPassword')

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    if (
      newPassword.length < 8 ||
      !/[a-z]/.test(newPassword) ||
      !/[A-Z]/.test(newPassword) ||
      !/\d/.test(newPassword)
    ) {
      setError(
        'Password must be at least 8 characters and include lowercase, uppercase, and numeric characters.',
      )
      return
    }

    setSubmitting(true)
    try {
      const result = await resetAccountPassword({
        token,
        newPassword,
        confirmPassword,
      })
      setSuccess(result.message)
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
            <h1 className="font-headline text-headline-lg font-bold">Choose a new password</h1>
            <p className="mt-1 text-body-md text-on-surface-variant">
              Enter and confirm your new QuickSkill password.
            </p>
          </div>

          {!token ? (
            <div role="alert" className="mt-6 rounded-md bg-error-container p-4 text-sm text-on-error-container">
              This password reset link is invalid. Request a new link to continue.
            </div>
          ) : success ? (
            <div role="status" className="mt-6 rounded-md bg-success-container p-4 text-sm text-on-success-container">
              <p className="flex items-center gap-2 font-semibold">
                <CheckCircle2 size={18} />
                {success}
              </p>
              <Link to="/login" className="mt-3 inline-block font-semibold underline">
                Continue to Log In
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                New password
                <div className="relative">
                  <input
                    name="newPassword"
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    placeholder="At least 8 characters"
                    className="w-full rounded border border-outline-variant px-3.5 py-2.5 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((current) => !current)}
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-3 text-on-surface-variant"
                  >
                    {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </label>

              <label className="flex flex-col gap-1.5 text-sm font-medium">
                Confirm password
                <div className="relative">
                  <input
                    name="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    placeholder="Re-enter your password"
                    className="w-full rounded border border-outline-variant px-3.5 py-2.5 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((current) => !current)}
                    aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-3 text-on-surface-variant"
                  >
                    {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </label>

              {error && <p role="alert" className="text-sm text-error">{error}</p>}
              <button
                type="submit"
                disabled={submitting}
                className="mt-2 rounded bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? 'Updating...' : 'Reset Password'}
              </button>
            </form>
          )}

          <Link to="/login" className="mt-6 inline-flex text-sm font-semibold text-primary hover:underline">
            Back to Log In
          </Link>
        </section>
      </div>
    </main>
  )
}
