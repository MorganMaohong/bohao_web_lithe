import { describe, expect, it } from 'vitest'

import { adaptLegacyMenus } from './legacy-menu'
import { resolveRoute } from './helper'

import type { LegacyMenu } from '@/api/legacy-auth'

describe('legacy menu adapters', () => {
  it('builds nested menu routes with route containers and default redirects', () => {
    const menuList: LegacyMenu[] = [
      {
        uid: 'catalog-system',
        title: '系统管理',
        path: '/system',
        type: 'catalog',
        component: 'Layout',
      },
      {
        uid: 'page-monitor',
        parentUid: 'catalog-system',
        title: '监控看板',
        path: 'monitor',
        type: 'page',
        component: 'multi-level-menu/index',
      },
      {
        uid: 'catalog-reports',
        parentUid: 'catalog-system',
        title: '报表中心',
        path: 'reports',
        type: 'catalog',
        component: 'Layout',
      },
      {
        uid: 'page-report-detail',
        parentUid: 'catalog-reports',
        title: '日报详情',
        path: 'daily',
        type: 'page',
        component: 'multi-level-menu/index',
      },
    ]

    const menuTree = adaptLegacyMenus(menuList)

    expect(menuTree).toHaveLength(1)
    expect(menuTree[0]).toMatchObject({
      path: '/system',
      redirect: '/system/monitor',
      component: 'route-container/index',
      meta: {
        showTab: false,
      },
    })
    expect(menuTree[0].children?.[1]).toMatchObject({
      path: '/system/reports',
      redirect: '/system/reports/daily',
      component: 'route-container/index',
      meta: {
        showTab: false,
      },
    })

    const routes = resolveRoute(menuTree)

    expect(routes[0]).toMatchObject({
      path: 'system',
      redirect: '/system/monitor',
    })
    expect(routes[0].children?.[0]).toMatchObject({
      path: 'monitor',
      name: 'page-monitor',
    })
    expect(routes[0].children?.[1]).toMatchObject({
      path: 'reports',
      redirect: '/system/reports/daily',
    })
    expect(routes[0].children?.[1].children?.[0]).toMatchObject({
      path: 'daily',
      name: 'page-report-detail',
    })
  })
})
