import { useEffect, useState } from 'react'
import { Star } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { getApiErrorMessage } from '../services/apiClient'
import {
  getExchangeReviews,
  submitExchangeReview,
} from '../services/reviewService'
import { getExchanges } from '../services/exchangeService'
import { useAuth } from '../useAuth'
import ReviewSummary from '../components/ReviewSummary'

export default function Reviews() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const [exchanges, setExchanges] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryKey, setRetryKey] = useState(0)
  const selectedExchangeId = searchParams.get('exchangeId')
  const selectedExchange = exchanges.find(
    (exchange) => exchange.id === selectedExchangeId,
  )

  useEffect(() => {
    let active = true

    getExchanges('completed')
      .then((completedExchanges) => {
        if (active) setExchanges(completedExchanges)
      })
      .catch((requestError) => {
        if (active) setError(getApiErrorMessage(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [retryKey])

  const selectExchange = (exchangeId) => {
    const nextParams = new URLSearchParams(searchParams)
    nextParams.set('exchangeId', exchangeId)
    setSearchParams(nextParams)
  }

  const clearSelectedExchange = () => {
    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete('exchangeId')
    setSearchParams(nextParams)
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <ReviewSummary userId={user.id} title="Peer Feedback Summary" />

      <section className="rounded-lg border border-outline-variant bg-surface p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-headline text-xl font-semibold">
              Completed Exchanges
            </h2>
            <p className="mt-1 text-sm text-on-surface-variant">
              Select an exchange to read feedback or review your partner.
            </p>
          </div>
          {!loading && !error && (
            <span className="font-mono text-xs text-on-surface-variant">
              {exchanges.length} completed
            </span>
          )}
        </div>

        {loading ? (
          <p className="mt-4 rounded bg-surface-subtle p-5 text-sm text-on-surface-variant">
            Loading completed exchanges...
          </p>
        ) : error ? (
          <div role="alert" className="mt-4 rounded bg-error-container p-4 text-sm text-on-error-container">
            <p>{error}</p>
            <button
              type="button"
              onClick={() => {
                setLoading(true)
                setError('')
                setRetryKey((current) => current + 1)
              }}
              className="mt-2 font-semibold"
            >
              Retry
            </button>
          </div>
        ) : exchanges.length ? (
          <div className="mt-4 grid gap-3">
            {exchanges.map((exchange) => {
              const partner = exchange.participants.find(
                (participant) => participant.id !== user.id,
              )
              const isSelected = exchange.id === selectedExchangeId
              return (
                <article
                  key={exchange.id}
                  className="flex flex-col justify-between gap-4 rounded border border-outline-variant p-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <h3 className="truncate font-semibold">
                      {partner?.name || 'Exchange partner'}
                    </h3>
                    <p className="mt-1 text-sm text-on-surface-variant">
                      {exchange.request.offeredSkills
                        .map((skill) => skill.name)
                        .join(', ')}
                      {' ↔ '}
                      {exchange.request.requestedSkills
                        .map((skill) => skill.name)
                        .join(', ')}
                    </p>
                    <p className="mt-1 text-xs text-on-surface-variant">
                      Completed{' '}
                      {formatDate(exchange.completedAt || exchange.updatedAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => selectExchange(exchange.id)}
                    aria-pressed={isSelected}
                    className={`shrink-0 rounded px-4 py-2 text-sm font-semibold ${isSelected ? 'bg-secondary text-on-secondary' : 'bg-primary text-white'}`}
                  >
                    {isSelected ? 'Viewing reviews' : 'Review exchange'}
                  </button>
                </article>
              )
            })}
          </div>
        ) : (
          <p className="mt-4 rounded bg-surface-subtle p-5 text-sm text-on-surface-variant">
            No completed exchanges are available to review yet.
          </p>
        )}
      </section>

      {selectedExchange && (
        <ExchangeReviewPanel
          key={selectedExchange.id}
          exchange={selectedExchange}
          userId={user.id}
          onClose={clearSelectedExchange}
        />
      )}

      {!loading && selectedExchangeId && !selectedExchange && (
        <p role="alert" className="rounded bg-error-container p-4 text-sm text-on-error-container">
          This exchange is not available for reviews. Only your completed
          exchanges can be reviewed.
        </p>
      )}
    </div>
  )
}

function ExchangeReviewPanel({ exchange, userId, onClose }) {
  const [reviews, setReviews] = useState([])
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshError, setRefreshError] = useState('')
  const [retryKey, setRetryKey] = useState(0)
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [status, setStatus] = useState('')
  const [formError, setFormError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadReviews() {
      setLoading(true)
      setError('')

      try {
        const result = await getExchangeReviews(
          exchange.id,
          controller.signal,
        )
        if (!controller.signal.aborted) {
          setReviews(result.reviews)
          setSummary(result.summary)
        }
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
  }, [exchange.id, retryKey])

  const partner = exchange.participants.find(
    (participant) => participant.id !== userId,
  )
  const ownReview = reviews.find((review) => review.reviewer.id === userId)

  const submit = async (event) => {
    event.preventDefault()
    if (submitting || ownReview) return

    const cleanComment = comment.trim()
    if (!rating || !cleanComment) {
      setFormError('Choose a rating and enter a review before submitting.')
      return
    }
    if (cleanComment.length > 1000) {
      setFormError('Your review must be 1000 characters or fewer.')
      return
    }

    setSubmitting(true)
    setFormError('')
    setError('')
    setRefreshError('')
    setStatus('')

    try {
      const result = await submitExchangeReview(exchange.id, {
        rating,
        comment: cleanComment,
      })
      const updatedReviews = [
        result.review,
        ...reviews.filter((review) => review.id !== result.review.id),
      ]
      setReviews(updatedReviews)
      setSummary(createSummary(updatedReviews))
      setStatus(result.message || 'Review submitted successfully.')
      setComment('')
      setRating(0)

      try {
        const latest = await getExchangeReviews(exchange.id)
        setReviews(latest.reviews)
        setSummary(latest.summary)
      } catch (refreshRequestError) {
        setRefreshError(
          `Your review was submitted, but refreshing the exchange reviews failed: ${getApiErrorMessage(refreshRequestError)}`,
        )
      }
    } catch (requestError) {
      setFormError(getApiErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="rounded-lg border border-outline-variant bg-surface p-6 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-headline text-xl font-semibold">
            Feedback for {partner?.name || 'your exchange partner'}
          </h2>
          {summary && (
            <p className="mt-1 text-sm text-on-surface-variant">
              {summary.averageRating.toFixed(1)} / 5 · {summary.totalReviews}{' '}
              exchange review{summary.totalReviews === 1 ? '' : 's'}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded border border-outline-variant px-3 py-1.5 text-sm"
        >
          Close
        </button>
      </div>

      {loading ? (
        <p className="mt-4 rounded bg-surface-subtle p-5 text-sm text-on-surface-variant">
          Loading exchange reviews...
        </p>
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
      ) : (
        <>
          {reviews.length ? (
            <div className="mt-4 grid gap-3">
              {reviews.map((review) => (
                <ExchangeReview key={review.id} review={review} />
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded bg-surface-subtle p-4 text-sm text-on-surface-variant">
              No reviews have been submitted for this exchange yet.
            </p>
          )}

          {status && (
            <p role="status" className="mt-4 rounded bg-success-container p-4 text-sm text-on-success-container">
              {status}
            </p>
          )}
          {refreshError && (
            <p role="alert" className="mt-3 text-sm text-error">
              {refreshError}
              <button
                type="button"
                onClick={() => setRetryKey((current) => current + 1)}
                className="ml-2 font-semibold underline"
              >
                Retry
              </button>
            </p>
          )}

          {ownReview ? (
            <p role="status" className="mt-5 rounded bg-success-container p-4 text-sm text-on-success-container">
              You have already reviewed {ownReview.reviewedUser.name} for this
              exchange.
            </p>
          ) : partner ? (
            <form
              onSubmit={submit}
              className="mt-5 rounded border border-outline-variant p-4 sm:p-5"
            >
              <h3 className="font-semibold">
                Review your exchange with {partner.name}
              </h3>

              <fieldset className="mt-4">
                <legend className="text-sm font-medium">
                  Rating <span className="text-error">*</span>
                </legend>
                <div className="mt-2 flex gap-1">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <label
                      key={value}
                      className="cursor-pointer rounded p-1 text-primary focus-within:ring-2 focus-within:ring-primary"
                    >
                      <input
                        type="radio"
                        name={`rating-${exchange.id}`}
                        value={value}
                        checked={rating === value}
                        required={value === 1}
                        onChange={() => setRating(value)}
                        aria-label={`${value} star${value === 1 ? '' : 's'}`}
                        className="peer sr-only"
                      />
                      <Star
                        size={25}
                        fill={rating >= value ? 'currentColor' : 'none'}
                        aria-hidden="true"
                      />
                    </label>
                  ))}
                </div>
                <p className="mt-1 text-xs text-on-surface-variant">
                  {rating ? `${rating} out of 5 selected` : 'Select 1 to 5 stars'}
                </p>
              </fieldset>

              <label className="mt-4 block text-sm font-medium">
                Your review <span className="text-error">*</span>
                <textarea
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  required
                  maxLength={1000}
                  rows={4}
                  placeholder="Share what you learned and how the exchange went..."
                  className="mt-1 w-full rounded border border-outline-variant px-3.5 py-2.5"
                />
                <span className="mt-1 block text-right text-xs text-on-surface-variant">
                  {comment.length}/1000
                </span>
              </label>

              {formError && (
                <p role="alert" className="mt-3 text-sm text-error">
                  {formError}
                </p>
              )}

              <div className="mt-4 flex justify-end">
                <button
                  type="submit"
                  disabled={submitting || Boolean(ownReview)}
                  className="rounded bg-primary px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {submitting ? 'Submitting...' : 'Submit review'}
                </button>
              </div>
            </form>
          ) : (
            <p role="alert" className="mt-5 text-sm text-error">
              This exchange does not have another participant to review.
            </p>
          )}
        </>
      )}
    </section>
  )
}

function ExchangeReview({ review }) {
  return (
    <article className="rounded border border-outline-variant p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">
          {review.reviewer.name} reviewed {review.reviewedUser.name}
        </p>
        <span className="rounded-full bg-secondary px-2.5 py-1 font-mono text-xs text-on-secondary">
          {review.rating} / 5
        </span>
      </div>
      <p className="mt-2 whitespace-pre-wrap text-sm text-on-surface-variant">
        {review.comment}
      </p>
      <p className="mt-2 text-xs text-on-surface-variant">
        {formatDate(review.createdAt)}
      </p>
    </article>
  )
}

function createSummary(reviews) {
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
  const total = reviews.reduce((sum, review) => {
    distribution[review.rating] += 1
    return sum + review.rating
  }, 0)
  return {
    totalReviews: reviews.length,
    averageRating: reviews.length
      ? Number((total / reviews.length).toFixed(2))
      : 0,
    distribution,
  }
}

function formatDate(value) {
  if (!value) return 'Date unavailable'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date unavailable'
  return date.toLocaleDateString([], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}
