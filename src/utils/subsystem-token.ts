import { exchangeLegacyToken } from '@/api/legacy-auth'
import { getToken } from '@/utils/cache/cookies'

const CACHE_PREFIX = 'subsystem-token:'

export type SupportedSubsystem = 'erp' | 'scada' | 'goview'

const exchangePromiseMap = new Map<SupportedSubsystem, Promise<string>>()

function getCacheKey(system: SupportedSubsystem) {
  return `${CACHE_PREFIX}${system}`
}

function readCachedToken(system: SupportedSubsystem) {
  const sourceToken = getToken() || ''
  const raw = sessionStorage.getItem(getCacheKey(system))
  if (!raw || !sourceToken) return ''

  try {
    const parsed = JSON.parse(raw) as { sourceToken?: string; token?: string }
    if (parsed.sourceToken === sourceToken && parsed.token) {
      return parsed.token
    }
  } catch {
    sessionStorage.removeItem(getCacheKey(system))
  }
  return ''
}

function cacheToken(system: SupportedSubsystem, token: string) {
  const sourceToken = getToken() || ''
  if (!sourceToken || !token) return
  sessionStorage.setItem(getCacheKey(system), JSON.stringify({ sourceToken, token }))
}

export async function getSubsystemToken(system: SupportedSubsystem) {
  const cachedToken = readCachedToken(system)
  if (cachedToken) return cachedToken

  const pendingPromise = exchangePromiseMap.get(system)
  if (pendingPromise) {
    return pendingPromise
  }

  const promise = exchangeLegacyToken(system)
    .then((token) => {
      cacheToken(system, token)
      return token
    })
    .finally(() => {
      exchangePromiseMap.delete(system)
    })

  exchangePromiseMap.set(system, promise)
  return promise
}

export async function buildSubsystemUrl(
  baseUrl: string,
  system: SupportedSubsystem,
  extraQuery: Record<string, string | number | undefined> = {},
) {
  const token = await getSubsystemToken(system)
  const query = new URLSearchParams()

  Object.entries(extraQuery).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      query.set(key, String(value))
    }
  })

  query.set('accessToken', token)
  return `${baseUrl}?${query.toString()}`
}
