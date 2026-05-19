import request from '@/utils/request'

import type { BaseEntity, OptionVo, PageQuery, PageVo } from './systemUser'

export interface InspectionDaily extends BaseEntity {
  address?: string
  adsName?: string
  customProjectName?: string
  equipmentMaintainImages?: string
  factoryLooksImages?: string
  latitude?: number | null
  ledgerInspectionRecordImages?: string
  longitude?: number | null
  projectUid?: string
  remark?: string
}

export interface InspectionDailyForm extends InspectionDaily {
  createTimestamp?: number | null
  equipmentMaintainImageList?: string[]
  factoryLooksImageList?: string[]
  ledgerInspectionRecordImageList?: string[]
  projectOptions?: OptionVo[]
}

export interface InspectionDailyDetail extends InspectionDailyForm {
  createName?: string
  jobName?: string
  projectName?: string
}

export interface InspectionDailyVo extends InspectionDaily {
  createName?: string
  createTime?: string
  equipmentMaintainImageList?: string[]
  factoryLooksImageList?: string[]
  jobName?: string
  ledgerInspectionRecordImageList?: string[]
  projectName?: string
}

export interface InspectionDailyQuery extends PageQuery {
  createEndTime?: number | null
  createStartTime?: number | null
  desc?: boolean
  projectGroupUid?: string
  projectUidList?: string[]
  userUidList?: string[]
}

export interface InspectionDailyQueryData {
  projectGroupTreeOptions?: OptionVo[]
  projectOptions?: OptionVo[]
  userOptions?: OptionVo[]
}

export const inspectionDailyApi = {
  add: '/operations/inspection/daily/add',
  delete: '/operations/inspection/daily/delete',
  detail: '/operations/inspection/daily/detail',
  form: '/operations/inspection/daily/form',
  select: '/operations/inspection/daily/select',
  update: '/operations/inspection/daily/update',
} as const

export async function fetchInspectionDailyList(data: InspectionDailyQuery) {
  const response = await request<PageVo<InspectionDailyVo, InspectionDailyQueryData>>({
    url: inspectionDailyApi.select,
    method: 'post',
    data,
  })
  return response.data
}

export async function fetchInspectionDailyForm(uid?: string | null) {
  const response = await request<InspectionDailyForm>({
    url: uid ? `${inspectionDailyApi.form}/${uid}` : inspectionDailyApi.form,
    method: 'post',
  })
  return response.data
}

export async function fetchInspectionDailyDetail(uid: string) {
  const response = await request<InspectionDailyDetail>({
    url: `${inspectionDailyApi.detail}/${uid}`,
    method: 'post',
  })
  return response.data
}

export async function saveInspectionDaily(data: InspectionDailyForm) {
  return request({
    url: data.uid ? inspectionDailyApi.update : inspectionDailyApi.add,
    method: 'post',
    data,
  })
}

export async function deleteInspectionDaily(uid: string) {
  return request({
    url: `${inspectionDailyApi.delete}/${uid}`,
    method: 'post',
  })
}
