import { createHash } from 'node:crypto'
import RevokedToken from '../models/RevokedToken.js'

export function hashAuthToken(token) {
  return createHash('sha256').update(token).digest('hex')
}

export function authTokenRoom(tokenHash) {
  return `auth-token:${tokenHash}`
}

export async function isAuthTokenRevoked(tokenHash) {
  const revokedToken = await RevokedToken.exists({
    tokenHash,
    expiresAt: { $gt: new Date() },
  })

  return Boolean(revokedToken)
}

export async function revokeAuthToken(tokenHash, expiresAt) {
  if (!(expiresAt instanceof Date) || Number.isNaN(expiresAt.getTime())) {
    throw new TypeError('A valid token expiration time is required')
  }

  await RevokedToken.updateOne(
    { tokenHash },
    { $setOnInsert: { tokenHash, expiresAt } },
    { upsert: true },
  )
}
