import request from '@/utils/request'

import type { BaseEntity, OptionVo, PageQuery, PageVo } from './systemUser'

export interface RepairWorkOrderQuery extends PageQuery {
  createEndTime?: number | null
  createStartTime?: number | null
  desc?: boolean
  name?: string
  projectGroupUid?: string
  projectUidList?: string[]
}

export interface RepairWorkOrderQueryData {
  levelOptions?: OptionVo[]
  projectGroupTreeOptions?: OptionVo[]
  projectOptions?: OptionVo[]
  statusOptions?: OptionVo[]
}

export interface RepairWorkOrder extends BaseEntity {
  images?: string
  leaderUid?: string
  level?: string
  name?: string
  phone?: string
  projectUid?: string
  remark?: string
  status?: string
}

export interface RepairWorkOrderVo extends RepairWorkOrder {
  createName?: string
  levelName?: string
  leaderName?: string
  projectName?: string
  statusName?: string
}

export interface RepairWorkOrderLogVo extends BaseEntity {
  createName?: string
  createTime?: string
  event?: string
  eventName?: string
  headImage?: string
  nextStepUserName?: string
  remark?: string
  status?: string
  statusName?: string
}

export interface RepairWorkOrderHandlerLogVo extends BaseEntity {
  createTime?: string
  handlerHeadImage?: string
  handlerName?: string
  imageList?: string[]
  remark?: string
}

export interface RepairWorkOrderDetail extends RepairWorkOrderVo {
  createTime?: string
  imageList?: string[]
  logList?: RepairWorkOrderLogVo[]
  handlerLogList?: RepairWorkOrderHandlerLogVo[]
  updateTime?: string
}

export interface RepairWorkOrderForm extends RepairWorkOrder {
  leaderOption?: OptionVo[]
  projectOption?: OptionVo[]
  severityTypeOption?: OptionVo[]
}

export const repairWorkOrderApi = {
  add: '/operations/repair/workOrder/add',
  delete: '/operations/repair/workOrder/delete',
  detail: '/operations/repair/workOrder/detail',
  form: '/operations/repair/workOrder/form',
  select: '/operations/repair/workOrder/select',
  selectLeaderOption: '/operations/repair/workOrder/selectLeaderOption',
} as const

export async function fetchRepairWorkOrders(data: RepairWorkOrderQuery) {
  const response = await request<PageVo<RepairWorkOrderVo, RepairWorkOrderQueryData>>({
    url: repairWorkOrderApi.select,
    method: 'post',
    data,
  })
  return response.data
}

export async function fetchRepairWorkOrderForm(uid?: string | null) {
  const response = await request<RepairWorkOrderForm>({
    url: uid ? `${repairWorkOrderApi.form}/${uid}` : repairWorkOrderApi.form,
    method: 'post',
  })
  return response.data
}

export async function fetchRepairWorkOrderDetail(uid: string) {
  const response = await request<RepairWorkOrderDetail>({
    url: `${repairWorkOrderApi.detail}/${uid}`,
    method: 'post',
  })
  return response.data
}

export async function saveRepairWorkOrder(data: RepairWorkOrderForm) {
  return request({
    url: repairWorkOrderApi.add,
    method: 'post',
    data,
  })
}

export async function deleteRepairWorkOrder(uid: string) {
  return request({
    url: `${repairWorkOrderApi.delete}/${uid}`,
    method: 'post',
  })
}

export async function fetchRepairWorkOrderLeaderOptions(projectUid: string) {
  const response = await request<OptionVo[]>({
    url: `${repairWorkOrderApi.selectLeaderOption}/${projectUid}`,
    method: 'post',
  })
  return response.data
}
