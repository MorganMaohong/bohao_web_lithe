import request from '@/utils/request'

import type { Gateway } from './gateway'
import type { BaseEntity, OptionVo, PageQuery, PageVo } from './systemUser'

export interface VarComportGroupData {
  defaultGroupUid?: string
  groupList?: VarComportGroupVo[]
}

export interface VarComportGroupVo {
  createTime?: string
  def?: boolean
  name?: string
  sort?: number
  type?: string
  uid?: string
  updateTime?: string
}

export interface VarQuery extends PageQuery {
  comportUid?: string
  dataTypeUid?: string
  gatewayUid?: string
  groupUid?: string
  name?: string
}

export interface VarVo extends BaseEntity {
  address?: string
  adsOffset?: string | null
  adsOffset2?: string | null
  comportName?: string
  comportUid?: string
  controlValue?: string | null
  dataAccuracy?: string
  dataTypeName?: string
  dataTypeUid?: string
  effectiveRangeEnable?: boolean
  groupUid?: string
  intercept?: string
  linearCalcEnable?: boolean
  linerOutDt?: string
  maxRangeValue?: string
  minRangeValue?: string
  name?: string | null
  parseData?: string
  remark?: string
  rwName?: string
  rwType?: string
  slope?: string
  storeName?: string
  svdUid?: string | null
  svdUid2?: string
  unit?: string
  value?: string | boolean | number
}

export interface VarQueryData {
  comportOptions?: OptionVo[]
  dataTypeOptions?: OptionVo[]
  storeOptions?: OptionVo[]
}

export interface ProjectVarQuery extends PageQuery {
  gatewaySn?: string
  gatewayUid?: string
  name?: string
  varGroupUid?: string | null
}

export interface ProjectVarQueryData {
  currentGatewaySn?: string
  currentGatewayUid?: string
  currentVarGroupUid?: string
  gatewayOptions?: Gateway[]
  varGroupOptions?: OptionVo[]
}

export interface VarStoreForm extends BaseEntity {
  avg?: boolean
  conditional?: string
  conditionalOptions?: OptionVo[]
  conditionalY?: string
  conditionalZ?: string
  diff?: boolean
  end?: boolean
  fluctuationCap?: string
  fluctuationLower?: string
  gatewayName?: string
  max?: boolean
  min?: boolean
  periodic?: string
  periodicOptions?: OptionVo[]
  start?: boolean
  storeOptions?: OptionVo[]
  storeType?: string
  varName?: string
  varUid?: string
}

export interface VarStoreQuery extends PageQuery {
  gatewayUid?: string
  name?: string
  projectUid?: string
  storeType?: string
}

export interface VarStoreVo extends VarStoreForm {}

export interface VarForm extends VarVo {
  comportOptions?: OptionVo[]
  copyIncrement?: number
  dataAccuracyOptions?: OptionVo[]
  dataTypeOptions?: Record<string, OptionVo[]>
  linerOutOptions?: OptionVo[]
  rwOptions?: OptionVo[]
  storeForm?: VarStoreForm
  svd2Options?: Record<string, OptionVo[]>
  varAddressOptionMap?: Record<string, OptionVo[]>
}

export interface VarGroupForm extends BaseEntity {
  def?: boolean
  gatewaySn?: string
  gatewayUid?: string
  name?: string
  sort?: number
}

export interface VarGroupSortForm {
  sort?: number
  uid?: string
}

export interface UpdateVarByGroupForm {
  sourceGroupUid?: string
  targetGroupUid?: string
  varUidList?: string[]
}

export interface ComportVo extends BaseEntity {
  comport?: string
  gatewaySn?: string
  gatewayUid?: string
  linkParam?: Record<string, unknown>
  markDelete?: boolean
  name?: string
  nodeId?: string
  parsedLinkParam?: Record<string, unknown>
  plcParam?: Record<string, unknown>
  protocol?: string
  protocolSeriesUid?: string
  slavesId?: number
  status?: string
  type?: string
}

export interface ComportQuery extends PageQuery {
  gatewayUid?: string
}

export interface UpdateVarByComportForm {
  comportOptions?: OptionVo[]
  comportUid?: string
  createGroup?: boolean
  varUidList?: string[]
}

export const variableApi = {
  add: '/comport/variable/add',
  addGroup: '/comport/variable/addGroup',
  delete: '/comport/variable/delete',
  deleteGroup: '/comport/variable/deleteGroup',
  downloadTemplate: '/comport/variable/downloadTemplate',
  exportVarExcel: '/comport/variable/exportVarExcel',
  form: '/comport/variable/form',
  select: '/comport/variable/select',
  selectGroup: '/comport/variable/selectGroup',
  selectStore: '/comport/variable/selectStore',
  selectVarCacheData: '/comport/variable/selectVarCacheData',
  update: '/comport/variable/update',
  updateGroup: '/comport/variable/updateGroup',
  updateGroupSort: '/comport/variable/updateGroupSort',
  updateStore: '/comport/variable/updateStore',
  updateVarByComport: '/comport/variable/updateVarByComport',
  updateVarByComportForm: '/comport/variable/updateVarByComportForm',
  updateVarByGroup: '/comport/variable/updateVarByGroup',
  uploadVarExcel: '/comport/variable/uploadVarExcel',
  varInfo: '/comport/variable/varInfo',
  write: '/comport/variable/write',
} as const

