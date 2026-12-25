import { useState } from 'react'
import { Eye, EyeOff, LogOut, Moon, Sun } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../useAuth'
import { changeAccountPassword } from '../services/authService'
import {
  clearQuickSkillUserData,
  getApiErrorMessage,
} from '../services/apiClient'
import { useTheme } from '../useTheme'

export default function Settings() {
  const { logout, user } = useAuth()
  const { theme, setTheme } = useTheme()
  const navigate = useNavigate()
  const [passwordError, setPasswordError] = useState('')
  const [passwordSaving, setPasswordSaving] = useState(false)
  const [visible, setVisible] = useState({ current: false, newPassword: false, confirm: false })

  const submitPassword = async (event) => {
    event.preventDefault()
    setPasswordError('')
    const data = new FormData(event.currentTarget)
    const currentPassword = data.get('currentPassword')
    const newPassword = data.get('newPassword')
    const confirmPassword = data.get('confirmPassword')

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError('All password fields are required.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation do not match.')
      return
    }
    if (newPassword === currentPassword) {
      setPasswordError('New password must be different from the current password.')
      return
    }
    if (newPassword.length < 8 || !/[a-z]/.test(newPassword) || !/[A-Z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setPasswordError('New password must be at least 8 characters and include lowercase, uppercase, and numeric characters.')
      return
    }

    setPasswordSaving(true)
    try {
      await changeAccountPassword({
        currentPassword,
        newPassword,
        confirmPassword,
      })
      clearQuickSkillUserData()
      window.dispatchEvent(new Event('quickskills:unauthorized'))
      navigate('/login', {
        replace: true,
        state: { passwordChanged: true },
      })
    } catch (requestError) {
      setPasswordError(getApiErrorMessage(requestError))
    } finally {
      setPasswordSaving(false)
    }
  }

  const handleLogout = async () => {
    if (!window.confirm('Are you sure you want to log out?')) return
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <section className="rounded-lg border border-outline-variant bg-surface p-6 shadow-sm">
        <h2 className="font-headline text-lg font-semibold">Appearance</h2>
        <p className="mt-1 text-sm text-on-surface-variant">
          Choose how QuickSkill looks on this account.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {[
            ['light', 'Light Mode', Sun],
            ['dark', 'Dark Mode', Moon],
          ].map(([value, label, Icon]) => (
            <button
              key={value}
              type="button"
              onClick={() => setTheme(value)}
              aria-pressed={theme === value}
              className={`flex items-center gap-3 rounded-lg border p-4 text-left text-sm font-semibold ${theme === value ? 'border-primary bg-primary-container text-on-primary-container' : 'border-outline-variant bg-surface text-on-surface hover:border-primary'}`}
            >
              <Icon size={18} />
              {label}
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-lg border border-outline-variant bg-surface p-6 shadow-sm">
        <h2 className="font-headline text-lg font-semibold">Account & Profile Settings</h2>
        <p className="mt-1 text-sm text-on-surface-variant">
          Account email: {user?.email || 'Unavailable'}
        </p>
        <p className="mt-3 text-sm text-on-surface-variant">
          Account settings are not editable here. You can update your public profile details on your profile page.
        </p>
        <Link to="/profile" className="mt-4 inline-flex rounded bg-secondary px-4 py-2 text-sm font-semibold text-on-secondary">
          Open Profile
        </Link>
      </section>

      <section className="rounded-lg border border-outline-variant bg-surface p-6 shadow-sm">
        <h2 className="font-headline text-lg font-semibold">Change Password</h2>
        <form onSubmit={submitPassword} className="mt-4 grid gap-4">
          {[
            ['currentPassword', 'Current Password', 'current'],
            ['newPassword', 'New Password', 'newPassword'],
            ['confirmPassword', 'Confirm New Password', 'confirm'],
          ].map(([name, label, visibleKey]) => (
            <label key={name} className="text-sm">
              {label}
              <div className="relative mt-1">
                <input name={name} type={visible[visibleKey] ? 'text' : 'password'} required className="h-10 w-full rounded border border-outline-variant px-3 pr-10" />
                <button type="button" onClick={() => setVisible((current) => ({ ...current, [visibleKey]: !current[visibleKey] }))} className="absolute right-2 top-2 text-on-surface-variant" aria-label={`${visible[visibleKey] ? 'Hide' : 'Show'} ${label}`}>
                  {visible[visibleKey] ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>
          ))}
          {passwordError && <p role="alert" className="text-sm text-error">{passwordError}</p>}
          <button type="submit" disabled={passwordSaving} className="w-fit rounded bg-primary px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
            {passwordSaving ? 'Changing...' : 'Change Password'}
          </button>
        </form>
      </section>

      <section className="rounded-lg border border-outline-variant bg-surface p-6 shadow-sm">
        <h2 className="font-headline text-lg font-semibold">Notifications & Privacy</h2>
        <p className="mt-2 text-sm text-on-surface-variant">
          Notification and privacy preferences are not currently configurable.
        </p>
        <Link to="/notifications" className="mt-4 inline-flex rounded bg-secondary px-4 py-2 text-sm font-semibold text-on-secondary">
          View Notifications
        </Link>
      </section>

      <section className="flex flex-col items-start justify-between gap-4 rounded-lg border border-outline-variant bg-surface p-6 shadow-sm sm:flex-row sm:items-center">
        <div>
          <h2 className="font-headline text-lg font-semibold">Sign Out</h2>
          <p className="mt-1 text-sm text-on-surface-variant">
            Log out of your QuickSkill student session on this device.
          </p>
        </div>
        <button onClick={handleLogout} className="inline-flex items-center gap-2 rounded bg-error-container px-5 py-2.5 text-sm font-semibold text-on-error-container hover:bg-error hover:text-on-error">
          <LogOut size={17} />
          Logout
        </button>
      </section>
    </div>
  )
}
