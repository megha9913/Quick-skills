import { Star } from 'lucide-react'

export default function StudentRating({ summary }) {
  const averageRating = Number(summary?.averageRating) || 0
  const totalReviews = Number(summary?.totalReviews) || 0

  if (totalReviews === 0) {
    return (
      <p className="text-sm text-on-surface-variant">No reviews yet</p>
    )
  }

  const roundedRating = Math.round(averageRating)

  return (
    <div
      className="flex flex-wrap items-center gap-2"
      aria-label={`${averageRating.toFixed(1)} out of 5 from ${totalReviews} ${totalReviews === 1 ? 'review' : 'reviews'}`}
    >
      <span className="flex items-center gap-0.5 text-warning dark:text-star" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            size={15}
            fill={star <= roundedRating ? 'currentColor' : 'none'}
            strokeWidth={2}
          />
        ))}
      </span>
      <span className="text-sm font-semibold text-on-surface">
        {averageRating.toFixed(1)}/5
      </span>
      <span className="text-xs text-on-surface-variant">
        ({totalReviews} {totalReviews === 1 ? 'review' : 'reviews'})
      </span>
    </div>
  )
}
