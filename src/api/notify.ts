import request from '@/utils/request'

import type { BaseEntity, PageQuery, PageVo } from './systemUser'

export interface SysMessageVo extends BaseEntity {
  category?: string
  content?: string
  createTime?: string
  extra?: string
  receiverUid?: string
  senderName?: string
  senderUid?: string
  status?: string
  title?: string
  type?: string
}

export interface TaskCenterItem extends BaseEntity {
  assigneeName?: string
  assigneeUid?: string
  bizType?: string
  bizTypeName?: string
  bizUid?: string
  comment?: string
  completeTime?: string
  flowType?: string
  flowTypeName?: string
  instanceUid?: string
  refUid?: string
  result?: string
  sourceUserName?: string
  sourceUserUid?: string
  status?: string
  statusName?: string
  taskName?: string
  taskSource?: 'flow' | 'biz'
  taskType?: string
  taskTypeName?: string
  uid?: string | null
}

export interface TaskCenterActionField {
  field?: string
  label?: string
  type?: string
  required?: boolean
  placeholder?: string
  options?: Array<{ label?: string; value?: string; [key: string]: unknown }>
}

export interface TaskCenterAction {
  action?: string
  actionName?: string
  buttonType?: string
  hint?: string
  fields?: TaskCenterActionField[]
}

export interface TaskCenterDetail extends TaskCenterItem {
  createTime?: string
  data?: any
  detailType?: string
  hint?: string
  historyList?: any[]
  meta?: Record<string, any>
  actionList?: TaskCenterAction[]
}

export interface PurchaseApplyPriceSubmitItem {
  uid?: string
  vatTaxRate?: number | null
  purchasePriceWithTax?: number | null
  purchasePriceWithoutTax?: number | null
}

export interface FlowTaskSubmitForm {
  taskUid?: string
  comment?: string
  variables?: Record<string, unknown>
  formData?: Record<string, unknown>
  priceDetailList?: PurchaseApplyPriceSubmitItem[]
  flowType?: string
}

export interface BizTaskSubmitForm {
  taskUid?: string
  action?: string
  comment?: string
  targetUserUid?: string
  reviewUserUid?: string
  remark?: string
  imageList?: string[]
  formData?: Record<string, unknown>
}

export const notifyApi = {
  markAllRead: '/message/read-all',
  markRead: '/message/read',
  mine: '/message/mine',
  taskDetail: '/task-center/detail',
  taskCompleted: '/task-center/completed',
  taskCopy: '/task-center/copy',
  taskPending: '/task-center/pending',
  taskSubmit: '/task-center/submit',
  unreadCount: '/message/unread-count',
} as const

export async function fetchMyMessages() {
  const response = await request<SysMessageVo[]>({
    url: notifyApi.mine,
    method: 'post',
  })
  return response.data
}

export async function fetchUnreadMessageCount() {
  const response = await request<number>({
    url: notifyApi.unreadCount,
    method: 'post',
  })
  return Number(response.data || 0)
}

export async function markAllMessagesRead() {
  return request({
    url: notifyApi.markAllRead,
    method: 'post',
  })
}

export async function markMessageRead(uid: string) {
  return request({
    url: `${notifyApi.markRead}/${uid}`,
    method: 'post',
  })
}

async function normalizeTaskPage(
  response: ResponseBody<PageVo<TaskCenterItem> | TaskCenterItem[]>,
  data: PageQuery,
) {
  const payload = response.data

  if (Array.isArray(payload)) {
    return {
      currentPage: data.currentPage,
      pageSize: data.pageSize,
      count: payload.length,
      list: payload,
      extraData: {},
    } satisfies PageVo<TaskCenterItem>
  }

  return {
    currentPage: payload?.currentPage || data.currentPage,
    pageSize: payload?.pageSize || data.pageSize,
    count: payload?.count || payload?.list?.length || 0,
    list: payload?.list || [],
    extraData: payload?.extraData || {},
  } satisfies PageVo<TaskCenterItem>
}

export async function fetchPendingTasks(data: PageQuery) {
  const response = await request<PageVo<TaskCenterItem> | TaskCenterItem[]>({
    url: notifyApi.taskPending,
    method: 'post',
    data,
  })
  return normalizeTaskPage(response, data)
}

export async function fetchCompletedTasks(data: PageQuery) {
  const response = await request<PageVo<TaskCenterItem> | TaskCenterItem[]>({
    url: notifyApi.taskCompleted,
    method: 'post',
    data,
  })
  return normalizeTaskPage(response, data)
}

export async function fetchCopyTasks(data: PageQuery) {
  const response = await request<PageVo<TaskCenterItem> | TaskCenterItem[]>({
    url: notifyApi.taskCopy,
    method: 'post',
    data,
  })
  return normalizeTaskPage(response, data)
}

export async function fetchTaskDetail(taskSource: 'flow' | 'biz', uid: string, type?: string) {
  const response = await request<TaskCenterDetail>({
    url: `${notifyApi.taskDetail}/${taskSource}/${uid}`,
    method: 'post',
    params: type ? { type } : undefined,
  })
  return response.data
}

export async function submitFlowTask(action: 'approve' | 'reject', data: FlowTaskSubmitForm) {
  return request({
    url: notifyApi.taskSubmit,
    method: 'post',
    data: {
      taskSource: 'flow',
      taskUid: data.taskUid,
      flowType: data.flowType,
      action,
      comment: data.comment,
      variables: data.variables,
      formData: data.formData,
      priceDetailList: data.priceDetailList,
    },
  })
}

export async function submitBizTask(data: BizTaskSubmitForm) {
  const response = await request<any>({
    url: notifyApi.taskSubmit,
    method: 'post',
    data: {
      taskSource: 'biz',
      taskUid: data.taskUid,
      action: data.action,
      comment: data.comment,
      targetUserUid: data.targetUserUid,
      reviewUserUid: data.reviewUserUid,
      remark: data.remark,
      imageList: data.imageList,
      formData: data.formData,
    },
  })
  return response.data
}
