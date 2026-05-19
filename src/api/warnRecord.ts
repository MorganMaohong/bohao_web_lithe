import request from '@/utils/request'

import type { BaseEntity, OptionVo, PageQuery, PageVo } from './systemUser'

export const SeverityTypeDictionary = {
  NORMAL: 'normal',
  IMPORTANT: 'important',
  EXPRESS: 'express',
} as const

export const WarnConfirmRuleDictionary = {
  BEFORE_AUTO_CONFIRM: 'beforeAutoConfirm',
} as const

export interface WarnRecord extends BaseEntity {
  confirm?: boolean
  confirmMessage?: string
  confirmStrategyType?: string
  gatewaySn?: string
  gatewayUid?: string
  name?: string
  projectUid?: string
  recover?: boolean
  severityType?: string
  warnUid?: string
}

export interface WarnRecordQuery extends PageQuery {
  confirm?: string
  confirmStrategyType?: string
  desc?: boolean
  endTime?: number
  gatewayUid?: string
  gatewayUidList?: string[]
  name?: string
  projectUid?: string
  projectUidList?: string[]
  recover?: string
  severityType?: string
  startTime?: number
}

export interface WarnQueryData {
  confirmOptions?: OptionVo[]
  cstOptions?: OptionVo[]
  gatewayOptions?: OptionVo[]
  projectOptions?: OptionVo[]
  recoverOptions?: OptionVo[]
  severityTypeOptions?: OptionVo[]
}

export interface WarnRecordVo extends WarnRecord {
  confirmStrategyName?: string
  confirmTime?: string
  createTime?: string
  gatewayName?: string
  projectName?: string
  recordStrategyName?: string
  recordStrategyType?: string
  recordValue?: string
  recoverName?: string
  recoverTime?: string
  severityName?: string
  updateTime?: string
}

export interface WarnRecordForm extends WarnRecord {}

export const warnRecordApi = {
  confirm: '/gateway/warnRecord/confirm',
  delete: '/gateway/warnRecord/delete',
  select: '/gateway/warnRecord/select',
} as const

export async function fetchWarnRecords(data: WarnRecordQuery) {
  const response = await request<PageVo<WarnRecordVo, WarnQueryData>>({
    url: warnRecordApi.select,
    method: 'post',
    data,
  })
  return response.data
}

export async function confirmWarnRecord(data: WarnRecordForm) {
  const response = await request<WarnRecordVo[]>({
    url: warnRecordApi.confirm,
    method: 'post',
    data,
  })
  return response.data
}

export async function deleteWarnRecord(uid: string) {
  return request({
    url: `${warnRecordApi.delete}/${uid}`,
    method: 'post',
  })
}

export async function deleteWarnRecords(data: string[]) {
  return request({
    url: warnRecordApi.delete,
    method: 'post',
    data,
  })
}
