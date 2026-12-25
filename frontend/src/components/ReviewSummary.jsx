import { useEffect, useState } from 'react'
import { getApiErrorMessage } from '../services/apiClient'
import { getStudentReviews } from '../services/reviewService'
import Avatar from './Avatar'

export default function ReviewSummary({ userId, title = 'Peer Reviews' }) {
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function loadReviews() {
      setLoading(true)
      setError('')

      try {
        const reviews = await getStudentReviews(userId, controller.signal)
        if (!controller.signal.aborted) setResult(reviews)
      } catch (requestError) {
        if (
          requestError.code !== 'ERR_CANCELED' &&
          !controller.signal.aborted
        ) {
          setError(getApiErrorMessage(requestError))
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    loadReviews()
    return () => controller.abort()
  }, [retryKey, userId])

  return (
    <section className="rounded-lg border border-outline-variant bg-surface p-6 shadow-sm">
      <h2 className="font-headline text-lg font-semibold">{title}</h2>
      {loading ? (
        <p className="mt-4 text-sm text-on-surface-variant">Loading reviews...</p>
      ) : error ? (
        <div role="alert" className="mt-4 rounded bg-error-container p-4 text-sm text-on-error-container">
          <p>{error}</p>
          <button
            type="button"
            onClick={() => setRetryKey((current) => current + 1)}
            className="mt-2 font-semibold"
          >
            Retry
          </button>
        </div>
      ) : result?.summary.totalReviews ? (
        <>
          <div className="mt-4 grid gap-5 sm:grid-cols-[auto_1fr]">
            <div className="rounded-lg bg-secondary px-5 py-4 text-center text-on-secondary">
              <p className="font-headline text-2xl font-bold">
                {result.summary.averageRating.toFixed(1)}
              </p>
              <p className="text-xs">out of 5</p>
              <p className="mt-1 text-xs">
                {result.summary.totalReviews} review
                {result.summary.totalReviews === 1 ? '' : 's'}
              </p>
            </div>
            <div className="space-y-2" aria-label="Rating distribution">
              {[5, 4, 3, 2, 1].map((rating) => {
                const count = result.summary.distribution[rating] || 0
                const width = result.summary.totalReviews
                  ? `${(count / result.summary.totalReviews) * 100}%`
                  : '0%'
                return (
                  <div key={rating} className="flex items-center gap-2 text-xs">
                    <span className="w-8 shrink-0">{rating} star</span>
                    <span className="h-2 flex-1 overflow-hidden rounded bg-surface-container">
                      <span
                        className="block h-full rounded bg-primary"
                        style={{ width }}
                      />
                    </span>
                    <span className="w-5 text-right">{count}</span>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="mt-5 space-y-3">
            {result.reviews.map((review) => (
              <article
                key={review.id}
                className="rounded border border-outline-variant p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <ReviewerAvatar reviewer={review.reviewer} />
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold">
                        {review.reviewer.name}
                      </h3>
                      <p className="text-xs text-on-surface-variant">
                        {formatDate(review.createdAt)}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-secondary px-2.5 py-1 font-mono text-xs text-on-secondary">
                    {review.rating} / 5
                  </span>
                </div>
                <p className="mt-3 whitespace-pre-wrap text-sm text-on-surface-variant">
                  {review.comment}
                </p>
              </article>
            ))}
          </div>
        </>
      ) : (
        <p className="mt-4 rounded bg-surface-subtle p-4 text-sm text-on-surface-variant">
          No reviews yet.
        </p>
      )}
    </section>
  )
}

function ReviewerAvatar({ reviewer }) {
  return (
    <Avatar
      name={reviewer.name}
      profileImage={reviewer.profileImage}
      className="h-10 w-10 text-sm"
    />
  )
}

function formatDate(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString([], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}
