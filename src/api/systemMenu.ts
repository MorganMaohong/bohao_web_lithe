import request from '@/utils/request'

import type { UpdateDragSortForm } from './systemOrg'
import type { BaseEntity, OptionVo } from './systemUser'

export const MenuTypeDictionary = {
  CATALOG: 'catalog',
  PAGE: 'page',
  BUTTON: 'button',
  LINK: 'link',
} as const

export const MenuVersionTypeDictionary = {
  WEB: 'web',
  MINE: 'mine',
} as const

export const MineMenuTypeDictionary = {
  TAB: 'tab',
  MENUS: 'menus',
} as const

export type MenuType = (typeof MenuTypeDictionary)[keyof typeof MenuTypeDictionary]
export type MenuVersionType =
  (typeof MenuVersionTypeDictionary)[keyof typeof MenuVersionTypeDictionary]

export interface Menu extends BaseEntity {
  component?: string
  icon?: string
  link?: string
  linkType?: boolean
  multiLevel?: boolean
  name?: string
  parentUid?: string
  path?: string
  redirect?: string
  selectedIcon?: string
  sort?: number
  systemType?: string
  title?: string
  type?: string
  typeName?: string
  version?: string
  visible?: boolean
  [key: string]: unknown
}

export interface MenuTreeVo extends Menu {
  children?: MenuTreeVo[]
}

export interface MenuDataVo {
  list?: MenuTreeVo[]
  menuList?: MenuTreeVo[]
  [key: string]: unknown
}

export interface MenuForm extends Menu {
  menuTreeOptions?: OptionVo[]
  systemTypeOptions?: OptionVo[]
  typeOptions?: OptionVo[]
  versionOptions?: OptionVo[]
}

export interface MenuQuery {
  [key: string]: unknown
}

export interface MenuQueryForm {
  uid?: string | null
  version?: string | null
}

export const systemMenuApi = {
  select: '/menu/select',
  form: '/menu/form',
  add: '/menu/add',
  update: '/menu/update',
  delete: '/menu/delete',
  updateSort: '/menu/updateSort',
} as const

export async function fetchSystemMenus(data: MenuQuery = {}) {
  const response = await request<MenuDataVo>({
    url: systemMenuApi.select,
    method: 'post',
    data,
  })
  return response.data
}

export async function fetchSystemMenuForm(data: MenuQueryForm = {}) {
  const response = await request<MenuForm>({
    url: systemMenuApi.form,
    method: 'post',
    data,
  })
  return response.data
}

export async function saveSystemMenu(data: MenuForm) {
  return request({
    url: data.uid ? systemMenuApi.update : systemMenuApi.add,
    method: 'post',
    data,
  })
}

export async function deleteSystemMenu(uid: string) {
  return request({
    url: `${systemMenuApi.delete}/${uid}`,
    method: 'post',
  })
}

export async function updateSystemMenuSort(data: UpdateDragSortForm) {
  return request({
    url: systemMenuApi.updateSort,
    method: 'post',
    data,
  })
}