export const comportApi = {
  delete: '/gateway/comport/delete',
  select: '/gateway/comport/select',
  update: '/gateway/comport/update',
} as const

export async function fetchVariableGroups(gatewayUid: string) {
  const response = await request<VarComportGroupData>({
    url: `${variableApi.selectGroup}/${gatewayUid}`,
    method: 'post',
  })
  return response.data
}

export async function fetchVariables(data: VarQuery) {
  const response = await request<PageVo<VarVo, VarQueryData>>({
    url: variableApi.select,
    method: 'post',
    data,
  })
  return response.data
}

export async function fetchProjectVariables(projectUid: string, data: ProjectVarQuery) {
  const response = await request<PageVo<VarVo, ProjectVarQueryData>>({
    url: `/gateway/selectVarByGatewayUid/${projectUid}`,
    method: 'post',
    data,
  })
  return response.data
}

export async function fetchVariableCache(gatewayUid: string) {
  const response = await request<Record<string, string | number | boolean>>({
    url: `${variableApi.selectVarCacheData}/${gatewayUid}`,
    method: 'post',
  })
  return response.data
}

export async function fetchVariableStores(data: VarStoreQuery) {
  const response = await request<PageVo<VarStoreVo>>({
    url: variableApi.selectStore,
    method: 'post',
    data,
  })
  return response.data
}

export async function updateVariableStore(data: VarStoreForm) {
  return request({
    url: variableApi.updateStore,
    method: 'post',
    data,
  })
}

export async function fetchVariableForm(gatewayUid: string, uid?: string | null) {
  const response = await request<VarForm>({
    url: uid ? `${variableApi.form}/${gatewayUid}/${uid}` : `${variableApi.form}/${gatewayUid}`,
    method: 'post',
  })
  return response.data
}

export async function saveVariable(data: VarForm) {
  return request({
    url: data.uid ? variableApi.update : variableApi.add,
    method: 'post',
    data,
  })
}

export async function deleteVariable(uid: string) {
  return request({
    url: `${variableApi.delete}/${uid}`,
    method: 'post',
  })
}

export async function deleteVariables(uidList: string[]) {
  return request({
    url: variableApi.delete,
    method: 'post',
    data: uidList,
  })
}

export async function writeVariable(uid: string, controlValue: string) {
  return request({
    url: `${variableApi.write}/${uid}/${controlValue}`,
    method: 'post',
  })
}

export async function moveVariablesToGroup(data: UpdateVarByGroupForm) {
  return request({
    url: variableApi.updateVarByGroup,
    method: 'post',
    data,
  })
}

export async function saveVariableGroup(data: VarGroupForm) {
  return request({
    url: data.uid ? variableApi.updateGroup : variableApi.addGroup,
    method: 'post',
    data,
  })
}

export async function sortVariableGroups(data: VarGroupSortForm[]) {
  return request({
    url: variableApi.updateGroupSort,
    method: 'post',
    data,
  })
}

export async function deleteVariableGroup(uid: string) {
  return request({
    url: `${variableApi.deleteGroup}/${uid}`,
    method: 'post',
  })
}

export async function uploadVariableExcel(gatewayUid: string, groupUid: string, file: File) {
  const data = new FormData()
  data.append('file', file)
  return request({
    url: `${variableApi.uploadVarExcel}/${gatewayUid}/${groupUid}`,
    method: 'post',
    data,
    headers: { 'Content-Type': 'multipart/form-data' },
  })
}

export async function downloadVariableExcel(gatewayUid: string) {
  const response = await request<Blob>({
    url: `${variableApi.exportVarExcel}/${gatewayUid}`,
    method: 'post',
    responseType: 'blob',
  })
  return (response as unknown as { data: Blob }).data
}

export async function downloadVariableTemplate() {
  const response = await request<Blob>({
    url: variableApi.downloadTemplate,
    method: 'post',
    responseType: 'blob',
  })
  return (response as unknown as { data: Blob }).data
}

export async function fetchComports(data: ComportQuery) {
  const response = await request<PageVo<ComportVo, void>>({
    url: comportApi.select,
    method: 'post',
    data,
  })
  return response.data
}

export async function saveComport(data: ComportVo) {
  return request({
    url: comportApi.update,
    method: 'post',
    data,
  })
}

export async function deleteComport(uid: string) {
  return request({
    url: `${comportApi.delete}/${uid}`,
    method: 'post',
  })
}

export async function fetchMoveVariablesToComportForm(gatewayUid: string) {
  const response = await request<UpdateVarByComportForm>({
    url: `${variableApi.updateVarByComportForm}/${gatewayUid}`,
    method: 'post',
  })
  return response.data
}

export async function moveVariablesToComport(data: UpdateVarByComportForm) {
  return request({
    url: variableApi.updateVarByComport,
    method: 'post',
    data,
  })
}
