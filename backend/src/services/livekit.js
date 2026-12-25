import { AccessToken } from 'livekit-server-sdk'

function createConfigurationError(message) {
  const error = new Error(message)
  error.statusCode = 503
  return error
}

function readPositiveInteger(name, fallback) {
  const rawValue = process.env[name]
  if (rawValue === undefined || rawValue.trim() === '') {
    return fallback
  }

  const value = Number(rawValue)
  if (!Number.isInteger(value) || value <= 0) {
    throw createConfigurationError(`${name} must be a positive integer`)
  }

  return value
}

export function getLiveKitConfig() {
  const apiKey = process.env.LIVEKIT_API_KEY?.trim()
  const apiSecret = process.env.LIVEKIT_API_SECRET?.trim()
  const url = process.env.LIVEKIT_URL?.trim()

  if (!apiKey || !apiSecret || !url) {
    throw createConfigurationError(
      'LiveKit calling is not configured on the server',
    )
  }

  if (!/^wss?:\/\//i.test(url)) {
    throw createConfigurationError('LIVEKIT_URL must use ws:// or wss://')
  }

  return {
    apiKey,
    apiSecret,
    url,
    tokenTtlSeconds: readPositiveInteger(
      'LIVEKIT_TOKEN_TTL_SECONDS',
      300,
    ),
  }
}

export async function createLiveKitRoomToken({
  roomName,
  identity,
  ttlSeconds,
}) {
  const config = getLiveKitConfig()
  const tokenTtlSeconds = ttlSeconds ?? config.tokenTtlSeconds
  const accessToken = new AccessToken(config.apiKey, config.apiSecret, {
    identity,
    ttl: tokenTtlSeconds,
  })

  accessToken.addGrant({
    room: roomName,
    roomJoin: true,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
  })

  return {
    token: await accessToken.toJwt(),
    livekitUrl: config.url,
    roomName,
    participantIdentity: identity,
    expiresAt: new Date(Date.now() + tokenTtlSeconds * 1000),
  }
}
