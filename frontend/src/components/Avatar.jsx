import { useState } from 'react'

export default function Avatar({
  name,
  profileImage,
  className = '',
}) {
  const [failedImageSrc, setFailedImageSrc] = useState('')
  const imageSrc =
    typeof profileImage === 'string' ? profileImage.trim() : ''
  const showImage = imageSrc && failedImageSrc !== imageSrc
  const initial = name?.trim()?.charAt(0)?.toUpperCase() || '?'

  if (showImage) {
    return (
      <span className={`inline-grid shrink-0 overflow-hidden rounded-full ${className}`}>
        <img
          src={imageSrc}
          alt={name || 'Student'}
          className="h-full w-full object-cover"
          onError={() => setFailedImageSrc(imageSrc)}
        />
      </span>
    )
  }

  return (
    <span
      role="img"
      aria-label={`${name || 'Student'} avatar`}
      className={`inline-grid shrink-0 place-items-center rounded-full bg-secondary font-bold text-on-secondary ${className}`}
    >
      {initial}
    </span>
  )
}
