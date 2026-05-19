import request from '@/utils/request'

import type { BaseEntity, OptionVo, PageQuery, PageVo } from './systemUser'

export const FlowDefinitionApprovalTypeOptions = {
  ALL: 'all',
  OR: 'or',
} as const

export const FlowDefinitionApprovalModeOptions = {
  USER: 'user',
  DEPT: 'dept',
  ROLE: 'role',
  POST: 'post',
  LEADER: 'leader',
  LEADER_LEVEL: 'leader_level',
  SELF_SELECT: 'self_select',
} as const

export const FlowDefinitionNotifyModeOptions = {
  USER: 'user',
  DEPT: 'dept',
  ROLE: 'role',
  POST: 'post',
} as const

export const FlowDefinitionNotifyTypeOptions = {
  SYSTEM: 'system',
  SMS: 'sms',
  EMAIL: 'email',
} as const

export const FlowDefinitionNodeTypeOptions = {
  APPROVE: 'approve',
  NOTIFY: 'notify',
  CONDITION: 'condition',
} as const

export const FlowDefinitionTypeOptions = {
  REPAIR_FLOW: 'repair_flow',
  PURCHASE_APPLY_FLOW: 'purchase_apply_flow',
  PURCHASE_ORDER_FLOW: 'purchase_order_flow',
  PRODUCTION_PLAN_FLOW: 'production_plan_flow',
  INVENTORY_REQUEST_FLOW: 'inventory_request_flow',
} as const

export type ApprovalMode =
  (typeof FlowDefinitionApprovalModeOptions)[keyof typeof FlowDefinitionApprovalModeOptions]
export type NotifyMode =
  (typeof FlowDefinitionNotifyModeOptions)[keyof typeof FlowDefinitionNotifyModeOptions]

export type TreeOptionVo = OptionVo & {
  children?: TreeOptionVo[]
}

export interface FlowDefinition extends BaseEntity {
  active?: boolean
  name?: string
  remark?: string
  type?: string
  typeName?: string
}

export interface FlowNode extends BaseEntity {
  config?: FlowNodeConfig
  configJson?: string
  definitionUid?: string
  nextNodeUid?: string
  nodeName?: string
  nodeSort?: number
  nodeType?: string
  prevNodeUid?: string
}

export interface ApproveNodeConfig {
  action?: string
  allowEditPlan?: boolean
  allowEditPrice?: boolean
  approves?: string[]
  approveType?: ApprovalMode
  timeout?: number | null
}

export interface NotifyNodeConfig {
  message?: string
  notifies?: string[]
  notifyMode?: NotifyMode
  notifyType?: string
}

export interface ConditionNodeConfig {
  defaultPath?: string
  rules?: Array<Record<string, unknown>>
}

export type FlowNodeConfig = ApproveNodeConfig | NotifyNodeConfig | ConditionNodeConfig

export interface FlowNodeForm extends FlowNode {
  config?: FlowNodeConfig
}

export interface FlowDefinitionForm extends FlowDefinition {
  approvalTypeOptions?: OptionVo[]
  approveModeOptions?: OptionVo[]
  deptOptions?: TreeOptionVo[]
  nodeTypeOptions?: OptionVo[]
  nodes?: FlowNode[]
  notifyModeOptions?: OptionVo[]
  notifyTypeOptions?: OptionVo[]
  postOptions?: TreeOptionVo[]
  roleOptions?: OptionVo[]
  typeOptions?: OptionVo[]
  userOptions?: OptionVo[]
}

export interface FlowDefinitionQuery extends PageQuery {
  name?: string
  type?: string
}

export const flowDefinitionApi = {
  add: '/flow/definition/add',
  update: '/flow/definition/update',
  form: '/flow/definition/form',
  delete: '/flow/definition/delete',
  detail: '/flow/definition/detail',
  list: '/flow/definition/list',
  toggleActive: '/flow/definition/toggleActive',
} as const

export async function fetchFlowDefinitions(data: FlowDefinitionQuery) {
  const response = await request<PageVo<FlowDefinition>>({
    url: flowDefinitionApi.list,
    method: 'post',
    data,
  })
  return response.data
}

export async function fetchFlowDefinitionForm(uid?: string | null) {
  const response = await request<FlowDefinitionForm>({
    url: uid ? `${flowDefinitionApi.form}/${uid}` : flowDefinitionApi.form,
    method: 'post',
  })
  return response.data
}

export async function saveFlowDefinition(data: FlowDefinitionForm) {
  return request({
    url: data.uid ? flowDefinitionApi.update : flowDefinitionApi.add,
    method: 'post',
    data,
  })
}

export async function deleteFlowDefinition(uid: string) {
  return request({
    url: `${flowDefinitionApi.delete}/${uid}`,
    method: 'post',
  })
}

export async function toggleFlowDefinitionActive(uid: string) {
  return request({
    url: `${flowDefinitionApi.toggleActive}/${uid}`,
    method: 'post',
  })
}
