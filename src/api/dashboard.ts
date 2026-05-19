import request from '@/utils/request'

export interface OptionVo {
  label: string
  value: string
}

export interface StatisticsData {
  projectCount: number
  onlineProjectCount: number
  gatewayCount: number
  onlineGatewayCount: number
  activeWarnCount: number
  waitProcessOrderCount: number
}

export interface WarnRecordDataItem {
  name: string
  gatewayName: string
  projectName: string
  createTime: string
}

export interface EchartDataItem {
  value: number
  name: string
}

export interface WarnRecordData {
  projectOptions: OptionVo[]
  list: WarnRecordDataItem[]
}

export interface WarnRecordDataQuery {
  projectUid: string
  startTimestamp: number
  endTimestamp: number
}

const DASHBOARD_API = {
  getStatisticsData: '/dashboard/getStatisticsData',
  getActiveWarnData: '/dashboard/getActiveWarnData',
  getGatewayDistributionData: '/dashboard/getGatewayDistributionData',
  selectAnalysis: '/project/analysis/selectAnalysis',
}

export async function fetchDashboardStatistics() {
  const response = await request<StatisticsData>({
    url: DASHBOARD_API.getStatisticsData,
    method: 'POST',
  })

  return response.data
}

export async function fetchActiveWarnData(data: WarnRecordDataQuery) {
  const response = await request<WarnRecordData>({
    url: DASHBOARD_API.getActiveWarnData,
    method: 'POST',
    data,
  })

  return response.data
}

export async function fetchGatewayDistributionData() {
  const response = await request<EchartDataItem[]>({
    url: DASHBOARD_API.getGatewayDistributionData,
    method: 'POST',
  })

  return response.data
}

export async function fetchDashboardAnalysisOptions(projectUid: string) {
  const response = await request<OptionVo[]>({
    url: `${DASHBOARD_API.selectAnalysis}/${projectUid}`,
    method: 'POST',
  })

  return response.data
}
