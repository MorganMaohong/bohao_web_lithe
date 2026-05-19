import request from '@/utils/request'

import type { BaseEntity, OptionVo, PageQuery, PageVo } from './systemUser'
import type { BindGatewayForm, GatewayInfo } from './gateway'

export interface Project extends BaseEntity {
  address?: string
  constructionDate?: string
  designCapacity?: number | null
  groupUid?: string
  latitude?: string
  longitude?: string
  name?: string
  operationDate?: string
  remark?: string
  status?: string
  treatmentProcess?: string
}

export interface ProjectTreeOption {
  activeWarnNameList?: string[]
  children?: ProjectTreeOption[]
  createTime?: string
  group?: boolean
  key?: string | number
  label?: string
  parentUid?: string
  status?: string
  updateTime?: string
  value?: string
}

export interface ProjectGroup extends BaseEntity {
  name?: string
  parentUid?: string
  sort?: number | null
}

export interface ProjectPageVo {
  defaultValue?: string
  tree?: ProjectTreeOption[]
}

export interface ProjectQuery {
  keyword?: string
}

export interface ProjectForm extends Project {
  groupTreeOptions?: OptionVo[]
  permissionOptions?: OptionVo[]
  permissionUidList?: string[]
}

export interface ProjectGroupForm extends ProjectGroup {
  treeOptions?: OptionVo[]
}

export interface ProjectGatewayInfo {
  gatewayInfo?: GatewayInfo
  gatewayOptions?: OptionVo[]
  gatewayUid?: string
}

export interface ProjectLogQuery extends PageQuery {
  createEndTime?: number | null
  createStartTime?: number | null
  desc?: boolean
  key?: string
  projectUid?: string
}

export interface ProjectLogVo extends BaseEntity {
  createTime?: string
  description?: string
  gatewayUid?: string
  ip?: string
  projectUid?: string
  result?: string
  type?: string
  userRealName?: string
  username?: string
  userUid?: string
}

export const projectApi = {
  add: '/project/add',
  addGroup: '/projectGroup/add',
  delete: '/project/delete',
  deleteGroup: '/project/deleteGroup',
  select: '/project/select',
  displayMultiple: '/project/displayMultiple',
  form: '/project/form',
  groupForm: '/projectGroup/form',
  log: '/project/log',
  deleteLog: '/project/deleteLog',
  gatewayInfo: '/project/gatewayInfo',
  bindGateway: '/project/bindGateway',
  unBindGateway: '/project/unBindGateway',
  update: '/project/update',
  updateGroup: '/projectGroup/update',
} as const

export async function fetchProjectTree(data: ProjectQuery = {}) {
  const response = await request<ProjectPageVo>({
    url: projectApi.select,
    method: 'post',
    data,
  })
  return response.data
}

export async function fetchProjectDisplayMultiple(groupUid: string) {
  const response = await request<Project[]>({
    url: `${projectApi.displayMultiple}/${groupUid}`,
    method: 'post',
  })
  return response.data
}

export async function fetchProjectForm(uid?: string | null) {
  const response = await request<ProjectForm>({
    url: uid ? `${projectApi.form}/${uid}` : projectApi.form,
    method: 'post',
  })
  return response.data
}

export async function saveProject(data: ProjectForm) {
  return request({
    url: data.uid ? projectApi.update : projectApi.add,
    method: 'post',
    data,
  })
}

export async function fetchProjectGroupForm(uid?: string | null) {
  const response = await request<ProjectGroupForm>({
    url: uid ? `${projectApi.groupForm}/${uid}` : projectApi.groupForm,
    method: 'post',
  })
  return response.data
}

export async function saveProjectGroup(data: ProjectGroupForm) {
  return request({
    url: data.uid ? projectApi.updateGroup : projectApi.addGroup,
    method: 'post',
    data,
  })
}

export async function deleteProject(uid: string) {
  return request({
    url: `${projectApi.delete}/${uid}`,
    method: 'post',
  })
}

export async function deleteProjectGroup(uid: string) {
  return request({
    url: `${projectApi.deleteGroup}/${uid}`,
    method: 'post',
  })
}

export async function fetchProjectGatewayInfo(projectUid: string) {
  const response = await request<ProjectGatewayInfo>({
    url: `${projectApi.gatewayInfo}/${projectUid}`,
    method: 'post',
  })
  return response.data
}

export async function bindProjectGateway(data: BindGatewayForm) {
  return request({
    url: projectApi.bindGateway,
    method: 'post',
    data,
  })
}

export async function unbindProjectGateway(gatewayUid: string) {
  return request({
    url: `${projectApi.unBindGateway}/${gatewayUid}`,
    method: 'post',
  })
}

export async function fetchProjectLogs(data: ProjectLogQuery) {
  const response = await request<PageVo<ProjectLogVo>>({
    url: projectApi.log,
    method: 'post',
    data,
  })
  return response.data
}

export async function deleteProjectLogs(data: string[]) {
  return request({
    url: projectApi.deleteLog,
    method: 'post',
    data,
  })
}
