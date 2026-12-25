export function getJwtConfig() {
  const secret = process.env.JWT_SECRET
  const expiresIn = process.env.JWT_EXPIRES_IN
  const insecurePlaceholders = [
    'YOUR_NEW_RANDOM_SECRET',
    '<generate-a-long-random-secret>',
  ]

  if (!secret) {
    throw new Error('JWT_SECRET is required')
  }
  if (
    process.env.NODE_ENV === 'production' &&
    (insecurePlaceholders.includes(secret) || secret.length < 32)
  ) {
    throw new Error('A strong JWT_SECRET is required in production')
  }

  if (!expiresIn) {
    throw new Error('JWT_EXPIRES_IN is required')
  }

  return { secret, expiresIn }
}
