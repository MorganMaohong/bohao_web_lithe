import { isEmpty } from 'es-toolkit/compat'

import { routerEventBus } from '@/event-bus'
import { useUserStore } from '@/stores'

import type { Router } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'

const Layout = () => import('@/layout/index.vue')
const DashboardView = () => import('@/views/dashboard/index.vue')
const NotifyCenterView = () => import('@/views/other/notify/index.vue')
const TaskCenterView = () => import('@/views/other/task/index.vue')

const dashboardRoute: RouteRecordRaw = {
  path: 'dashboard',
  name: 'DashboardHome',
  component: DashboardView,
  meta: {
    title: '首页',
    icon: 'ph:squares-four',
  },
}

const notifyRoute: RouteRecordRaw = {
  path: 'other/notify',
  name: 'NotifyCenter',
  component: NotifyCenterView,
  meta: {
    title: '消息中心',
    icon: 'ph:bell',
  },
}

const taskRoute: RouteRecordRaw = {
  path: 'other/task',
  name: 'TaskCenter',
  component: TaskCenterView,
  meta: {
    title: '代办中心',
    icon: 'ph:list-checks',
  },
}

function createLayoutRoute(userRoutes: RouteRecordRaw[], homePath: string) {
  return {
    path: '/',
    name: 'layout',
    component: Layout,
    redirect: homePath || '/dashboard',
    children: [
      dashboardRoute,
      notifyRoute,
      taskRoute,
      ...userRoutes.filter(
        (route) =>
          route.path !== '/dashboard' &&
          route.path !== 'dashboard' &&
          route.path !== '/other/task' &&
          route.path !== 'other/task' &&
          route.path !== '/other/notify' &&
          route.path !== 'other/notify',
      ),
    ],
  } satisfies RouteRecordRaw
}

function routeSignature(routes: RouteRecordRaw[]) {
  const items: string[] = []

  function walk(list: RouteRecordRaw[], prefix = '') {
    list.forEach((route) => {
      const path = `${prefix}/${String(route.path || '')}`.replace(/\/+/g, '/')
      const componentName =
        route.components
          ? Object.keys(route.components).join(',')
          : typeof route.component === 'function'
            ? 'async'
            : String(route.component || '')

      items.push(`${String(route.name || '')}|${path}|${componentName}`)

      if (Array.isArray(route.children)) {
        walk(route.children, path)
      }
    })
  }

  walk(routes)
  return items.join('::')
}

export function setupRouterGuard(router: Router) {
  const userStore = useUserStore()

  const { cleanup } = userStore
  let layoutRouteSignature = ''

  router.beforeEach(async (to, from) => {
    routerEventBus.emit({ type: 'beforeEach' })

    if (userStore.isCleaningUp) {
      if (to.name === 'signIn') return true
      return { name: 'signIn' }
    }

    if (to.name === 'signIn') {
      if (!userStore.token) {
        return
      } else {
        return userStore.homePath || from.fullPath || '/'
      }
    }

    if (!userStore.token) {
      return {
        name: 'signIn',
        query: {
          r: to.fullPath,
        },
      }
    }

    if (userStore.token && !userStore.hasUserProfile) {
      try {
        await userStore.fetchUserProfile()
      } catch (error) {
        console.error('Error fetching user profile:', error)
        cleanup(to.fullPath, false)
        return {
          name: 'signIn',
          query: {
            r: to.fullPath,
          },
        }
      }
    }

    if (userStore.token) {
      try {
        if (isEmpty(userStore.userRoute)) {
          cleanup(undefined, false)
          return {
            name: 'signIn',
          }
        }

        const nextLayoutRoute = createLayoutRoute(userStore.userRoute, userStore.homePath || '/dashboard')
        const nextSignature = routeSignature(nextLayoutRoute.children || [])

        if (!router.hasRoute('layout') || layoutRouteSignature !== nextSignature) {
          if (router.hasRoute('layout')) {
            router.removeRoute('layout')
          }

          router.addRoute(nextLayoutRoute)
          layoutRouteSignature = nextSignature

          return to.fullPath
        }
      } catch (error) {
        console.error('Error resolving user menu or adding route:', error)
        cleanup()
        return
      }
    }
  })

  router.beforeResolve(() => {})

  router.afterEach(() => {
    routerEventBus.emit({ type: 'afterEach' })
  })
}
