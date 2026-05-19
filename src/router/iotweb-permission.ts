import type { MenuOption } from '@/router/interface'

const ROUTE_CONTAINER_COMPONENT = 'route-container/index'

function page(
  path: string,
  name: string,
  label: string,
  component: string,
  icon = 'ph:squares-four',
): MenuOption {
  return {
    path,
    name,
    label,
    icon,
    component,
    meta: {
      title: label,
      icon,
      componentName: name,
    },
  }
}

function catalog(
  path: string,
  name: string,
  label: string,
  icon: string,
  redirect: string,
  children: MenuOption[],
): MenuOption {
  return {
    path,
    name,
    label,
    icon,
    redirect,
    component: ROUTE_CONTAINER_COMPONENT,
    meta: {
      title: label,
      icon,
      showTab: false,
    },
    children,
  }
}

export const dashboardMenu = page(
  '/dashboard',
  'DashboardHome',
  '首页',
  'dashboard/index',
  'ph:squares-four',
)

export const iotwebPermissionMenu: MenuOption[] = [
  dashboardMenu,
  catalog('/warnRecord', 'WarnRecord', '报警记录', 'ph:warning', '/warnRecord/activeWarnRecord', [
    page('/warnRecord/activeWarnRecord', 'WarnRecordActive', '活跃报警', 'record/active/index'),
    page('/warnRecord/historyWarnRecord', 'WarnRecordHistory', '历史报警', 'record/history/index'),
  ]),
  catalog('/project', 'Project', '项目管理', 'ph:buildings', '/project/monitor', [
    page('/project/monitor', 'ProjectMonitor', '设备监控', 'project/monitor/view/index'),
    page('/project/var', 'ProjectVar', '变量管理', 'project/var/index'),
    catalog('/project/warn', 'ProjectWarn', '报警监控', 'ph:warning-circle', '/project/warn/active', [
      page('/project/warn/active', 'ProjectWarnRecordActive', '活跃报警', 'project/warn/active/index'),
      page('/project/warn/history', 'ProjectWarnRecordHistory', '历史报警', 'project/warn/history/index'),
    ]),
    page('/project/config', 'ProjectConfig', '项目配置', 'project/config/index'),
    page('/project/analysis', 'ProjectAnalysis', '数据分析', 'project/analysis/index'),
    page('/project/log', 'ProjectLog', '项目日志', 'project/log/index'),
  ]),
  catalog('/operations', 'Operations', '运维管理', 'ph:wrench', '/operations/repair', [
    catalog('/operations/repair', 'OperationsRepair', '报修管理', 'ph:toolbox', '/operations/repair/order', [
      page('/operations/repair/order', 'OperationsRepairOrder', '工单管理', 'operations/repair/order/index'),
    ]),
    catalog(
      '/operations/inspection',
      'OperationsInspection',
      '巡检管理',
      'ph:clipboard-text',
      '/operations/inspection/daily',
      [
        page(
          '/operations/inspection/daily',
          'OperationsInspectionDaily',
          '日常巡检',
          'operations/inspection/daily/index',
        ),
        page(
          '/operations/inspection/station',
          'OperationsInspectionStation',
          '场站巡检',
          'operations/inspection/station/index',
        ),
      ],
    ),
    page(
      '/operations/factoryAppearance',
      'OperationsFactoryAppearance',
      '厂容厂貌',
      'operations/factoryAppearance/index',
    ),
  ]),
  catalog('/gateway', 'Gateway', '网关管理', 'ph:hard-drives', '/gateway/info', [
    page('/gateway/info', 'GatewayInfo', '网关信息', 'gateway/info/index'),
    page('/gateway/variable', 'GatewayVariable', '变量管理', 'gateway/variable/index'),
    page('/gateway/warn', 'GatewayWarn', '报警管理', 'gateway/warn/index'),
    page('/gateway/log', 'GatewayLog', '网关日志', 'gateway/log/index'),
  ]),
  catalog('/system', 'System', '系统管理', 'ph:gear-six', '/system/user', [
    page('/system/user', 'SystemUser', '用户管理', 'system/user/index'),
    page('/system/role', 'SystemRole', '角色管理', 'system/role/index'),
    catalog('/system/permission', 'SystemPermission', '权限管理', 'ph:shield-check', '/system/permission/sys', [
      page('/system/permission/sys', 'SystemPermissionSys', '系统权限', 'system/permission/system/index'),
      page(
        '/system/permission/repairOrder',
        'SystemPermissionRepairOrder',
        '工单权限',
        'system/permission/repairOrder/index',
      ),
    ]),
    page('/system/dept', 'SystemDept', '部门管理', 'system/dept/index'),
    page('/system/post', 'SystemPost', '职位管理', 'system/post/index'),
    page('/system/menu', 'SystemMenu', '菜单管理', 'system/menu/index'),
    page('/system/flowInstance', 'SystemFlowInstance', '流程管理', 'system/flow/index'),
    page('/system/sysConfig', 'SystemConfig', '系统设置', 'system/config/index'),
    page('/system/sysLog', 'SystemLog', '系统日志', 'system/log/index'),
  ]),
  page('/other/profile', 'OtherProfile', '个人中心', 'other/profile/index', 'ph:user-circle'),
]

