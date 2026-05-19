import request from '@/utils/request'

import type { BaseEntity, OptionVo, PageQuery, PageVo } from './systemUser'

export interface ProjectCenterProject extends BaseEntity {
  address?: string
  description?: string
  endTime?: string
  endTimestamp?: number | null
  expansionCarouselJson?: string
  expansionCarouselList?: string[]
  expansionProcessJson?: string
  expansionProcessList?: string[]
  latitude?: string
  longitude?: string
  name?: string
  operationFormList?: ProjectCenterOperationVo[]
  parentUid?: string
  process?: number | null
  remediationJson?: string
  remediationList?: string[]
  startTime?: string
  startTimestamp?: number | null
  type?: string
}

export interface ProjectCenterOperationVo extends BaseEntity {
  children?: ProjectCenterOperationVo[]
  groupUid?: string
  projectScreenUid?: string
  relatedWorkJson?: string
  relatedWorkList?: string[]
  requires?: string
  tabs?: boolean
  title?: string
  workFocus?: string
}

export interface ProjectCenterProjectVo extends ProjectCenterProject {
  children?: ProjectCenterProjectVo[]
  typeName?: string
}

export interface ProjectCenterProjectForm extends ProjectCenterProject {
  children?: ProjectCenterProjectVo[]
  operationFormList?: ProjectCenterOperationVo[]
  typeOptions?: OptionVo[]
}

export interface ProjectCenterProjectQuery extends PageQuery {
  name?: string
  type?: string | null
}

export interface ProjectCenterProjectQueryData {
  typeOptions?: OptionVo[]
}

export interface ProjectCenterUserOverviewQuery {
  deptUid?: string
  name?: string
}

export interface ProjectCenterUserOverviewRow extends BaseEntity {
  children?: ProjectCenterUserOverviewRow[]
  deptLabel?: string
  name?: string
  postLabel?: string
  sexLabel?: string
  status?: string
  uid?: string | null
  username?: string
  workContent?: string
  __workContentSnapshot?: string
}

export interface ProjectCenterUserOverviewData {
  data?: ProjectCenterUserOverviewRow[]
  deptTree?: OptionVo[]
  statusOptions?: OptionVo[]
}

export interface ProjectCenterUserOverviewPatchForm {
  status?: string
  todayWork?: string
  userUidList?: string[]
}

export const projectCenterApi = {
  patchUpdateStatus: '/projectScreen/patchUpdateStatus',
  patchUpdateTodayWork: '/projectScreen/patchUpdateTodayWork',
  selectProjectScreen: '/projectScreen/selectProjectScreen',
  selectUserOverview: '/projectScreen/selectUserOverview',
  projectScreenForm: '/projectScreen/projectScreenForm',
  addProjectScreen: '/projectScreen/addProjectScreen',
  updateProjectScreen: '/projectScreen/updateProjectScreen',
  deleteProjectScreen: '/projectScreen/deleteProjectScreen',
} as const

export async function fetchProjectCenterProjects(data: ProjectCenterProjectQuery) {
  const response = await request<PageVo<ProjectCenterProjectVo, ProjectCenterProjectQueryData>>({
    url: projectCenterApi.selectProjectScreen,
    method: 'post',
    data,
  })
  return response.data
}

export async function fetchProjectCenterProjectForm(uid?: string | null) {
  const response = await request<ProjectCenterProjectForm>({
    url: uid ? `${projectCenterApi.projectScreenForm}/${uid}` : projectCenterApi.projectScreenForm,
    method: 'post',
  })
  return response.data
}

export async function saveProjectCenterProject(data: ProjectCenterProjectForm) {
  return request({
    url: data.uid ? projectCenterApi.updateProjectScreen : projectCenterApi.addProjectScreen,
    method: 'post',
    data,
  })
}

export async function deleteProjectCenterProject(uid: string) {
  return request({
    url: `${projectCenterApi.deleteProjectScreen}/${uid}`,
    method: 'post',
  })
}

export async function fetchProjectCenterUserOverview(data: ProjectCenterUserOverviewQuery) {
  const response = await request<ProjectCenterUserOverviewData>({
    url: projectCenterApi.selectUserOverview,
    method: 'post',
    data,
  })
  return response.data
}

export async function patchProjectCenterUserStatus(data: ProjectCenterUserOverviewPatchForm) {
  return request({
    url: projectCenterApi.patchUpdateStatus,
    method: 'post',
    data,
  })
}

export async function patchProjectCenterUserTodayWork(data: ProjectCenterUserOverviewPatchForm) {
  return request({
    url: projectCenterApi.patchUpdateTodayWork,
    method: 'post',
    data,
  })
}
