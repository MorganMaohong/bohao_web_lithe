import request from '@/utils/request'

import type { BaseEntity, OptionVo, PageQuery, PageVo } from './systemUser'

export const PermissionTypeDictionary = {
  MENU: 'menu',
  API: 'api',
  GATEWAY: 'gateway',
  PROJECT: 'project',
} as const

export type PermissionType =
  (typeof PermissionTypeDictionary)[keyof typeof PermissionTypeDictionary]

export interface Permission extends BaseEntity {
  code?: string
  description?: string
  groupUid?: string
  name?: string
  permissionType?: string
  permissionTypeName?: string
  sort?: number
}

export interface PermissionVo extends Permission {}

export interface PermissionForm extends Permission {
  apiOptions?: OptionVo[]
  apiTreeOptions?: OptionVo[]
  gatewayOptions?: OptionVo[]
  groupOptions?: OptionVo[]
  menuOptions?: OptionVo[]
  menuTreeOptions?: OptionVo[]
  permTypeOptions?: OptionVo[]
  projectOptions?: OptionVo[]
  selectUidList?: string[]
  stationOptions?: OptionVo[]
}

export interface PermissionQuery extends PageQuery {
  createEndTime?: number
  createStartTime?: number
  groupUid?: string
  name?: string
  permissionType?: string
  permissionTypeList?: string[]
}

export interface PermissionQueryData {
  groupOptions?: OptionVo[]
  permissionTypeOptions?: OptionVo[]
  [key: string]: unknown
}

export interface PermissionGroup extends BaseEntity {
  def?: boolean
  name?: string
  parentUid?: string
}

export interface PermissionGroupForm extends PermissionGroup {
  groupOptions?: OptionVo[]
}

export const systemPermissionApi = {
  select: '/permission/select',
  form: '/permission/form',
  add: '/permission/add',
  update: '/permission/update',
  delete: '/permission/delete',
  groupForm: '/permission/groupForm',
  addGroup: '/permission/addGroup',
  updateGroup: '/permission/updateGroup',
  deleteGroup: '/permission/deleteGroup',
} as const

export async function fetchSystemPermissions(data: PermissionQuery) {
  const response = await request<PageVo<PermissionVo, PermissionQueryData>>({
    url: systemPermissionApi.select,
    method: 'post',
    data,
  })
  return response.data
}

export async function fetchSystemPermissionForm(uid?: string | null) {
  const response = await request<PermissionForm>({
    url: uid ? `${systemPermissionApi.form}/${uid}` : systemPermissionApi.form,
    method: 'post',
  })
  return response.data
}

export async function saveSystemPermission(data: PermissionForm) {
  return request({
    url: data.uid ? systemPermissionApi.update : systemPermissionApi.add,
    method: 'post',
    data,
  })
}

export async function deleteSystemPermission(uid: string) {
  return request({
    url: `${systemPermissionApi.delete}/${uid}`,
    method: 'post',
  })
}

export async function fetchSystemPermissionGroupForm(uid?: string | null) {
  const response = await request<PermissionGroupForm>({
    url: uid ? `${systemPermissionApi.groupForm}/${uid}` : systemPermissionApi.groupForm,
    method: 'post',
  })
  return response.data
}

export async function saveSystemPermissionGroup(data: PermissionGroupForm) {
  return request({
    url: data.uid ? systemPermissionApi.updateGroup : systemPermissionApi.addGroup,
    method: 'post',
    data,
  })
}

export async function deleteSystemPermissionGroup(uid: string) {
  return request({
    url: `${systemPermissionApi.deleteGroup}/${uid}`,
    method: 'post',
  })
}
