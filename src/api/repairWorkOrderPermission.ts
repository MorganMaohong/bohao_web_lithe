import request from '@/utils/request'

import type { BaseEntity, OptionVo, PageQuery, PageVo } from './systemUser'

export interface RepairWorkOrderPermissionTemplate extends BaseEntity {
  name?: string
}

export interface RepairWorkOrderPermissionTemplateForm extends RepairWorkOrderPermissionTemplate {
  selectProjectUidList?: string[]
  selectTransferUserUidList?: string[]
  selectUserUidList?: string[]
  userOptions?: OptionVo[]
}

export interface RepairWorkOrderPermissionTemplateQuery extends PageQuery {
  name?: string
}

export interface RepairWorkOrderPermissionProjectQuery {
  currentPage?: number
  keyword?: string
  name?: string
  pageSize?: number
  repairPermissionUid?: string
}

export interface RepairWorkOrderPermissionProjectTreeNode {
  checked?: boolean
  children?: RepairWorkOrderPermissionProjectTreeNode[]
  disabled?: boolean
  group?: boolean
  key?: string | number
  label?: string
  value?: string
}

export const repairWorkOrderPermissionApi = {
  add: '/operations/repair/permission/add',
  configProject: '/operations/repair/permission/configProject',
  delete: '/operations/repair/permission/delete',
  form: '/operations/repair/permission/form',
  projectTree: '/project/selectTree',
  select: '/operations/repair/permission/select',
  update: '/operations/repair/permission/update',
} as const

export async function fetchRepairWorkOrderPermissionTemplates(data: RepairWorkOrderPermissionTemplateQuery) {
  const response = await request<PageVo<RepairWorkOrderPermissionTemplate>>({
    url: repairWorkOrderPermissionApi.select,
    method: 'post',
    data,
  })
  return response.data
}

export async function fetchRepairWorkOrderPermissionTemplateForm(uid?: string | null) {
  const response = await request<RepairWorkOrderPermissionTemplateForm>({
    url: uid ? `${repairWorkOrderPermissionApi.form}/${uid}` : repairWorkOrderPermissionApi.form,
    method: 'post',
  })
  return response.data
}

export async function saveRepairWorkOrderPermissionTemplate(data: RepairWorkOrderPermissionTemplateForm) {
  return request({
    url: data.uid ? repairWorkOrderPermissionApi.update : repairWorkOrderPermissionApi.add,
    method: 'post',
    data,
  })
}

export async function deleteRepairWorkOrderPermissionTemplate(uid: string) {
  return request({
    url: `${repairWorkOrderPermissionApi.delete}/${uid}`,
    method: 'post',
  })
}

export async function updateRepairWorkOrderPermissionProjects(
  data: RepairWorkOrderPermissionTemplateForm,
) {
  return request({
    url: repairWorkOrderPermissionApi.configProject,
    method: 'post',
    data,
  })
}

export async function fetchRepairWorkOrderPermissionProjectTree(
  data: RepairWorkOrderPermissionProjectQuery,
) {
  const response = await request<RepairWorkOrderPermissionProjectTreeNode[]>({
    url: repairWorkOrderPermissionApi.projectTree,
    method: 'post',
    data,
  })
  return response.data
}
