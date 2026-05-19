import { acceptHMRUpdate, defineStore, storeToRefs } from 'pinia'
import { computed, ref } from 'vue'

import {
  fetchMyMessages,
  markAllMessagesRead,
  markMessageRead,
  type SysMessageVo,
} from '@/api'

import { pinia } from '.'

export type NotifyLevel = 'info' | 'success' | 'warning' | 'error'

export interface NotifyMessage {
  id: string
  uid?: string
  title: string
  content: string
  level: NotifyLevel
  timestamp: string
  read: boolean
  routePath?: string
  extra?: Record<string, unknown>
  raw?: unknown
}

type ConnectionStatus = 'disconnected' | 'connecting' | 'connected'

function parseExtra(extra?: string) {
  if (!extra) return {}
  try {
    const parsed = JSON.parse(extra)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function normalizeLevel(type?: string): NotifyLevel {
  switch ((type || '').toLowerCase()) {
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

function resolveRoutePath(extra: Record<string, unknown>) {
  if (typeof extra.routePath === 'string' && extra.routePath) return extra.routePath
  if (extra.taskUid || extra.taskSource) return '/other/task'
  return '/other/notify'
}

function fromSysMessage(item: SysMessageVo): NotifyMessage {
  const extra = parseExtra(item.extra)

  return {
    id: item.uid || `${item.createTime || ''}-${item.title || ''}`,
    uid: item.uid || undefined,
    title: item.title || '系统通知',
    content: item.content || '',
    level: normalizeLevel(item.type),
    timestamp: item.createTime || '',
    read: item.status === 'read',
    routePath: resolveRoutePath(extra),
    extra,
    raw: item,
  }
}

export const useNotifyStore = defineStore('notify', () => {
  const items = ref<NotifyMessage[]>([])
  const connectionStatus = ref<ConnectionStatus>('disconnected')
  const lastConnectedAt = ref('')

  const unreadCount = computed(() => items.value.filter((item) => !item.read).length)

  function prepend(message: NotifyMessage) {
    items.value = [message, ...items.value.filter((item) => item.id !== message.id)].slice(0, 100)
  }

  function replaceAll(list: NotifyMessage[]) {
    items.value = list
  }

  function markRead(id: string) {
    items.value = items.value.map((item) => (item.id === id ? { ...item, read: true } : item))
  }

  function markAllRead() {
    items.value = items.value.map((item) => ({ ...item, read: true }))
  }

  function clear() {
    items.value = []
  }

  function setConnectionStatus(status: ConnectionStatus) {
    connectionStatus.value = status
    if (status === 'connected') {
      lastConnectedAt.value = new Date().toISOString()
    }
  }

  async function refresh() {
    const list = await fetchMyMessages()
    replaceAll((list || []).map(fromSysMessage))
  }

  async function markReadRemote(id: string) {
    markRead(id)
    const current = items.value.find((item) => item.id === id)
    if (current?.uid) {
      await markMessageRead(current.uid)
    }
  }

  async function markAllReadRemote() {
    markAllRead()
    await markAllMessagesRead()
  }

  return {
    items,
    unreadCount,
    connectionStatus,
    lastConnectedAt,
    prepend,
    replaceAll,
    markRead,
    markAllRead,
    clear,
    setConnectionStatus,
    refresh,
    markReadRemote,
    markAllReadRemote,
  }
})

export function toRefsNotifyStore() {
  return {
    ...storeToRefs(useNotifyStore(pinia)),
  }
}

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useNotifyStore, import.meta.hot))
}
