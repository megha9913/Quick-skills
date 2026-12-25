import { useEffect, useState } from 'react'
import { Search, SlidersHorizontal } from 'lucide-react'
import { getApiErrorMessage } from '../services/apiClient'
import { getStudents } from '../services/userService'
import {
  acceptExchangeRequest,
  getReceivedRequests,
  getSentRequests,
} from '../services/exchangeService'
import ExchangeRequestDialog from '../components/ExchangeRequestDialog'
import StudentCard from '../components/StudentCard'
import { useAppState } from '../useAppState'
import { SKILL_CATEGORIES } from '../constants/skillCategories'

const PAGE_SIZE = 20
const SKILL_SUGGESTIONS = [
  'Python',
  'React & TypeScript',
  'Data Structures',
  'UI/UX Design',
  'Public Speaking',
  'Spanish',
  'Video Editing',
  'Data Visualization',
]
const COLLEGE_SUGGESTIONS = [
  'California State University',
  'Stanford University',
  'University of California',
  'San Jose State University',
]
const AVAILABILITY_SUGGESTIONS = ['Weekdays', 'Evenings', 'Weekends']

export default function Explore() {
  const {
    isFavorite,
    favoritePendingIds,
    toggleFavorite,
  } = useAppState()
  const [query, setQuery] = useState('')
  const [teachSkill, setTeachSkill] = useState('all')
  const [learnSkill, setLearnSkill] = useState('all')
  const [category, setCategory] = useState('all')
  const [college, setCollege] = useState('all')
  const [availability, setAvailability] = useState('all')
  const [location, setLocation] = useState('all')
  const [page, setPage] = useState(1)
  const [students, setStudents] = useState([])
  const [pagination, setPagination] = useState({
    page: 1,
    totalPages: 0,
    total: 0,
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryKey, setRetryKey] = useState(0)
  const [requestTarget, setRequestTarget] = useState(null)
  const [requestSuccess, setRequestSuccess] = useState('')
  const [connectionStates, setConnectionStates] = useState(new Map())
  const [connectionStatesLoading, setConnectionStatesLoading] = useState(true)
  const [connectionStatesUnavailable, setConnectionStatesUnavailable] =
    useState(false)
  const [connectionPendingIds, setConnectionPendingIds] = useState([])
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const timeout = window.setTimeout(async () => {
      setLoading(true)
      setError('')

      const params = {
        page,
        pageSize: PAGE_SIZE,
        sortBy: 'name',
        sortOrder: 'asc',
      }

      if (query.trim()) params.search = query.trim()
      if (teachSkill !== 'all') params.teachSkill = teachSkill
      if (learnSkill !== 'all') params.learnSkill = learnSkill
      if (category !== 'all') params.category = category
      if (college !== 'all') params.college = college
      if (availability !== 'all') params.availability = availability
      if (location !== 'all') params.location = location

      try {
        const result = await getStudents(params, controller.signal)
        setStudents(result.students)
        setPagination(result.pagination)
      } catch (requestError) {
        if (requestError.code !== 'ERR_CANCELED') {
          setError(getApiErrorMessage(requestError))
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }, 350)

    return () => {
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [
    query,
    teachSkill,
    learnSkill,
    category,
    college,
    availability,
    location,
    page,
    retryKey,
  ])

  useEffect(() => {
    let active = true

    async function loadConnectionStates() {
      setConnectionStatesLoading(true)
      setConnectionStatesUnavailable(false)
      setActionError('')

      try {
        const [sent, received] = await Promise.all([
          getSentRequests(),
          getReceivedRequests(),
        ])
        if (!active) return

        const states = new Map()

        for (const request of sent) {
          if (request.status !== 'accepted') continue
          states.set(request.receiverId, {
            type: 'connected',
            requestId: request.id,
          })
        }

        for (const request of received) {
          if (request.status !== 'accepted') continue
          states.set(request.senderId, {
            type: 'connected',
            requestId: request.id,
          })
        }

        for (const request of received) {
          if (request.status !== 'pending') continue
          states.set(request.senderId, {
            type: 'accept',
            requestId: request.id,
          })
        }

        for (const request of sent) {
          if (request.status !== 'pending') continue
          states.set(request.receiverId, {
            type: 'requestSent',
            requestId: request.id,
          })
        }

        setConnectionStates(states)
      } catch (requestError) {
        if (active) {
          setConnectionStatesUnavailable(true)
          setActionError(getApiErrorMessage(requestError))
        }
      } finally {
        if (active) setConnectionStatesLoading(false)
      }
    }

    loadConnectionStates()
    return () => {
      active = false
    }
  }, [])

  const showSuccess = (message) => {
    setRequestSuccess(message)
    window.setTimeout(() => setRequestSuccess(''), 3000)
  }

  const acceptRequest = async (student) => {
    const state = connectionStates.get(student.id)
    if (
      !state ||
      state.type !== 'accept' ||
      connectionPendingIds.includes(student.id)
    ) {
      return
    }

    setConnectionPendingIds((current) => [...current, student.id])
    setActionError('')

    try {
      await acceptExchangeRequest(state.requestId)
      setConnectionStates((current) => {
        const next = new Map(current)
        next.set(student.id, {
          type: 'connected',
          requestId: state.requestId,
        })
        return next
      })
      showSuccess(`You are now connected with ${student.name}.`)
    } catch (requestError) {
      setActionError(getApiErrorMessage(requestError))
    } finally {
      setConnectionPendingIds((current) =>
        current.filter((id) => id !== student.id),
      )
    }
  }

  const updateQuery = (value) => {
    setQuery(value)
    setPage(1)
  }

  const updateFilter = (setter, value) => {
    setter(value)
    setPage(1)
  }

  const reset = () => {
    setQuery('')
    setTeachSkill('all')
    setLearnSkill('all')
    setCategory('all')
    setCollege('all')
    setAvailability('all')
    setLocation('all')
    setPage(1)
  }

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <section className="rounded-lg border border-outline-variant bg-surface p-5 shadow-sm">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-6">
          <label className="relative lg:col-span-2">
            <span className="sr-only">Search students</span>
            <Search size={18} className="absolute left-3 top-3 text-on-surface-variant" />
            <input type="search" value={query} onChange={(event) => updateQuery(event.target.value)} placeholder="Search student names..." className="h-11 w-full rounded border border-outline-variant pl-10 pr-3 text-sm" />
          </label>
          <label>
            <span className="sr-only">Filter by teaching skill</span>
            <input aria-label="Filter by teaching skill" list="teach-skill-suggestions" value={teachSkill === 'all' ? '' : teachSkill} onChange={(event) => updateFilter(setTeachSkill, event.target.value || 'all')} placeholder="Any teaching skill" className="h-11 w-full rounded border border-outline-variant px-3 text-sm" />
            <datalist id="teach-skill-suggestions">{SKILL_SUGGESTIONS.map((item) => <option key={item} value={item} />)}</datalist>
          </label>
          <label>
            <span className="sr-only">Filter by learning skill</span>
            <input aria-label="Filter by learning skill" list="learn-skill-suggestions" value={learnSkill === 'all' ? '' : learnSkill} onChange={(event) => updateFilter(setLearnSkill, event.target.value || 'all')} placeholder="Any learning skill" className="h-11 w-full rounded border border-outline-variant px-3 text-sm" />
            <datalist id="learn-skill-suggestions">{SKILL_SUGGESTIONS.map((item) => <option key={item} value={item} />)}</datalist>
          </label>
          <label>
            <span className="sr-only">Filter by category</span>
            <select aria-label="Filter by category" value={category} onChange={(event) => updateFilter(setCategory, event.target.value)} className="h-11 w-full rounded border border-outline-variant px-3 text-sm">
              <option value="all">Any category</option>
              {SKILL_CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label>
            <span className="sr-only">Filter by college</span>
            <input aria-label="Filter by college" list="college-suggestions" value={college === 'all' ? '' : college} onChange={(event) => updateFilter(setCollege, event.target.value || 'all')} placeholder="Any college" className="h-11 w-full rounded border border-outline-variant px-3 text-sm" />
            <datalist id="college-suggestions">{COLLEGE_SUGGESTIONS.map((item) => <option key={item} value={item} />)}</datalist>
          </label>
          <label>
            <span className="sr-only">Filter by availability</span>
            <input aria-label="Filter by availability" list="availability-suggestions" value={availability === 'all' ? '' : availability} onChange={(event) => updateFilter(setAvailability, event.target.value || 'all')} placeholder="Any availability" className="h-11 w-full rounded border border-outline-variant px-3 text-sm" />
            <datalist id="availability-suggestions">{AVAILABILITY_SUGGESTIONS.map((item) => <option key={item} value={item} />)}</datalist>
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <span className="self-center text-xs text-on-surface-variant">Location:</span>
            {[['all', 'All Locations'], ['California', 'California'], ['Remote', 'Remote Friendly']].map(([value, label]) => (
              <button key={value} aria-pressed={location === value} onClick={() => updateFilter(setLocation, value)} className={`rounded-full px-3 py-1 text-xs font-semibold ${location === value ? 'bg-primary text-white' : 'border border-outline-variant bg-surface text-on-surface-variant'}`}>{label}</button>
            ))}
            <input aria-label="Filter by location" list="location-suggestions" value={location === 'all' ? '' : location} onChange={(event) => updateFilter(setLocation, event.target.value || 'all')} placeholder="Any location" className="h-8 w-36 rounded border border-outline-variant px-2 text-xs" />
            <datalist id="location-suggestions"><option value="California" /><option value="Remote" /></datalist>
          </div>
          <span className="font-mono text-xs text-on-surface-variant">Showing {pagination.total} {pagination.total === 1 ? 'student' : 'students'}</span>
        </div>
      </section>

      {error && (
        <section role="alert" className="rounded-lg border border-error-container bg-error-container p-5 text-sm text-on-error-container">
          <p>{error}</p>
          <button onClick={() => setRetryKey((current) => current + 1)} className="mt-3 rounded bg-on-error-container px-4 py-2 text-sm font-semibold text-error-container">Retry</button>
        </section>
      )}

      {actionError && (
        <section
          role="alert"
          className="rounded-lg border border-error-container bg-error-container p-4 text-sm text-on-error-container"
        >
          {actionError}
        </section>
      )}

      {loading ? (
        <section className="grid min-h-[220px] place-items-center rounded-lg border border-outline-variant bg-surface text-sm text-on-surface-variant">Loading students...</section>
      ) : students.length ? (
        <section className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {students.map((student) => (
            <StudentCard
              key={student.id}
              student={student}
              favorite={isFavorite(student.id)}
              favoritePending={favoritePendingIds.includes(student.id)}
              connectionState={connectionStates.get(student.id)}
              connectionLoading={connectionPendingIds.includes(student.id)}
              connectionStatesLoading={connectionStatesLoading}
              connectionStatesUnavailable={connectionStatesUnavailable}
              onFavorite={async () => {
                try {
                  await toggleFavorite(student.id)
                } catch (requestError) {
                  setActionError(getApiErrorMessage(requestError))
                }
              }}
              onConnect={() => setRequestTarget(student)}
              onAccept={() => acceptRequest(student)}
            />
          ))}
        </section>
      ) : (
        <section className="flex flex-col items-center rounded-lg border border-outline-variant bg-surface p-12 text-center">
          <SlidersHorizontal size={28} className="text-primary" />
          <h2 className="mt-3 font-headline text-lg font-semibold">No matching students found</h2>
          <p className="mt-1 text-sm text-on-surface-variant">Try clearing one of your filters to discover more peers.</p>
          <button onClick={reset} className="mt-4 rounded bg-secondary px-5 py-2.5 text-sm font-semibold text-on-secondary">Reset Filters</button>
        </section>
      )}

      {!loading && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between rounded-lg border border-outline-variant bg-surface p-4">
          <button disabled={page <= 1} onClick={() => setPage((current) => current - 1)} className="rounded border border-outline-variant px-4 py-2 text-sm disabled:opacity-50">Previous</button>
          <span className="text-sm text-on-surface-variant">Page {pagination.page} of {pagination.totalPages}</span>
          <button disabled={page >= pagination.totalPages} onClick={() => setPage((current) => current + 1)} className="rounded border border-outline-variant px-4 py-2 text-sm disabled:opacity-50">Next</button>
        </div>
      )}

      {requestTarget && (
        <ExchangeRequestDialog
          target={requestTarget}
          onClose={() => setRequestTarget(null)}
          onSuccess={(request) => {
            setConnectionStates((current) => {
              const next = new Map(current)
              next.set(requestTarget.id, {
                type: 'requestSent',
                requestId: request.id,
              })
              return next
            })
            showSuccess(`Exchange request sent to ${requestTarget.name}.`)
          }}
        />
      )}
      {requestSuccess && <div role="status" className="fixed bottom-6 right-6 rounded bg-on-surface px-4 py-3 text-sm text-white shadow-lg">{requestSuccess}</div>}
    </div>
  )
}
