import request from '@/utils/request'

import type { BaseEntity, OptionVo, PageQuery, PageVo } from './systemUser'

export const WarnTypeDictionary = {
  VAR: 'var',
  GATEWAY_STATUS: 'gateway_status',
  COMPORT_STATUS: 'comport_status',
} as const

export const ContrastDictionary = {
  CONST: 'const',
  VAR: 'var',
} as const

export const RecordRuleDictionary = {
  UP_VAR: 'upVar',
} as const

export interface Warn extends BaseEntity {
  alarmRecovery?: boolean
  contrastName?: string
  confirmStrategyName?: string
  confirmStrategyType?: string
  contrastType?: string
  dataTypeUid?: string
  delayedPush?: boolean
  delayedTime?: number | null
  gatewaySn?: string
  gatewayUid?: string
  groupUid?: string
  lastPushTime?: number
  name?: string | null
  projectUid?: string
  propertyXName?: string
  propertyYName?: string
  propertyZName?: string
  recordStrategyName?: string
  recordStrategyType?: string
  recordVarName?: string
  recordVarUid?: string | null
  recoveryRemark?: string | null
  severityName?: string
  severityType?: string
  touchOff?: boolean
  type?: string
  warnStrategyName?: string
  warnStrategyType?: string
  x?: string | null
  y?: string | null
  z?: string | null
}

export interface WarnForm extends Warn {
  confirmStrategyOptions?: OptionVo[]
  contrastOptions?: OptionVo[]
  groupOptions?: OptionVo[]
  recordStrategyOptions?: OptionVo[]
  settingComportStatusOptions?: OptionVo[]
  settingGatewayStatusOptions?: OptionVo[]
  severityOptions?: OptionVo[]
  typeOptions?: OptionVo[]
  varOptions?: OptionVo[]
  warnStrategyOptions?: OptionVo[]
}

export interface WarnVo extends Warn {}

export interface WarnQuery extends PageQuery {
  gatewayUid?: string
  groupUid?: string
  name?: string
}

export interface WarnGroupForm extends BaseEntity {
  def?: boolean
  gatewaySn?: string
  gatewayUid?: string
  name?: string
  sort?: number
}

export interface WarnGroupVo extends WarnGroupForm {
  createTime?: string
  updateTime?: string
}

export interface WarnGroupData {
  defaultGroupUid?: string
  groupList?: WarnGroupVo[]
}

export interface WarnGroupSortForm {
  sort?: number
  uid?: string
}

export interface UpdateWarnByGroupForm {
  sourceGroupUid?: string
  targetGroupUid?: string
  warnUidList?: string[]
}

export const warnApi = {
  selectGroup: '/gateway/warn/selectGroup',
  form: '/gateway/warn/form',
  add: '/gateway/warn/add',
  update: '/gateway/warn/update',
  delete: '/gateway/warn/delete',
  select: '/gateway/warn/select',
  updateWarnByGroup: '/gateway/warn/updateWarnByGroup',
  addGroup: '/gateway/warn/addGroup',
  deleteGroup: '/gateway/warn/deleteGroup',
  updateGroup: '/gateway/warn/updateGroup',
  updateGroupSort: '/gateway/warn/updateGroupSort',
} as const

export async function fetchWarnGroups(gatewayUid: string) {
  const response = await request<WarnGroupData>({
    url: `${warnApi.selectGroup}/${gatewayUid}`,
    method: 'post',
  })
  return response.data
}

export async function fetchWarns(data: WarnQuery) {
  const response = await request<PageVo<WarnVo>>({
    url: warnApi.select,
    method: 'post',
    data,
  })
  return response.data
}

export async function fetchWarnForm(gatewayUid: string, uid?: string | null) {
  const url = uid ? `${warnApi.form}/${gatewayUid}/${uid}` : `${warnApi.form}/${gatewayUid}`
  const response = await request<WarnForm>({
    url,
    method: 'post',
  })
  return response.data
}

export async function saveWarn(data: WarnForm) {
  return request({
    url: data.uid ? warnApi.update : warnApi.add,
    method: 'post',
    data,
  })
}

export async function deleteWarn(uid: string) {
  return request({
    url: `${warnApi.delete}/${uid}`,
    method: 'post',
  })
}

export async function deleteWarns(data: string[]) {
  return request({
    url: warnApi.delete,
    method: 'post',
    data,
  })
}

export async function moveWarnsToGroup(data: UpdateWarnByGroupForm) {
  return request({
    url: warnApi.updateWarnByGroup,
    method: 'post',
    data,
  })
}

export async function saveWarnGroup(data: WarnGroupForm) {
  return request({
    url: data.uid ? warnApi.updateGroup : warnApi.addGroup,
    method: 'post',
    data,
  })
}

export async function deleteWarnGroup(uid: string) {
  return request({
    url: `${warnApi.deleteGroup}/${uid}`,
    method: 'post',
  })
}

export async function sortWarnGroups(data: WarnGroupSortForm[]) {
  return request({
    url: warnApi.updateGroupSort,
    method: 'post',
    data,
  })
}
