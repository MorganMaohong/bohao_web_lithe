import request from '@/utils/request'

import type { BaseEntity, OptionVo, PageQuery, PageVo } from './systemUser'

export interface Role extends BaseEntity {
  code?: string
  description?: string
  groupUid?: string
  name?: string
  type?: string
}

export interface RoleVo extends Role {}

export interface RoleForm extends Role {
  groupOptions?: OptionVo[]
  permOptions?: OptionVo[]
  permUidList?: string[]
  typeOptions?: OptionVo[]
}

export interface RoleQuery extends PageQuery {
  createEndTime?: number
  createStartTime?: number
  groupUid?: string
  name?: string
}

export interface RoleGroup extends BaseEntity {
  def?: boolean
  name?: string
  parentUid?: string
}

export interface RoleGroupForm extends RoleGroup {
  groupOptions?: OptionVo[]
}

export interface RoleQueryData {
  groupOptions?: OptionVo[]
  [key: string]: unknown
}

export const systemRoleApi = {
  options: '/role/options',
  select: '/role/select',
  form: '/role/form',
  add: '/role/add',
  update: '/role/update',
  delete: '/role/delete',
  groupForm: '/role/groupForm',
  addGroup: '/role/addGroup',
  updateGroup: '/role/updateGroup',
  deleteGroup: '/role/deleteGroup',
} as const

export async function fetchSystemRoles(data: RoleQuery) {
  const response = await request<PageVo<RoleVo, RoleQueryData>>({
    url: systemRoleApi.select,
    method: 'post',
    data,
  })
  return response.data
}

export async function fetchSystemRoleForm(uid?: string | null) {
  const response = await request<RoleForm>({
    url: uid ? `${systemRoleApi.form}/${uid}` : systemRoleApi.form,
    method: 'post',
  })
  return response.data
}

export async function saveSystemRole(data: RoleForm) {
  return request({
    url: data.uid ? systemRoleApi.update : systemRoleApi.add,
    method: 'post',
    data,
  })
}

export async function deleteSystemRole(uid: string) {
  return request({
    url: `${systemRoleApi.delete}/${uid}`,
    method: 'post',
  })
}

export async function fetchSystemRoleGroupForm(uid?: string | null) {
  const response = await request<RoleGroupForm>({
    url: uid ? `${systemRoleApi.groupForm}/${uid}` : systemRoleApi.groupForm,
    method: 'post',
  })
  return response.data
}

export async function saveSystemRoleGroup(data: RoleGroupForm) {
  return request({
    url: data.uid ? systemRoleApi.updateGroup : systemRoleApi.addGroup,
    method: 'post',
    data,
  })
}

export async function deleteSystemRoleGroup(uid: string) {
  return request({
    url: `${systemRoleApi.deleteGroup}/${uid}`,
    method: 'post',
  })
}
