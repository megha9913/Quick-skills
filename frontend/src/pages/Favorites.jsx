import { useState } from 'react'
import { Bookmark, BookmarkCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getApiErrorMessage } from '../services/apiClient'
import { useAppState } from '../useAppState'
import Avatar from '../components/Avatar'

export default function Favorites() {
  const {
    favorites,
    favoritesLoading,
    favoritesError,
    favoritePendingIds,
    refreshFavorites,
    toggleFavorite,
  } = useAppState()
  const [actionError, setActionError] = useState('')

  const remove = async (studentId) => {
    setActionError('')
    try {
      await toggleFavorite(studentId)
    } catch (error) {
      setActionError(getApiErrorMessage(error))
    }
  }

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-on-surface-variant">
          Saved student profiles you want to connect with later.
        </p>
        <span className="font-mono text-xs text-on-surface-variant">
          {favorites.length} saved
        </span>
      </div>

      {actionError && (
        <p role="alert" className="rounded bg-error-container px-4 py-3 text-sm text-on-error-container">
          {actionError}
        </p>
      )}

      {favoritesLoading ? (
        <p className="rounded border border-outline-variant bg-surface p-6 text-sm text-on-surface-variant">
          Loading favorites...
        </p>
      ) : favoritesError ? (
        <div role="alert" className="rounded border border-error/30 bg-error-container p-4 text-sm text-on-error-container">
          <p>{favoritesError}</p>
          <button type="button" onClick={refreshFavorites} className="mt-2 font-semibold">
            Retry
          </button>
        </div>
      ) : favorites.length ? (
        <section className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {favorites.map((favorite) => {
            const student = favorite.student
            return (
              <article key={favorite.id} className="flex h-full flex-col justify-between gap-5 rounded-lg border border-outline-variant bg-surface p-6 shadow-sm">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar name={student.name} profileImage={student.profileImage} className="h-12 w-12 text-lg" />
                      <div className="min-w-0">
                        <h2 className="truncate font-title font-semibold">{student.name}</h2>
                        <p className="truncate text-sm text-on-surface-variant">
                          {student.location || student.college || 'Profile available'}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => remove(student.id)}
                      disabled={favoritePendingIds.includes(student.id)}
                      aria-label={`Remove ${student.name} from favorites`}
                      className="rounded bg-secondary p-2 text-on-secondary disabled:opacity-60"
                    >
                      <BookmarkCheck size={18} />
                    </button>
                  </div>
                  {student.college && (
                    <p className="mt-4 text-sm text-on-surface-variant">{student.college}</p>
                  )}
                </div>
                <footer className="flex gap-2 border-t border-outline-variant pt-3">
                  <Link to="/messages" className="flex-1 rounded bg-primary px-4 py-2 text-center text-sm font-semibold text-white">Message</Link>
                  <Link to={`/students/${student.id}`} className="rounded bg-secondary px-4 py-2 text-sm font-semibold text-on-secondary">Profile</Link>
                </footer>
              </article>
            )
          })}
        </section>
      ) : (
        <section className="flex flex-col items-center rounded-lg border border-outline-variant bg-surface p-12 text-center">
          <Bookmark size={28} className="text-primary" />
          <h2 className="mt-3 font-headline text-lg font-semibold">No saved students yet</h2>
          <p className="mt-1 text-sm text-on-surface-variant">
            Bookmark students from Explore Students to keep track of future skill partners.
          </p>
          <Link to="/explore" className="mt-4 rounded bg-primary px-5 py-2.5 text-sm font-semibold text-white">
            Explore Students
          </Link>
        </section>
      )}
    </div>
  )
}
