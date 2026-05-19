import Cookies from 'js-cookie'

import CacheKey from '@/constants/cache-key'

const REMEMBER_ME_DAYS = 30
const LEGACY_TOKEN_KEYS = ['x-token']
const FALLBACK_TOKEN_KEYS = ['iotweb-x-token']

export function getToken() {
  return Cookies.get(CacheKey.TOKEN) || FALLBACK_TOKEN_KEYS.map((key) => Cookies.get(key)).find(Boolean)
}

export function setToken(token: string, rememberMe = false) {
  const options = rememberMe ? { expires: REMEMBER_ME_DAYS } : undefined
  Cookies.set(CacheKey.TOKEN, token, options)
  LEGACY_TOKEN_KEYS.forEach((key) => {
    if (key !== CacheKey.TOKEN) {
      Cookies.remove(key)
    }
  })
  FALLBACK_TOKEN_KEYS.forEach((key) => {
    if (key !== CacheKey.TOKEN) {
      Cookies.remove(key)
    }
  })
}

export function removeToken() {
  Cookies.remove(CacheKey.TOKEN)
  LEGACY_TOKEN_KEYS.forEach((key) => {
    if (key !== CacheKey.TOKEN) {
      Cookies.remove(key)
    }
  })
  FALLBACK_TOKEN_KEYS.forEach((key) => {
    if (key !== CacheKey.TOKEN) {
      Cookies.remove(key)
    }
  })
}
