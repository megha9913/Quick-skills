import { useEffect, useState } from 'react'
import { ArrowRight, Bell, CalendarDays, Compass, Inbox, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import ExchangeRequestDialog from '../components/ExchangeRequestDialog'
import Avatar from '../components/Avatar'
import { getApiErrorMessage } from '../services/apiClient'
import { getSessions } from '../services/sessionService'
import { getMySkills, getStudentMatches } from '../services/userService'
import { useAuth } from '../useAuth'
import { getReceivedRequests } from '../services/exchangeService'
import { useAppState } from '../useAppState'

export default function Dashboard() {
  const { user } = useAuth()
  const {
    latestNotification,
    notificationsLoading,
    notificationsError,
    refreshNotificationSummary,
  } = useAppState()
  const [matches, setMatches] = useState([])
  const [matchLoading, setMatchLoading] = useState(true)
  const [matchError, setMatchError] = useState('')
  const [matchRetryKey, setMatchRetryKey] = useState(0)
  const [pendingRequests, setPendingRequests] = useState([])
  const [pendingLoading, setPendingLoading] = useState(true)
  const [pendingError, setPendingError] = useState('')
  const [pendingRetryKey, setPendingRetryKey] = useState(0)
  const [skills, setSkills] = useState({ teachSkills: [], learnSkills: [] })
  const [skillsOwnerId, setSkillsOwnerId] = useState(null)
  const [skillsLoading, setSkillsLoading] = useState(true)
  const [skillsError, setSkillsError] = useState('')
  const [skillsRetryKey, setSkillsRetryKey] = useState(0)
  const [upcomingSessions, setUpcomingSessions] = useState([])
  const [sessionsLoading, setSessionsLoading] = useState(true)
  const [sessionsError, setSessionsError] = useState('')
  const [sessionsRetryKey, setSessionsRetryKey] = useState(0)
  const [requestTarget, setRequestTarget] = useState(null)
  const [requestNotice, setRequestNotice] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadMatches() {
      setMatches([])
      setMatchLoading(true)
      setMatchError('')

      try {
        const result = await getStudentMatches(
          { page: 1, pageSize: 3 },
          controller.signal,
        )
        if (!controller.signal.aborted) setMatches(result.matches)
      } catch (requestError) {
        if (requestError.code !== 'ERR_CANCELED') {
          setMatchError(getApiErrorMessage(requestError))
        }
      } finally {
        if (!controller.signal.aborted) setMatchLoading(false)
      }
    }

    loadMatches()
    return () => controller.abort()
  }, [matchRetryKey, user?.id])

  useEffect(() => {
    let active = true

    async function loadPendingRequests() {
      setPendingRequests([])
      setPendingLoading(true)
      setPendingError('')
      try {
        const requests = await getReceivedRequests()
        if (active) {
          setPendingRequests(requests.filter((item) => item.status === 'pending'))
        }
      } catch (requestError) {
        if (active) setPendingError(getApiErrorMessage(requestError))
      } finally {
        if (active) setPendingLoading(false)
      }
    }

    loadPendingRequests()
    return () => {
      active = false
    }
  }, [pendingRetryKey, user?.id])

  useEffect(() => {
    let active = true
    const accountId = user?.id

    async function loadSkills() {
      setSkills({ teachSkills: [], learnSkills: [] })
      setSkillsOwnerId(null)
      setSkillsLoading(true)
      setSkillsError('')

      try {
        const result = await getMySkills()
        if (active) {
          setSkills(result)
          setSkillsOwnerId(accountId)
        }
      } catch (requestError) {
        if (active) {
          setSkills({ teachSkills: [], learnSkills: [] })
          setSkillsOwnerId(accountId)
          setSkillsError(getApiErrorMessage(requestError))
        }
      } finally {
        if (active) setSkillsLoading(false)
      }
    }

    loadSkills()
    return () => {
      active = false
    }
  }, [skillsRetryKey, user?.id])

  const accountSkills =
    skillsOwnerId === user?.id
      ? skills
      : { teachSkills: [], learnSkills: [] }
  const accountSkillsLoading =
    skillsOwnerId !== user?.id || skillsLoading

  useEffect(() => {
    const controller = new AbortController()

    async function loadUpcomingSessions() {
      setUpcomingSessions([])
      setSessionsLoading(true)
      setSessionsError('')
      try {
        const result = await getSessions('upcoming', controller.signal)
        if (!controller.signal.aborted) setUpcomingSessions(result)
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setSessionsError(getApiErrorMessage(requestError))
        }
      } finally {
        if (!controller.signal.aborted) setSessionsLoading(false)
      }
    }

    loadUpcomingSessions()
    return () => controller.abort()
  }, [sessionsRetryKey, user?.id])

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-8">
      <section className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col justify-between gap-5 rounded-lg border border-outline-variant bg-surface p-6 shadow-sm lg:col-span-2">
          <div><span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-on-secondary"><Sparkles size={14} />100% Free Peer Exchange</span><h2 className="mt-3 font-headline text-headline-lg font-bold">Welcome back, {user?.name || 'student'}</h2><p className="mt-2 max-w-xl text-body-md text-on-surface-variant">Manage your profile, discover complementary skills, and keep up with your exchanges.</p></div>
          <div className="flex flex-wrap gap-3"><Link to="/explore" className="inline-flex items-center gap-2 rounded bg-primary px-5 py-2.5 text-sm font-semibold text-white"><Compass size={17} />Explore Students</Link><Link to="/requests" className="rounded bg-secondary px-5 py-2.5 text-sm font-semibold text-on-secondary">Review {pendingLoading ? '...' : pendingRequests.length} Requests</Link></div>
        </div>
        <div className="flex flex-col justify-between gap-4 rounded-lg border border-outline-variant bg-surface p-6 shadow-sm"><div><h3 className="font-headline text-lg font-semibold">Your Profile</h3><p className="text-sm text-on-surface-variant">Add profile details and skills so other students can find a good exchange match.</p></div><Link to="/profile" className="self-start rounded bg-secondary px-4 py-2 text-sm font-semibold text-on-secondary">Edit Profile</Link></div>
      </section>

      <section className="grid gap-6 md:grid-cols-2">
        <SkillCard title="Skills I Can Teach" skills={accountSkills.teachSkills} loading={accountSkillsLoading} error={skillsError} onRetry={() => { setSkillsError(''); setSkillsLoading(true); setSkillsRetryKey((current) => current + 1) }} />

        <SkillCard title="Skills I Want to Learn" skills={accountSkills.learnSkills} loading={accountSkillsLoading} error={skillsError} onRetry={() => { setSkillsError(''); setSkillsLoading(true); setSkillsRetryKey((current) => current + 1) }} />
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between gap-4"><div><h2 className="font-headline text-xl font-semibold">Suggested Student Matches</h2><p className="text-sm text-on-surface-variant">Students whose teaching and learning skills align with yours</p></div><Link to="/explore" className="flex items-center gap-1 text-sm font-semibold text-primary">View all <ArrowRight size={16} /></Link></div>
        {matchLoading ? (
          <div className="grid min-h-[180px] place-items-center rounded-lg border border-outline-variant bg-surface text-sm text-on-surface-variant">Loading student matches...</div>
        ) : matchError ? (
          <div role="alert" className="rounded-lg border border-error-container bg-error-container p-5 text-sm text-on-error-container"><p>{matchError}</p><button onClick={() => setMatchRetryKey((current) => current + 1)} className="mt-3 rounded bg-on-error-container px-4 py-2 text-sm font-semibold text-error-container">Retry</button></div>
        ) : matches.length === 0 ? (
          <div className="rounded-lg border border-outline-variant bg-surface p-8 text-center text-sm text-on-surface-variant">No complementary matches are available yet. Add teach and learn skills to your profile to find peers.</div>
        ) : (
          <div className="grid gap-6 md:grid-cols-3">
            {matches.map(({ student, matchedSkills }) => (
              <article key={student.id} className="flex h-full flex-col justify-between gap-5 rounded-lg border border-outline-variant bg-surface p-6 shadow-sm">
                <div>
                  <div className="flex flex-wrap items-start gap-3">
                    <Avatar name={student.name} profileImage={student.profileImage} className="h-12 w-12 text-lg" />
                    <div><h3 className="font-title font-semibold">{student.name}</h3><p className="text-sm text-on-surface-variant">{student.college || 'College not added'}</p></div>
                    <span className="ml-auto rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-on-secondary">Complementary</span>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {matchedSkills.youTeachTheyWant.map((item) => <span key={`teach-${item.skillId}`} className="rounded-full bg-secondary px-2.5 py-1 text-xs text-on-secondary">You teach {item.name}</span>)}
                    {matchedSkills.theyTeachYouWant.map((item) => <span key={`learn-${item.skillId}`} className="rounded-full bg-surface-container px-2.5 py-1 text-xs text-on-surface-variant">They teach {item.name}</span>)}
                  </div>
                </div>
                <div className="flex gap-2 border-t border-outline-variant pt-3">
                  <button onClick={() => setRequestTarget(student)} className="flex-1 rounded bg-primary px-4 py-2 text-sm font-semibold text-white">Send Request</button>
                  <Link to={`/students/${student.id}`} className="rounded bg-secondary px-4 py-2 text-sm font-semibold text-on-secondary">Profile</Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="grid gap-6 lg:grid-cols-3">
        <SummaryCard title="Pending Requests" link="/requests">
          {pendingLoading ? (
            <p className="text-sm text-on-surface-variant">Loading requests...</p>
          ) : pendingError ? (
            <div role="alert" className="text-sm text-error">
              <p>{pendingError}</p>
              <button
                type="button"
                onClick={() => {
                  setPendingError('')
                  setPendingLoading(true)
                  setPendingRetryKey((current) => current + 1)
                }}
                className="mt-2 font-semibold"
              >
                Retry
              </button>
            </div>
          ) : pendingRequests.length ? (
            <div className="flex items-center gap-3 rounded border border-outline-variant bg-surface-subtle p-3"><Inbox size={18} className="text-primary" /><div><strong className="block text-sm">{pendingRequests[0].sender.name}</strong><span className="text-xs text-on-surface-variant">{pendingRequests[0].requestedSkills.map((item) => item.name).join(', ')} ↔ {pendingRequests[0].offeredSkills.map((item) => item.name).join(', ')}</span></div></div>
          ) : (
            <p className="text-sm text-on-surface-variant">No pending requests.</p>
          )}
        </SummaryCard>
        <SummaryCard title="Upcoming Sessions" link="/sessions">
          {sessionsLoading ? (
            <p className="text-sm text-on-surface-variant">Loading sessions...</p>
          ) : sessionsError ? (
            <div role="alert" className="text-sm text-error">
              <p>{sessionsError}</p>
              <button
                type="button"
                onClick={() => {
                  setSessionsError('')
                  setSessionsLoading(true)
                  setSessionsRetryKey((current) => current + 1)
                }}
                className="mt-2 font-semibold"
              >
                Retry
              </button>
            </div>
          ) : upcomingSessions.length ? (
            <div className="flex items-center gap-3 rounded border border-outline-variant bg-surface-subtle p-3">
              <CalendarDays size={18} className="text-primary" />
              <div>
                <strong className="block text-sm">{upcomingSessions[0].title}</strong>
                <span className="text-xs text-on-surface-variant">
                  {new Date(upcomingSessions[0].scheduledAt).toLocaleString()}
                </span>
              </div>
            </div>
          ) : (
            <p className="text-sm text-on-surface-variant">No upcoming sessions.</p>
          )}
        </SummaryCard>
        <SummaryCard title="Recent Notifications" link="/notifications">
          {notificationsLoading ? (
            <p className="text-sm text-on-surface-variant">Loading notifications...</p>
          ) : notificationsError ? (
            <div role="alert" className="text-sm text-error">
              <p>{notificationsError}</p>
              <button
                type="button"
                onClick={refreshNotificationSummary}
                className="mt-2 font-semibold"
              >
                Retry
              </button>
            </div>
          ) : latestNotification ? (
            <div className="flex items-start gap-3">
              <Bell size={18} className="mt-0.5 text-primary" />
              <div>
                <p className="text-sm font-semibold">{latestNotification.title}</p>
                <p className="text-sm text-on-surface-variant">{latestNotification.message}</p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-on-surface-variant">No notifications yet.</p>
          )}
        </SummaryCard>
      </section>
      {requestNotice && <p role="status" className="text-sm text-success">{requestNotice}</p>}
      {requestTarget && (
        <ExchangeRequestDialog
          target={requestTarget}
          onClose={() => setRequestTarget(null)}
          onSuccess={() => setRequestNotice(`Exchange request sent to ${requestTarget.name}.`)}
        />
      )}
    </div>
  )
}

function SkillCard({ title, skills, loading, error, onRetry }) {
  return (
    <article className="rounded-lg border border-outline-variant bg-surface p-6 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-headline text-lg font-semibold">{title}</h2>
        <Link to="/profile#skills" className="text-sm font-semibold text-primary">Edit</Link>
      </div>
      {loading ? (
        <p className="text-sm text-on-surface-variant">Loading skills...</p>
      ) : error ? (
        <div role="alert" className="text-sm text-error">
          <p>{error}</p>
          <button type="button" onClick={onRetry} className="mt-2 font-semibold">Retry</button>
        </div>
      ) : skills.length ? (
        <div className="flex flex-wrap gap-2">
          {skills.map((skill) => (
            <span key={skill.id} className="rounded-full bg-primary-container px-3 py-1.5 text-sm text-on-primary-container">{skill.name}</span>
          ))}
        </div>
      ) : (
        <p className="text-sm text-on-surface-variant">No skills added yet.</p>
      )}
    </article>
  )
}

function SummaryCard({ title, link, children }) {
  return <article className="rounded-lg border border-outline-variant bg-surface p-6 shadow-sm"><div className="mb-4 flex items-center justify-between"><h2 className="font-headline text-lg font-semibold">{title}</h2><Link to={link} className="text-sm font-semibold text-primary">Manage</Link></div>{children}</article>
}
