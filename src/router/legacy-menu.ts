import type { LegacyMenu } from '@/api/legacy-auth'
import type { MenuOption } from '@/router/interface'

const FALLBACK_ICON = 'ph:squares-four'
const ROUTE_CONTAINER_COMPONENT = 'route-container/index'
const PLACEHOLDER_COMPONENT = 'migration-placeholder/index'
const KNOWN_COMPONENT_BY_PATH: Record<string, string> = {
  'dashboard': 'dashboard/index',
  '/dashboard': 'dashboard/index',
  '/operations/inspection/daily': 'operations/inspection/daily/index',
  '/operations/inspection/station': 'operations/inspection/station/index',
  '/operations/factoryAppearance': 'operations/factoryAppearance/index',
  '/other/notify': 'other/notify/index',
  '/other/task': 'other/task/index',
  '/projectCenter/personnelOverview': 'projectCenter/personnelOverview/index',
  '/system/permission/repairOrder': 'system/permission/repairOrder/index',
}

function normalizeIcon(icon?: string) {
  if (!icon) return FALLBACK_ICON
  return icon
}

function normalizePath(path?: string, parentPath?: string) {
  if (!path) return parentPath || '/'
  if (path.startsWith('/')) return path

  const base = parentPath ? parentPath.replace(/\/$/, '') : ''
  return `${base}/${path}`.replace(/\/+/g, '/')
}

function normalizeRedirect(redirect?: string, parentPath?: string) {
  if (!redirect) return undefined
  return normalizePath(redirect, parentPath)
}

function normalizeComponent(component?: string, path?: string, hasChildren = false) {
  if (hasChildren) {
    return ROUTE_CONTAINER_COMPONENT
  }

  if (!component || component === 'Layout') {
    return path ? KNOWN_COMPONENT_BY_PATH[path] : undefined
  }

  const normalized = component.replace(/^\/+/, '').replace(/\/index(?:\.vue)?$/, '')
  if (!normalized) return PLACEHOLDER_COMPONENT

  return `${normalized}/index`
}

function createRouteName(item: LegacyMenu, fallbackKey: string) {
  return item.name || item.uid || item.path || fallbackKey
}

function buildTree(menuList: LegacyMenu[]) {
  const sortedList = [...menuList].sort((a, b) => (a.sort || 0) - (b.sort || 0))
  const map = new Map<string, LegacyMenu & { children: LegacyMenu[] }>()
  const tree: Array<LegacyMenu & { children: LegacyMenu[] }> = []

  sortedList.forEach((item, index) => {
    const fallbackKey = `menu-${index + 1}`
    map.set(item.uid || createRouteName(item, fallbackKey), { ...item, children: [] })
  })

  sortedList.forEach((item, index) => {
    const fallbackKey = `menu-${index + 1}`
    const itemKey = item.uid || createRouteName(item, fallbackKey)
    const current = map.get(itemKey)
    if (!current) return

    const parent = item.parentUid ? map.get(item.parentUid) : undefined
    if (parent && parent.uid !== current.uid) {
      parent.children.push(current)
      return
    }

    tree.push(current)
  })

  return tree
}

function convertMenuNode(
  item: LegacyMenu & { children?: LegacyMenu[] },
  parentPath?: string,
): MenuOption | null {
  if (item.type === 'button') return null

  const path = normalizePath(item.path, parentPath)
  const children = item.children
    ?.map((child) => convertMenuNode(child as LegacyMenu & { children?: LegacyMenu[] }, path))
    .filter((child): child is MenuOption => Boolean(child))

  const hasChildren = Array.isArray(children) && children.length > 0
  const component = normalizeComponent(item.component, path, hasChildren)
  const show = item.visible !== true
  const redirect = normalizeRedirect(item.redirect, path)
  const defaultRedirect = hasChildren ? children?.[0]?.path : undefined
  const componentName = !hasChildren ? item.name || item.uid || path : undefined

  return {
    path,
    name: createRouteName(item, path.replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') || 'menu'),
    label: item.title || item.name || path,
    icon: normalizeIcon(item.icon),
    redirect: redirect || defaultRedirect,
    component: component || PLACEHOLDER_COMPONENT,
    show,
    meta: {
      title: item.title || item.name || path,
      icon: normalizeIcon(item.icon),
      componentName,
      keepAlive: false,
      showTab: show && !hasChildren,
    },
    children,
  }
}

export function adaptLegacyMenus(menuList: LegacyMenu[] = []): MenuOption[] {
  return buildTree(menuList)
    .map((item) => convertMenuNode(item))
    .filter((item): item is MenuOption => Boolean(item))
}
