import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { getApiErrorMessage } from '../services/apiClient'
import {
  createExchangeRequest,
  getReceivedRequests,
  getSentRequests,
} from '../services/exchangeService'
import { getMySkills } from '../services/userService'

export default function ExchangeRequestDialog({
  target,
  onClose,
  onSuccess,
}) {
  const [teachSkills, setTeachSkills] = useState([])
  const [learnSkills, setLearnSkills] = useState([])
  const [offeredSkill, setOfferedSkill] = useState('')
  const [requestedSkill, setRequestedSkill] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function loadOptions() {
      setLoading(true)
      setError('')

      try {
        const [skills, sent, received] = await Promise.all([
          getMySkills(),
          getSentRequests(),
          getReceivedRequests(),
        ])

        if (!active) return

        setTeachSkills(skills.teachSkills)
        setLearnSkills(skills.learnSkills)
        setOfferedSkill(skills.teachSkills[0]?.skillId || '')
        setRequestedSkill(skills.learnSkills[0]?.skillId || '')

        const activeRequest = [...sent, ...received].some(
          (item) =>
            (item.senderId === target.id || item.receiverId === target.id) &&
            ['pending', 'accepted'].includes(item.status),
        )

        if (activeRequest) {
          setError(
            'An active exchange request already exists with this student.',
          )
        }
      } catch (requestError) {
        if (active) setError(getApiErrorMessage(requestError))
      } finally {
        if (active) setLoading(false)
      }
    }

    loadOptions()
    return () => {
      active = false
    }
  }, [target.id])

  const submit = async (event) => {
    event.preventDefault()
    setSubmitting(true)
    setError('')

    try {
      const request = await createExchangeRequest({
        receiverId: target.id,
        offeredSkills: [offeredSkill],
        requestedSkills: [requestedSkill],
        message,
      })
      onSuccess?.(request)
      onClose()
    } catch (requestError) {
      setError(getApiErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  const unavailable =
    !loading && (teachSkills.length === 0 || learnSkills.length === 0)

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-on-surface/50 dark:bg-black/60 p-4" role="dialog" aria-modal="true">
      <form onSubmit={submit} className="w-full max-w-md rounded-lg border border-outline-variant bg-surface p-6 shadow-xl">
        <div className="flex justify-between">
          <h2 className="font-headline text-lg font-bold">Propose Skill Exchange</h2>
          <button type="button" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <p className="mt-2 text-sm text-on-surface-variant">Propose a free skill swap with {target.name}.</p>

        {loading ? (
          <p className="mt-5 text-sm text-on-surface-variant">Loading your skills...</p>
        ) : unavailable ? (
          <p role="alert" className="mt-5 rounded bg-error-container p-3 text-sm text-on-error-container">Add at least one teach skill and one learn skill to your profile before sending a request.</p>
        ) : (
          <>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="text-sm">You Teach
                <select required value={offeredSkill} onChange={(event) => setOfferedSkill(event.target.value)} className="mt-1 h-10 w-full rounded border border-outline-variant px-3">
                  {teachSkills.map((skill) => <option key={skill.id} value={skill.skillId}>{skill.name}</option>)}
                </select>
              </label>
              <label className="text-sm">You Learn
                <select required value={requestedSkill} onChange={(event) => setRequestedSkill(event.target.value)} className="mt-1 h-10 w-full rounded border border-outline-variant px-3">
                  {learnSkills.map((skill) => <option key={skill.id} value={skill.skillId}>{skill.name}</option>)}
                </select>
              </label>
            </div>
            <label className="mt-4 block text-sm">Message
              <textarea required minLength={1} maxLength={1000} value={message} onChange={(event) => setMessage(event.target.value)} rows={3} placeholder="Hi! I'd love to swap skills this week..." className="mt-1 w-full rounded border border-outline-variant p-3" />
            </label>
          </>
        )}

        {error && <p role="alert" className="mt-4 text-sm text-error">{error}</p>}

        <div className="mt-5 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded border border-outline-variant px-4 py-2 text-sm">Cancel</button>
          <button type="submit" disabled={loading || submitting || unavailable || Boolean(error)} className="rounded bg-primary px-5 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">{submitting ? 'Sending...' : 'Send Request'}</button>
        </div>
      </form>
    </div>
  )
}
