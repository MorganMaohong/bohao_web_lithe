import request from '@/utils/request'

import type { BaseEntity, OptionVo, PageQuery, PageVo } from './systemUser'

export type GatewayStatus = 'gateway_status:online' | 'gateway_status:offline' | 'gateway_status:unbind' | string

export interface Gateway extends BaseEntity {
  branUid?: string
  groupUid?: string
  heartbeatTime?: number
  modelUid?: string
  name?: string
  nodeRedConfigJson?: string
  projectUid?: string
  reportTime?: number
  sn?: string
  status?: GatewayStatus
}

export interface GatewayDeviceInfo {
  cpu?: string
  flash?: string
  model?: string
  ram?: string
  sn?: string
  upTime?: string
  version?: string
}

export interface GatewayLteInfo {
  ccid?: string
  gateway?: string
  imei?: string
  ip?: string
  mask?: string
  netInfo?: string
  signal?: string
}

export interface GatewayLanInfo {
  dhcpEnable?: number
  dhcpEnableName?: string
  dhcpEnd?: string
  dhcpStart?: string
  gateway?: string
  ip?: string
  mac?: string
  mask?: string
}

export interface GatewayWanInfo {
  gateway?: string
  ip?: string
  mac?: string
  mask?: string
  mode?: number
  modeName?: string
}

export interface ComportV2 extends BaseEntity {
  comport?: string
  gatewaySn?: string
  gatewayUid?: string
  linkParam?: Record<string, unknown>
  markDelete?: boolean
  name?: string
  nodeId?: string
  plcParam?: Record<string, unknown>
  protocol?: string
  protocolSeriesUid?: string
  slavesId?: number
  status?: string
  type?: string
}

export interface GatewayInfo extends Gateway {
  comportInfo?: ComportV2[]
  deviceInfo?: GatewayDeviceInfo
  groupName?: string
  lanInfo?: GatewayLanInfo
  lteInfo?: GatewayLteInfo
  projectName?: string
  totalRunTime?: number | string
  wanInfo?: GatewayWanInfo
}

export interface NodeRedGatewayConfigForm {
  baseFlowTitle?: string
  gatewayUid: string
  mqttBroker?: string
  mqttPort?: number
  otaBaseUrl?: string
}

export interface NodeRedGatewayConfigVo extends NodeRedGatewayConfigForm {
  fileSizeMd5?: string
  len?: number
  templateSize?: number
  templateSource?: string
  templateUpdateTime?: string
  url?: string
}

export interface GatewayForm extends Gateway {
  groupOptions?: OptionVo[]
  permissionOptions?: OptionVo[]
  permissionUidList?: string[]
}

export interface GatewayGroupForm extends BaseEntity {
  name?: string
  parentUid?: string
  treeData?: OptionVo[]
}

export interface GatewayTreeOptionVo extends OptionVo {
  children?: GatewayTreeOptionVo[]
  createTime?: string
  def?: boolean
  group?: boolean
  sn?: string
  status?: GatewayStatus
  updateTime?: string
}

export interface BindGatewayForm {
  gatewayUidList?: string[]
  list?: GatewayTreeOptionVo[]
  projectUid?: string
}

export interface GatewayPageVo {
  firstData?: GatewayTreeOptionVo
  projectOptions?: OptionVo[]
  statusOptions?: OptionVo[]
  treeData?: GatewayTreeOptionVo[]
}

export interface GatewayQuery {
  keyword?: string
  projectUidList?: string[]
  statusList?: string[]
}

export interface GatewayLogQuery extends PageQuery {
  createEndTime?: number | null
  createStartTime?: number | null
  desc?: boolean
  gatewayUid?: string
  key?: string
}

