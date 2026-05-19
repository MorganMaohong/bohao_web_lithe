import request from '@/utils/request'

import type { BaseEntity, OptionVo, PageQuery, PageVo } from './systemUser'

export interface FactoryAppearance extends BaseEntity {
  customProjectName?: string
  groupUid?: string
  name?: string
  phone?: string
  projectUid?: string
  scale?: string
  technology?: string
  inFluentCoarseScreenImages?: string
  dutyRoomImages?: string
  onlineMonitoringImages?: string
  hazardousWasteRoomImages?: string
  powerDistributionRoomImages?: string
  fanRoomImages?: string
  dosingRoomImages?: string
  basinImages?: string
  biochemicalPoolSurfaceImages?: string
  artificialWetlandImages?: string
  siteGroundImages?: string
}

export interface FactoryAppearanceForm extends FactoryAppearance {
  artificialWetlandImageList?: string[]
  basinImageList?: string[]
  biochemicalPoolSurfaceImageList?: string[]
  dosingRoomImageList?: string[]
  dutyRoomImageList?: string[]
  fanRoomImageList?: string[]
  hazardousWasteRoomImageList?: string[]
  inFluentCoarseScreenImageList?: string[]
  onlineMonitoringImageList?: string[]
  powerDistributionRoomImageList?: string[]
  projectOptions?: OptionVo[]
  siteGroundImageList?: string[]
}

export interface FactoryAppearanceVo extends FactoryAppearance {
  createName?: string
  projectName?: string
}

export interface FactoryAppearanceDetail extends FactoryAppearanceVo {
  artificialWetlandImageList?: string[]
  basinImageList?: string[]
  biochemicalPoolSurfaceImageList?: string[]
  dosingRoomImageList?: string[]
  dutyRoomImageList?: string[]
  fanRoomImageList?: string[]
  hazardousWasteRoomImageList?: string[]
  inFluentCoarseScreenImageList?: string[]
  onlineMonitoringImageList?: string[]
  powerDistributionRoomImageList?: string[]
  projectOptions?: OptionVo[]
  siteGroundImageList?: string[]
}

export interface FactoryAppearanceQuery extends PageQuery {
  createEndTime?: number | null
  createStartTime?: number | null
  groupUid?: string
  projectGroupUid?: string
  projectName?: string
  projectUidList?: string[]
}

export interface FactoryAppearanceQueryData {
  projectGroupTreeOptions?: OptionVo[]
  projectOptions?: OptionVo[]
}

export interface FactoryGroup extends BaseEntity {
  month?: number | null
  monthName?: string
  name?: string
}

export interface FactoryGroupForm extends FactoryGroup {
  projectGroupOptions?: OptionVo[]
  projectGroupUid?: string
  projectOptions?: OptionVo[]
  projectUidList?: string[]
}

export interface FactoryGroupQuery extends PageQuery {
  createEndTime?: number | null
  createStartTime?: number | null
  name?: string
}

export type FactoryGroupVo = FactoryGroup & {
  createName?: string
}

export type FactoryGroupQueryData = Record<string, never>

export const factoryAppearanceApi = {
  add: '/operations/factoryAppearance/add',
  addGroup: '/operations/factoryAppearance/addGroup',
  delete: '/operations/factoryAppearance/delete',
  deleteGroup: '/operations/factoryAppearance/deleteGroup',
  detail: '/operations/factoryAppearance/detail',
  form: '/operations/factoryAppearance/form',
  formGroup: '/operations/factoryAppearance/formGroup',
  getProjectListByGroupUid: '/operations/factoryAppearance/getProjectListByGroupUid',
  output: '/operations/factoryAppearance/output',
  select: '/operations/factoryAppearance/select',
  selectGroup: '/operations/factoryAppearance/selectGroup',
  update: '/operations/factoryAppearance/update',
  updateGroup: '/operations/factoryAppearance/updateGroup',
} as const

export async function fetchFactoryAppearanceGroups(data: FactoryGroupQuery) {
  const response = await request<PageVo<FactoryGroupVo, FactoryGroupQueryData>>({
    url: factoryAppearanceApi.selectGroup,
    method: 'post',
    data,
  })
  return response.data
}

export async function fetchFactoryAppearanceGroupForm(uid?: string | null) {
  const response = await request<FactoryGroupForm>({
    url: uid ? `${factoryAppearanceApi.formGroup}/${uid}` : factoryAppearanceApi.formGroup,
    method: 'post',
  })
  return response.data
}

export async function saveFactoryAppearanceGroup(data: FactoryGroupForm) {
  return request({
    url: data.uid ? factoryAppearanceApi.updateGroup : factoryAppearanceApi.addGroup,
    method: 'post',
    data,
  })
}

export async function deleteFactoryAppearanceGroup(uid: string) {
  return request({
    url: `${factoryAppearanceApi.deleteGroup}/${uid}`,
    method: 'post',
  })
}

export async function fetchFactoryAppearances(data: FactoryAppearanceQuery) {
  const response = await request<PageVo<FactoryAppearanceVo, FactoryAppearanceQueryData>>({
    url: factoryAppearanceApi.select,
    method: 'post',
    data,
  })
  return response.data
}

export async function fetchFactoryAppearanceForm(uid?: string | null) {
  const response = await request<FactoryAppearanceForm>({
    url: uid ? `${factoryAppearanceApi.form}/${uid}` : factoryAppearanceApi.form,
    method: 'post',
  })
  return response.data
}

export async function fetchFactoryAppearanceDetail(uid: string) {
  const response = await request<FactoryAppearanceDetail>({
    url: `${factoryAppearanceApi.detail}/${uid}`,
    method: 'post',
  })
  return response.data
}

export async function saveFactoryAppearance(data: FactoryAppearanceForm) {
  return request({
    url: data.uid ? factoryAppearanceApi.update : factoryAppearanceApi.add,
    method: 'post',
    data,
  })
}

export async function deleteFactoryAppearance(uid: string) {
  return request({
    url: `${factoryAppearanceApi.delete}/${uid}`,
    method: 'post',
  })
}

export async function fetchFactoryGroupProjects(uid: string) {
  const response = await request<string[]>({
    url: `${factoryAppearanceApi.getProjectListByGroupUid}/${uid}`,
    method: 'post',
  })
  return response.data
}

export async function downloadFactoryAppearanceOutput(uid: string) {
  const response = await request<Blob>({
    url: `${factoryAppearanceApi.output}/${uid}`,
    method: 'post',
    responseType: 'blob',
  })
  return (response as unknown as { data: Blob }).data
}
