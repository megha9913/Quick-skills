import { randomUUID } from 'node:crypto'
import jwt from 'jsonwebtoken'
import { getJwtConfig } from '../config/auth.js'

export function createAuthToken(userId, passwordChangedAt) {
  const { secret, expiresIn } = getJwtConfig()

  return jwt.sign(
    {
      sub: userId.toString(),
      jti: randomUUID(),
      ...(passwordChangedAt
        ? { passwordChangedAt: passwordChangedAt.getTime() }
        : {}),
    },
    secret,
    { expiresIn },
  )
}

export function safeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    profileImage: user.profileImage,
    location: user.location,
    college: user.college,
    about: user.about,
    languages: user.languages,
    availability: user.availability,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  }
}
