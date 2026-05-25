import { getToken } from '@/utils/cache/cookies'
import { getSubsystemToken, type SupportedSubsystem } from '@/utils/subsystem-token'

const TOKEN_QUERY_KEY = 'accessToken'

function isSafeSystemHost(url: URL) {
  const currentHost = window.location.hostname
  return (
    url.origin === window.location.origin ||
    url.hostname === currentHost ||
    url.hostname.endsWith('.bohao.wang')
  )
}

function inferSubsystem(url: URL): SupportedSubsystem | null {
  const target = `${url.hostname}${url.pathname}${url.hash}`.toLowerCase()
  if (target.includes('erplite') || target.includes('/erp')) return 'erp'
  if (target.includes('scada') || target.includes('display') || target.includes('monitor')) return 'scada'
  if (target.includes('goview') || target.includes('analysis') || target.includes('report')) return 'goview'
  return null
}

export async function appendAccessTokenToUrl(rawUrl?: string) {
  if (!rawUrl) return ''

  try {
    const isAbsolute = rawUrl.startsWith('http://') || rawUrl.startsWith('https://')
    const url = isAbsolute ? new URL(rawUrl) : new URL(rawUrl, window.location.origin)

    if (!isSafeSystemHost(url)) {
      return rawUrl
    }

    const subsystem = inferSubsystem(url)
    const token = subsystem ? await getSubsystemToken(subsystem) : getToken()
    if (!token) return rawUrl

    if (!url.searchParams.get(TOKEN_QUERY_KEY)) {
      url.searchParams.set(TOKEN_QUERY_KEY, token)
    }

    return isAbsolute ? url.toString() : `${url.pathname}${url.search}${url.hash}`
  } catch {
    return rawUrl
  }
}

export async function openSystemUrl(rawUrl?: string, target = '_blank') {
  const nextUrl = await appendAccessTokenToUrl(rawUrl)
  if (!nextUrl) return
  window.open(nextUrl, target, 'noopener,noreferrer')
}
