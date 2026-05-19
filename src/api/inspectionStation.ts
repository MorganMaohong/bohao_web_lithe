import request from '@/utils/request'

import type { BaseEntity, OptionVo, PageQuery, PageVo } from './systemUser'

export const INSPECTION_PROJECT_CUSTOM = 'inspection_project_custom'

export interface InspectionStation extends BaseEntity {
  address?: string
  adsName?: string
  customProjectName?: string
  equipmentInspectionImages?: string
  factoryLooksImages?: string
  latitude?: number | null
  longitude?: number | null
  projectUid?: string
  remark?: string
  waterOutletImages?: string
  workRecordImages?: string
}

export interface InspectionStationForm extends InspectionStation {
  createTimestamp?: number | null
  equipmentInspectionImageList?: string[]
  factoryLooksImageList?: string[]
  projectOptions?: OptionVo[]
  waterOutletImageList?: string[]
  workRecordImageList?: string[]
}

export interface InspectionStationDetail extends InspectionStationForm {
  createName?: string
  jobName?: string
  projectName?: string
}

export interface InspectionStationVo extends InspectionStation {
  createName?: string
  createTime?: string
  customProjectName?: string
  equipmentInspectionImageList?: string[]
  factoryLooksImageList?: string[]
  jobName?: string
  projectName?: string
  waterOutletImageList?: string[]
  workRecordImageList?: string[]
}

export interface InspectionStationQuery extends PageQuery {
  createEndTime?: number | null
  createStartTime?: number | null
  desc?: boolean
  projectGroupUid?: string
  projectUidList?: string[]
  userUidList?: string[]
}

export interface InspectionStationQueryData {
  projectGroupTreeOptions?: OptionVo[]
  projectOptions?: OptionVo[]
  userOptions?: OptionVo[]
}

export const inspectionStationApi = {
  add: '/operations/inspection/station/add',
  delete: '/operations/inspection/station/delete',
  detail: '/operations/inspection/station/detail',
  form: '/operations/inspection/station/form',
  select: '/operations/inspection/station/select',
  update: '/operations/inspection/station/update',
} as const

export async function fetchInspectionStations(data: InspectionStationQuery) {
  const response = await request<PageVo<InspectionStationVo, InspectionStationQueryData>>({
    url: inspectionStationApi.select,
    method: 'post',
    data,
  })
  return response.data
}

export async function fetchInspectionStationForm(uid?: string | null) {
  const response = await request<InspectionStationForm>({
    url: uid ? `${inspectionStationApi.form}/${uid}` : inspectionStationApi.form,
    method: 'post',
  })
  return response.data
}

export async function fetchInspectionStationDetail(uid: string) {
  const response = await request<InspectionStationDetail>({
    url: `${inspectionStationApi.detail}/${uid}`,
    method: 'post',
  })
  return response.data
}

export async function saveInspectionStation(data: InspectionStationForm) {
  return request({
    url: data.uid ? inspectionStationApi.update : inspectionStationApi.add,
    method: 'post',
    data,
  })
}

export async function deleteInspectionStation(uid: string) {
  return request({
    url: `${inspectionStationApi.delete}/${uid}`,
    method: 'post',
  })
}
