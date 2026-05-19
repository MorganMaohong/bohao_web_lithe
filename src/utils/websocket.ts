import { useDiscreteApi } from '@/composables/useDiscreteApi'
import { useNotifyStore } from '@/stores'
import { getToken } from '@/utils/cache/cookies'

type WsPayload = Record<string, unknown>

function normalizeLevel(level?: string) {
  switch ((level || '').toLowerCase()) {
    case 'success':
      return 'success'
    case 'warn':
    case 'warning':
      return 'warning'
    case 'error':
    case 'danger':
      return 'error'
    default:
      return 'info'
  }
}

function normalizeUrlPath(pathname: string) {
  const normalized = pathname.replace(/\/+$/, '')
  return normalized || '/'
}

function appendUserUid(baseUrl: string, userUid: string) {
  return `${baseUrl.replace(/\/+$/, '')}/${encodeURIComponent(userUid)}`
}

function resolveWsUrl(userUid: string) {
  const configuredUrl = import.meta.env.VITE_WS_URL?.trim()
  if (configuredUrl) {
    const replacedUrl = configuredUrl.includes('{uid}')
      ? configuredUrl.replace('{uid}', encodeURIComponent(userUid))
      : configuredUrl
    return replacedUrl.includes('{uid}') ? replacedUrl : appendUserUid(replacedUrl, userUid)
  }

  const fallbackApiBase = `${window.location.origin}${(import.meta.env.VITE_BASE_API || '/api').trim()}`
  const apiBaseUrl = new URL(fallbackApiBase, window.location.origin)
  const protocol = apiBaseUrl.protocol === 'https:' ? 'wss:' : 'ws:'
  const pathname = normalizeUrlPath(apiBaseUrl.pathname)

  return `${protocol}//${apiBaseUrl.host}${pathname}/ws/message/${encodeURIComponent(userUid)}`
}

function asText(value: unknown, fallback = '') {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return typeof value === 'string' && value.trim() ? value.trim() : fallback
}

function asTime(value: unknown) {
  if (typeof value === 'number' && Number.isFinite(value)) return new Date(value).toISOString()
  return asText(value)
}

function buildNotifyMessage(payload: WsPayload) {
  const extra =
    payload.extra && typeof payload.extra === 'object'
      ? (payload.extra as Record<string, unknown>)
      : {}
  const content =
    asText(payload.content) || asText(payload.message) || asText(payload.msg) || JSON.stringify(payload)
  const title = asText(payload.title) || asText(payload.subject) || '系统通知'
  const timestamp =
    asTime(payload.timestamp) || asTime(payload.createTime) || asTime(payload.time) || new Date().toISOString()
  const routePath = asText(extra.routePath) || (extra.taskUid || extra.taskSource ? '/other/task' : '/other/notify')

  return {
    id: asText(payload.uid) || asText(payload.id) || `${Date.now()}-${Math.random().toString(16).slice(2, 10)}`,
    uid: asText(payload.uid) || asText(payload.id),
    title,
    content,
    level: normalizeLevel(asText(payload.level) || asText(payload.type)),
    timestamp,
    read: false,
    routePath,
    extra,
    raw: payload,
  } as const
}

function parseMessage(data: string) {
  try {
    const payload = JSON.parse(data)
    if (payload && typeof payload === 'object') {
      const normalized =
        payload.data && typeof payload.data === 'object'
          ? (payload.data as WsPayload)
          : (payload as WsPayload)
      return buildNotifyMessage(normalized)
    }
  } catch {
    return {
      id: `${Date.now()}-${Math.random().toString(16).slice(2, 10)}`,
      title: '系统通知',
      content: data,
      level: 'info',
      timestamp: new Date().toISOString(),
      read: false,
      routePath: '/other/notify',
      raw: data,
    } as const
  }

  return {
    id: `${Date.now()}-${Math.random().toString(16).slice(2, 10)}`,
    title: '系统通知',
    content: data,
    level: 'info',
    timestamp: new Date().toISOString(),
    read: false,
    routePath: '/other/notify',
    raw: data,
  } as const
}

export const websocketUtil = {
  socket: null as WebSocket | null,
  currentUserUid: '',

  connect(userUid?: string) {
    const notifyStore = useNotifyStore()
    const { message, notification } = useDiscreteApi()
    const token = getToken()?.trim()
    const targetUserUid = userUid?.trim()

    if (!token || token === 'undefined' || token === 'null' || !targetUserUid) {
      notifyStore.setConnectionStatus('disconnected')
      return
    }

    if (this.socket && this.currentUserUid !== targetUserUid) {
      this.disconnect(false)
    }

    if (this.socket && (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING)) {
      return
    }

    notifyStore.setConnectionStatus('connecting')

    try {
      this.currentUserUid = targetUserUid
      this.socket = new WebSocket(resolveWsUrl(targetUserUid))
    } catch (error) {
      notifyStore.setConnectionStatus('disconnected')
      this.currentUserUid = ''
      console.error('websocket connection create failed:', error)
      message.error('通知连接创建失败')
      return
    }

    this.socket.onopen = () => {
      notifyStore.setConnectionStatus('connected')
      message.success('通知连接已建立')
    }

    this.socket.onmessage = (event) => {
      const notifyMessage = parseMessage(String(event.data || ''))
      notifyStore.prepend(notifyMessage)
      const render = notification[notifyMessage.level] || notification.info
      render({
        title: notifyMessage.title,
        content: notifyMessage.content,
        duration: 5000,
        meta: notifyMessage.routePath ? '点击查看详情' : new Date(notifyMessage.timestamp).toLocaleString(),
      })
    }

    this.socket.onerror = (error) => {
      console.error('websocket connection error:', error)
      notifyStore.setConnectionStatus('disconnected')
      this.currentUserUid = ''
      message.error('通知连接异常')
    }

    this.socket.onclose = () => {
      notifyStore.setConnectionStatus('disconnected')
      this.socket = null
      this.currentUserUid = ''
    }
  },

  disconnect(showMessage = true) {
    const notifyStore = useNotifyStore()
    const { message } = useDiscreteApi()

    if (this.socket) {
      this.socket.close()
      this.socket = null
    }

    this.currentUserUid = ''
    notifyStore.setConnectionStatus('disconnected')

    if (showMessage) {
      message.info('通知连接已关闭')
    }
  },
}
