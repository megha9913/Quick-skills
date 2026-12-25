const attempts = new Map()

export function authRateLimit({
  windowMs = 15 * 60 * 1000,
  limit = 20,
} = {}) {
  return (request, response, next) => {
    const key = `${request.ip}:${request.path}`
    const now = Date.now()
    const current = attempts.get(key)
    if (!current || current.resetAt <= now) {
      attempts.set(key, { count: 1, resetAt: now + windowMs })
      next()
      return
    }

    if (current.count >= limit) {
      response.set('Retry-After', Math.ceil((current.resetAt - now) / 1000))
      response.status(429).json({
        success: false,
        message: 'Too many attempts. Please try again later.',
      })
      return
    }

    current.count += 1
    next()
  }
}