function menuKeys(menu: MenuOption[]) {
  const keys = new Set<string>()

  function walk(items: MenuOption[]) {
    items.forEach((item) => {
      keys.add(item.path.replace(/^\/+/, ''))
      keys.add(String(item.name).replace(/^\/+/, ''))
      if (Array.isArray(item.children)) {
        walk(item.children as MenuOption[])
      }
    })
  }

  walk(menu)
  return keys
}

function isSameMenuNode(a: MenuOption, b: MenuOption) {
  if (a.path && b.path && a.path === b.path) return true
  return String(a.name) === String(b.name)
}

function mergeMenuNodeWithFallback(current: MenuOption, fallback: MenuOption): MenuOption {
  const mergedChildren = Array.isArray(fallback.children)
    ? fallback.children.map((fallbackChild) => {
        const matchedChild = Array.isArray(current.children)
          ? (current.children as MenuOption[]).find((child) => isSameMenuNode(child, fallbackChild as MenuOption))
          : undefined

        return matchedChild
          ? mergeMenuNodeWithFallback(matchedChild, fallbackChild as MenuOption)
          : (fallbackChild as MenuOption)
      })
    : current.children

  const remainingChildren = Array.isArray(current.children)
    ? (current.children as MenuOption[]).filter(
        (currentChild) =>
          !Array.isArray(fallback.children) ||
          !(fallback.children as MenuOption[]).some((fallbackChild) => isSameMenuNode(currentChild, fallbackChild)),
      )
    : []

  return {
    ...current,
    ...fallback,
    meta: {
      ...current.meta,
      ...fallback.meta,
    },
    children:
      Array.isArray(mergedChildren) || remainingChildren.length
        ? [...(mergedChildren || []), ...remainingChildren]
        : current.children,
  }
}

export function mergeIotwebPermissionMenu(menu: MenuOption[], includeCatalogFallback: boolean) {
  const mergedMenu = [...menu]
  const existingKeys = menuKeys(mergedMenu)
  const hasDashboard = existingKeys.has('dashboard') || existingKeys.has('DashboardHome')

  if (!hasDashboard) {
    mergedMenu.unshift(dashboardMenu)
    existingKeys.add('dashboard')
    existingKeys.add('DashboardHome')
  }

  if (includeCatalogFallback) {
    iotwebPermissionMenu.forEach((item) => {
      const matchedIndex = mergedMenu.findIndex((current) => isSameMenuNode(current, item))

      if (matchedIndex >= 0) {
        mergedMenu[matchedIndex] = mergeMenuNodeWithFallback(mergedMenu[matchedIndex], item)
        return
      }

      if (!existingKeys.has(item.path.replace(/^\/+/, '')) && !existingKeys.has(String(item.name))) {
        mergedMenu.push(item)
      }
    })
  }

  return mergedMenu
}