export interface GatewayLogVo extends BaseEntity {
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

export const gatewayApi = {
  selectList: '/gateway/selectList',
  select: '/gateway/select',
  form: '/gateway/form',
  update: '/gateway/update',
  add: '/gateway/add',
  delete: '/gateway/delete',
  info: '/gateway/info',
  status: '/gateway/status',
  recall: '/gateway/recall',
  reboot: '/gateway/reboot',
  restartFlows: '/gateway/restartFlows',
  setHeartbeatTime: '/gateway/setHeartbeatTime',
  setReportTime: '/gateway/setReportTime',
  nodeRedConfig: '/gateway/node-red/config',
  updateNodeRedConfig: '/gateway/node-red/config/update',
  uploadNodeRedTemplate: '/gateway/node-red/template/upload',
  publishNodeRedFlow: '/gateway/node-red/flow/publish',
  downloadNodeRedFlow: '/gateway/node-red/flow/file',
  syncGateway: '/gateway/syncGateway',
  changeSn: '/gateway/changeSn',
  unbindSn: '/gateway/unbindSn',
  options: '/gateway/options',
  selectVarByGatewayUid: '/gateway/selectVarByGatewayUid',
  log: '/gateway/log',
  deleteLog: '/gateway/deleteLog',
  groupForm: '/gateway/groupForm',
  updateGroup: '/gateway/updateGroup',
  addGroup: '/gateway/addGroup',
  deleteGroup: '/gateway/deleteGroup',
} as const

export async function fetchGatewayInfo(gatewayUid: string) {
  const response = await request<GatewayInfo>({
    url: `${gatewayApi.info}/${gatewayUid}`,
    method: 'post',
  })
  return response.data
}

export async function fetchGateways(data: GatewayQuery) {
  const response = await request<GatewayPageVo>({
    url: gatewayApi.select,
    method: 'post',
    data,
  })
  return response.data
}

export async function fetchGatewayForm(uid?: string | null) {
  const response = await request<GatewayForm>({
    url: uid ? `${gatewayApi.form}/${uid}` : gatewayApi.form,
    method: 'post',
  })
  return response.data
}

export async function saveGateway(data: GatewayForm) {
  return request({
    url: data.uid ? gatewayApi.update : gatewayApi.add,
    method: 'post',
    data,
  })
}

export async function deleteGateway(uid: string) {
  return request({
    url: `${gatewayApi.delete}/${uid}`,
    method: 'post',
  })
}

export async function fetchGatewayGroupForm(uid?: string | null) {
  const response = await request<GatewayGroupForm>({
    url: uid ? `${gatewayApi.groupForm}/${uid}` : gatewayApi.groupForm,
    method: 'post',
  })
  return response.data
}

export async function saveGatewayGroup(data: GatewayGroupForm) {
  return request({
    url: data.uid ? gatewayApi.updateGroup : gatewayApi.addGroup,
    method: 'post',
    data,
  })
}

export async function deleteGatewayGroup(uid: string) {
  return request({
    url: `${gatewayApi.deleteGroup}/${uid}`,
    method: 'post',
  })
}

export async function fetchGatewayOptions() {
  const response = await request<BindGatewayForm>({
    url: gatewayApi.options,
    method: 'post',
  })
  return response.data
}

export async function rebootGateway(uid: string) {
  return request({
    url: `${gatewayApi.reboot}/${uid}`,
    method: 'post',
  })
}

export async function recallGateway(uid: string) {
  return request({
    url: `${gatewayApi.recall}/${uid}`,
    method: 'post',
  })
}

export async function restartGatewayFlows(uid: string) {
  return request({
    url: `${gatewayApi.restartFlows}/${uid}`,
    method: 'post',
  })
}

export async function syncGateway(uid: string) {
  return request({
    url: `${gatewayApi.syncGateway}/${uid}`,
    method: 'post',
  })
}

export async function setGatewayHeartbeatTime(uid: string, value: number) {
  return request({
    url: `${gatewayApi.setHeartbeatTime}/${uid}/${value}`,
    method: 'post',
  })
}

export async function setGatewayReportTime(uid: string, value: number) {
  return request({
    url: `${gatewayApi.setReportTime}/${uid}/${value}`,
    method: 'post',
  })
}

export async function changeGatewaySn(gatewayUid: string, sn?: string, oldSn?: string) {
  const oldSnValue = oldSn || sn
  const url = sn
    ? `${gatewayApi.changeSn}/${gatewayUid}/${sn}/${oldSnValue || ''}`
    : `${gatewayApi.unbindSn}/${gatewayUid}`

  return request({
    url,
    method: 'post',
  })
}

export async function fetchNodeRedGatewayConfig(uid: string) {
  const response = await request<NodeRedGatewayConfigVo>({
    url: `${gatewayApi.nodeRedConfig}/${uid}`,
    method: 'post',
  })
  return response.data
}

export async function saveNodeRedGatewayConfig(data: NodeRedGatewayConfigForm) {
  return request({
    url: gatewayApi.updateNodeRedConfig,
    method: 'post',
    data,
  })
}

export async function publishNodeRedFlow(uid: string) {
  return request({
    url: `${gatewayApi.publishNodeRedFlow}/${uid}`,
    method: 'post',
  })
}

export async function uploadNodeRedTemplate(gatewayUid: string, file: File) {
  const data = new FormData()
  data.append('file', file)

  const response = await request<NodeRedGatewayConfigVo>({
    url: `${gatewayApi.uploadNodeRedTemplate}/${gatewayUid}`,
    method: 'post',
    data,
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return response.data
}

export async function fetchGatewayLogs(data: GatewayLogQuery) {
  const response = await request<PageVo<GatewayLogVo>>({
    url: gatewayApi.log,
    method: 'post',
    data,
  })
  return response.data
}

export async function deleteGatewayLogs(data: string[]) {
  return request({
    url: gatewayApi.deleteLog,
    method: 'post',
    data,
  })
}
