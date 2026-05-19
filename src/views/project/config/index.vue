<script setup lang="ts">
import type { FormInst } from 'naive-ui'
import AMapLoader from '@amap/amap-jsapi-loader'
import { Icon } from '@iconify/vue'
import {
  NButton,
  NCard,
  NDatePicker,
  NDescriptions,
  NDescriptionsItem,
  NDropdown,
  NEmpty,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NScrollbar,
  NSelect,
  NSpace,
  NSpin,
  NTabs,
  NTabPane,
  NTag,
  NTree,
  useMessage,
} from 'naive-ui'
import { computed, h, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'

import {
  bindProjectGateway,
  fetchGatewayInfo,
  fetchGatewayOptions,
  fetchProjectForm,
  fetchProjectGatewayInfo,
  recallGateway,
  rebootGateway,
  restartGatewayFlows,
  saveProject,
  syncGateway,
  unbindProjectGateway,
} from '@/api'
import type { BindGatewayForm, GatewayInfo, GatewayTreeOptionVo, ProjectForm } from '@/api'
import ProjectSideTreePanel from '@/components/business/ProjectSideTreePanel.vue'
import { toRefsPreferencesStore, toRefsProjectStore, useProjectStore } from '@/stores'

declare global {
  interface Window {
    _AMapSecurityConfig?: {
      securityJsCode?: string
    }
  }
}

type AMapRuntime = {
  Geocoder: new (options?: Record<string, unknown>) => {
    getAddress: (
      position: [number, number],
      callback: (status: string, result: { info?: string; regeocode?: { formattedAddress?: string } }) => void,
    ) => void
  }
  Map: new (container: string, options: Record<string, unknown>) => {
    addControl: (control: unknown) => void
    destroy: () => void
    getCenter: () => { lat: number; lng: number }
    on: (eventName: string, handler: (event: { lnglat: { lat: number; lng: number } }) => void) => void
    setCenter: (position: [number, number], immediately?: boolean) => void
    setZoom: (zoom: number, immediately?: boolean) => void
  }
  Marker: new (options: Record<string, unknown>) => {
    addTo: (map: unknown) => void
    remove: () => void
  }
  PlaceSearch: new (options?: Record<string, unknown>) => {
    search: (keyword: string, callback: (status: string, result: PlaceSearchResult) => void) => void
  }
  Scale: new (options?: Record<string, unknown>) => unknown
  ToolBar: new (options?: Record<string, unknown>) => unknown
  plugin: (plugins: string[] | string, callback: () => void) => void
}

type PlaceSearchResult = {
  info?: string
  poiList?: {
    pois?: Array<{
      adname?: string
      address?: string
      cityname?: string
      location?: { lat: number; lng: number }
      name?: string
      pname?: string
    }>
  }
}

type MapContext = {
  geocoder?: InstanceType<AMapRuntime['Geocoder']>
  map?: InstanceType<AMapRuntime['Map']>
  marker?: InstanceType<AMapRuntime['Marker']>
  placeSearch?: InstanceType<AMapRuntime['PlaceSearch']>
}

const DEFAULT_CENTER: [number, number] = [108.940174, 34.341568]
const amapKey = import.meta.env.VITE_AMAP_KEY || '72f719d8712f389e3e6dd32ff877efc4'
const amapSecurityJsCode = import.meta.env.VITE_AMAP_SECURITY_JS_CODE || 'b253de7add665203dcec23d746842392'

const message = useMessage()
const { isDark } = toRefsPreferencesStore()
const projectStore = useProjectStore()
const { selectedProjectUid, selectedProjectName, selectedProjectIsGroup } = toRefsProjectStore()
const formRef = ref<FormInst | null>(null)
const form = reactive<ProjectForm>({})
const loading = ref(false)
const saving = ref(false)
const mapLoading = ref(false)
const gatewayLoading = ref(false)
const bindGatewayLoading = ref(false)
const gatewaySaving = ref(false)
const locationKeyword = ref('')
const currentTab = ref('gateway')
const selectedIsGroup = computed({
  get: () => selectedProjectIsGroup.value,
  set: (value: boolean) => {
    projectStore.selectProject(selectedProjectUid.value, selectedProjectName.value, value)
  },
})
const projectGatewayInfo = reactive<{
  gatewayInfo: GatewayInfo
  gatewayOptions: Array<{ label?: string; value?: string }>
  gatewayUid: string
}>({
  gatewayInfo: {},
  gatewayOptions: [],
  gatewayUid: '',
})
const bindGatewayVisible = ref(false)
const bindGatewayForm = reactive<BindGatewayForm>({
  gatewayUidList: [],
  list: [],
  projectUid: '',
})
const remoteConfirmVisible = ref(false)
const pendingRemoteAction = ref('')
const hasProjectGateway = computed(() => Boolean(projectGatewayInfo.gatewayUid))
const mapContext: MapContext = {}
let AMapInstance: AMapRuntime | null = null

const remoteOptions = [
  { label: '网关重启', key: 'restart' },
  { label: '重新拨号', key: 'recall' },
  { label: '重启节点', key: 'restartFlow' },
]

const constructionDateValue = computed<number | null>({
  get: () => dateStringToTimestamp(form.constructionDate),
  set: (value) => {
    form.constructionDate = value ? new Date(value).toISOString() : undefined
  },
})

const operationDateValue = computed<number | null>({
  get: () => dateStringToTimestamp(form.operationDate),
  set: (value) => {
    form.operationDate = value ? new Date(value).toISOString() : undefined
  },
})

function dateStringToTimestamp(value?: string) {
  if (!value) return null
  const timestamp = new Date(value).getTime()
  return Number.isFinite(timestamp) ? timestamp : null
}

async function loadProjectForm(uid: string) {
  loading.value = true
  try {
    const data = await fetchProjectForm(uid)
    Object.keys(form).forEach((key) => delete form[key as keyof ProjectForm])
    Object.assign(form, data)
    locationKeyword.value = data.address || data.name || ''
    await nextTick()
    initMap()
  } finally {
    loading.value = false
  }
}

function resetProjectGatewayInfo() {
  projectGatewayInfo.gatewayInfo = {}
  projectGatewayInfo.gatewayOptions = []
  projectGatewayInfo.gatewayUid = ''
}

async function loadProjectGatewayInfo(projectUid = selectedProjectUid.value) {
  if (!projectUid || selectedIsGroup.value) {
    resetProjectGatewayInfo()
    return
  }
  gatewayLoading.value = true
  try {
    const data = await fetchProjectGatewayInfo(projectUid)
    projectGatewayInfo.gatewayInfo = data.gatewayInfo || {}
    projectGatewayInfo.gatewayOptions = data.gatewayOptions || []
    projectGatewayInfo.gatewayUid = data.gatewayUid || ''
  } finally {
    gatewayLoading.value = false
  }
}

async function updateProjectGateway(gatewayUid: string | null) {
  projectGatewayInfo.gatewayUid = gatewayUid || ''
  if (!projectGatewayInfo.gatewayUid) {
    projectGatewayInfo.gatewayInfo = {}
    return
  }
  gatewayLoading.value = true
  try {
    projectGatewayInfo.gatewayInfo = await fetchGatewayInfo(projectGatewayInfo.gatewayUid)
  } finally {
    gatewayLoading.value = false
  }
}

async function openBindGateway() {
  if (!selectedProjectUid.value || selectedIsGroup.value) return
  bindGatewayVisible.value = true
  bindGatewayLoading.value = true
  bindGatewayForm.gatewayUidList = []
  bindGatewayForm.list = []
  bindGatewayForm.projectUid = selectedProjectUid.value
  try {
    const data = await fetchGatewayOptions()
    bindGatewayForm.gatewayUidList = (data.gatewayUidList || projectGatewayInfo.gatewayOptions.map((item) => String(item.value || '')))
      .filter(Boolean)
    bindGatewayForm.list = data.list || []
  } catch {
    bindGatewayVisible.value = false
    message.error('加载网关列表失败')
  } finally {
    bindGatewayLoading.value = false
  }
}

function updateGatewayBindValue(keys: Array<string | number>, options: Array<GatewayTreeOptionVo | null>) {
  bindGatewayForm.gatewayUidList = (options || [])
    .filter((item): item is GatewayTreeOptionVo => Boolean(item && !item.group))
    .map((item) => String(item.value || ''))
    .filter(Boolean)
}

async function confirmBindGateway() {
  if (!selectedProjectUid.value) return
  gatewaySaving.value = true
  try {
    bindGatewayForm.projectUid = selectedProjectUid.value
    await bindProjectGateway(bindGatewayForm)
    bindGatewayVisible.value = false
    await loadProjectGatewayInfo()
    message.success('网关绑定已更新')
  } finally {
    gatewaySaving.value = false
  }
}

async function confirmUnbindGateway() {
  if (!projectGatewayInfo.gatewayUid) return
  gatewaySaving.value = true
  try {
    await unbindProjectGateway(projectGatewayInfo.gatewayUid)
    await loadProjectGatewayInfo()
    message.success('网关已解除绑定')
  } finally {
    gatewaySaving.value = false
  }
}

async function confirmGatewaySync() {
  if (!projectGatewayInfo.gatewayUid) return
  gatewaySaving.value = true
  try {
    await syncGateway(projectGatewayInfo.gatewayUid)
    await updateProjectGateway(projectGatewayInfo.gatewayUid)
    message.success('网关数据已同步')
  } finally {
    gatewaySaving.value = false
  }
}

function handleRemoteSelect(key: string) {
  if (!projectGatewayInfo.gatewayUid) {
    message.warning('请先选择网关')
    return
  }
  pendingRemoteAction.value = key
  remoteConfirmVisible.value = true
}

async function confirmRemoteAction() {
  if (!projectGatewayInfo.gatewayUid) return
  gatewaySaving.value = true
  try {
    if (pendingRemoteAction.value === 'restart') await rebootGateway(projectGatewayInfo.gatewayUid)
    if (pendingRemoteAction.value === 'recall') await recallGateway(projectGatewayInfo.gatewayUid)
    if (pendingRemoteAction.value === 'restartFlow') await restartGatewayFlows(projectGatewayInfo.gatewayUid)
    remoteConfirmVisible.value = false
    pendingRemoteAction.value = ''
    message.success('远程操作指令已发送')
    await updateProjectGateway(projectGatewayInfo.gatewayUid)
  } finally {
    gatewaySaving.value = false
  }
}

function renderGatewayTreePrefix({ option }: { option: TreeOption }) {
  const gatewayOption = option as GatewayTreeOptionVo
  return h(Icon, {
    icon: gatewayOption.group ? 'ph:folder-open' : 'ph:hard-drives',
    class: gatewayOption.group ? 'tree-prefix-icon text-primary' : 'tree-prefix-icon text-neutral-500',
  })
}

function getStatusType(status?: string) {
  if (status?.includes('online')) return 'success'
  if (status?.includes('offline')) return 'default'
  if (status?.includes('unbind')) return 'error'
  return 'warning'
}

function getStatusText(status?: string) {
  if (status?.includes('online')) return '在线'
  if (status?.includes('offline')) return '离线'
  if (status?.includes('unbind')) return '未绑定'
  return status || '-'
}

function formatRunTime(value?: number | string) {
  const minutes = Number(value)
  if (!Number.isFinite(minutes) || minutes < 0) return '-'
  return `${(minutes / 60).toFixed(1)} 小时`
}

async function initMap() {
  if (!selectedProjectUid.value || selectedIsGroup.value) return
  if (!amapKey) {
    message.warning('请配置有效的高德地图密钥')
    return
  }
  window._AMapSecurityConfig = amapSecurityJsCode ? { securityJsCode: amapSecurityJsCode } : undefined
  mapLoading.value = true
  try {
    AMapInstance = (await AMapLoader.load({
      key: amapKey,
      version: '2.0',
      plugins: ['AMap.PlaceSearch', 'AMap.Geocoder', 'AMap.Marker', 'AMap.ToolBar', 'AMap.Scale'],
    })) as AMapRuntime

    mapContext.map?.destroy()
    const center = getFormCenter()
    mapContext.map = new AMapInstance.Map('projectConfigMap', {
      center,
      resizeEnable: true,
      zoom: form.longitude && form.latitude ? 15 : 11,
    })
    mapContext.map.on('click', (event) => updateLocation(event.lnglat.lng, event.lnglat.lat, true))
    mapContext.map.addControl(new AMapInstance.ToolBar({ position: 'RB' }))
    mapContext.map.addControl(new AMapInstance.Scale({ position: 'RB' }))
    mapContext.geocoder = new AMapInstance.Geocoder({ city: '全国' })
    mapContext.placeSearch = new AMapInstance.PlaceSearch({ city: '', pageSize: 10 })
    drawMarker()
  } catch (error) {
    message.error(`地图加载失败：${error instanceof Error ? error.message : '未知错误'}`)
  } finally {
    mapLoading.value = false
  }
}

function getFormCenter(): [number, number] {
  const lng = Number(form.longitude)
  const lat = Number(form.latitude)
  if (Number.isFinite(lng) && Number.isFinite(lat)) return [lng, lat]
  return DEFAULT_CENTER
}

function drawMarker() {
  if (!AMapInstance || !mapContext.map || !form.longitude || !form.latitude) return
  mapContext.marker?.remove()
  mapContext.marker = new AMapInstance.Marker({
    anchor: 'bottom-center',
    position: [Number(form.longitude), Number(form.latitude)],
  })
  mapContext.marker.addTo(mapContext.map)
}

function updateLocation(lng: number, lat: number, needAddress = false) {
  form.longitude = lng.toFixed(6)
  form.latitude = lat.toFixed(6)
  drawMarker()
  if (!mapContext.map) return
  mapContext.map.setCenter([lng, lat], true)
  if (!needAddress || !mapContext.geocoder) return
  mapContext.geocoder.getAddress([lng, lat], (status, result) => {
    if (status === 'complete' && result.info === 'OK') {
      form.address = result.regeocode?.formattedAddress || form.address
      locationKeyword.value = form.address || ''
    }
  })
}

function locateMapCenter() {
  if (!mapContext.map) return
  const center = mapContext.map.getCenter()
  updateLocation(center.lng, center.lat, true)
  message.success('已使用地图中心点')
}

function searchLocation() {
  const keyword = locationKeyword.value.trim()
  if (!keyword) {
    message.warning('请输入地点关键字')
    return
  }
  if (!mapContext.placeSearch) {
    message.warning('地图搜索服务还未准备好')
    return
  }
  mapLoading.value = true
  mapContext.placeSearch.search(keyword, (status, result) => {
    mapLoading.value = false
    if (status !== 'complete' || result.info !== 'OK') {
      message.error(`搜索失败：${result.info || '未知错误'}`)
      return
    }
    const poi = result.poiList?.pois?.find((item) => item.location)
    if (!poi?.location) {
      message.warning('没有找到可定位的位置')
      return
    }
    const address = poi.address || `${poi.pname || ''}${poi.cityname || ''}${poi.adname || ''}${poi.name || ''}`
    form.address = address
    locationKeyword.value = address
    updateLocation(poi.location.lng, poi.location.lat)
    mapContext.map?.setZoom(16, true)
  })
}

async function submitProject() {
  if (!form.uid) return
  saving.value = true
  try {
    await saveProject(form)
    message.success('项目配置已保存')
    await loadProjectForm(form.uid)
  } finally {
    saving.value = false
  }
}

watch(
  [selectedProjectUid, selectedIsGroup],
  ([projectUid, isGroup]) => {
    if (!projectUid || isGroup) {
      Object.keys(form).forEach((key) => delete form[key as keyof ProjectForm])
      resetProjectGatewayInfo()
      return
    }
    loadProjectForm(projectUid)
    loadProjectGatewayInfo(projectUid)
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  mapContext.map?.destroy()
})
</script>

<template>
  <div
    class="project-config-page"
    :class="{ 'project-config-page--dark': isDark }"
  >
    <ProjectSideTreePanel :dark="isDark" />

    <main class="project-config-content">
      <NTabs
        v-model:value="currentTab"
        type="line"
        animated
        class="project-config-tabs"
      >
        <NTabPane
          name="gateway"
          tab="网关信息"
          display-directive="show"
        >
          <NEmpty
            v-if="!selectedProjectUid"
            class="mt-16"
            description="请选择项目"
          />
          <NEmpty
            v-else-if="selectedIsGroup"
            class="mt-16"
            description="请选择具体项目"
          />
          <NSpin
            v-else
            :show="gatewayLoading"
            class="project-config-spin"
            content-class="project-config-spin-content"
          >
            <NCard
              :bordered="false"
              class="project-config-card"
            >
              <header class="project-config-header project-gateway-header">
                <div class="project-config-title">
                  <Icon
                    icon="ph:hard-drives"
                    class="project-config-title-icon project-config-title-icon--gateway"
                  />
                  <div class="min-w-0">
                    <div class="truncate text-base font-medium">网关信息</div>
                    <div class="truncate text-xs text-neutral-400">{{ selectedProjectName || '请选择项目' }}</div>
                  </div>
                </div>
                <div class="project-gateway-toolbar">
                  <NSelect
                    v-model:value="projectGatewayInfo.gatewayUid"
                    :options="projectGatewayInfo.gatewayOptions"
                    clearable
                    placeholder="请选择已绑定网关"
                    @update:value="updateProjectGateway"
                  />
                  <NButton
                    secondary
                    type="primary"
                    :loading="gatewaySaving"
                    @click="openBindGateway"
                  >
                    绑定网关
                  </NButton>
                  <NPopconfirm
                    :disabled="!hasProjectGateway"
                    @positive-click="confirmUnbindGateway"
                  >
                    <template #trigger>
                      <NButton
                        secondary
                        type="error"
                        :disabled="!hasProjectGateway"
                        :loading="gatewaySaving"
                      >
                        解除绑定
                      </NButton>
                    </template>
                    是否解除当前网关绑定？
                  </NPopconfirm>
                  <NPopconfirm
                    :disabled="!hasProjectGateway"
                    @positive-click="confirmGatewaySync"
                  >
                    <template #trigger>
                      <NButton
                        secondary
                        :disabled="!hasProjectGateway"
                        :loading="gatewaySaving"
                      >
                        数据同步
                      </NButton>
                    </template>
                    是否同步该网关数据？
                  </NPopconfirm>
                  <NDropdown
                    trigger="click"
                    :options="remoteOptions"
                    @select="handleRemoteSelect"
                  >
                    <NButton
                      secondary
                      :disabled="!hasProjectGateway"
                    >
                      远程操作
                    </NButton>
                  </NDropdown>
                </div>
              </header>

              <NEmpty
                v-if="!hasProjectGateway"
                class="mt-16"
                description="当前项目暂无绑定网关"
              />
              <section
                v-else
                class="project-gateway-grid"
              >
                <NCard
                  embedded
                  :bordered="false"
                  title="基础信息"
                  class="project-gateway-panel"
                >
                  <NDescriptions
                    label-placement="left"
                    bordered
                    :column="1"
                  >
                    <NDescriptionsItem label="网关名称">{{ projectGatewayInfo.gatewayInfo.name || '-' }}</NDescriptionsItem>
                    <NDescriptionsItem label="网关序列号">{{ projectGatewayInfo.gatewayInfo.sn || '-' }}</NDescriptionsItem>
                    <NDescriptionsItem label="网关型号">{{ projectGatewayInfo.gatewayInfo.deviceInfo?.model || '-' }}</NDescriptionsItem>
                    <NDescriptionsItem label="网关分组">{{ projectGatewayInfo.gatewayInfo.groupName || '-' }}</NDescriptionsItem>
                    <NDescriptionsItem label="网关在线状态">
                      <NTag
                        round
                        :type="getStatusType(projectGatewayInfo.gatewayInfo.status)"
                      >
                        {{ getStatusText(projectGatewayInfo.gatewayInfo.status) }}
                      </NTag>
                    </NDescriptionsItem>
                    <NDescriptionsItem label="心跳间隔">{{ projectGatewayInfo.gatewayInfo.heartbeatTime || '-' }}</NDescriptionsItem>
                    <NDescriptionsItem label="上报间隔">{{ projectGatewayInfo.gatewayInfo.reportTime || '-' }}</NDescriptionsItem>
                    <NDescriptionsItem label="固件版本">{{ projectGatewayInfo.gatewayInfo.deviceInfo?.version || '-' }}</NDescriptionsItem>
                    <NDescriptionsItem label="运行时长">{{ formatRunTime(projectGatewayInfo.gatewayInfo.totalRunTime) }}</NDescriptionsItem>
                    <NDescriptionsItem
                      v-for="item in projectGatewayInfo.gatewayInfo.comportInfo || []"
                      :key="item.uid || item.name"
                      :label="item.name || '通讯口'"
                    >
                      <NTag
                        round
                        :type="getStatusType(item.status)"
                      >
                        {{ getStatusText(item.status) }}
                      </NTag>
                    </NDescriptionsItem>
                  </NDescriptions>
                </NCard>

                <NCard
                  embedded
                  :bordered="false"
                  title="网络信息"
                  class="project-gateway-panel"
                >
                  <NDescriptions
                    label-placement="left"
                    bordered
                    :column="1"
                  >
                    <NDescriptionsItem label="4G IP 地址">{{ projectGatewayInfo.gatewayInfo.lteInfo?.ip || '-' }}</NDescriptionsItem>
                    <NDescriptionsItem label="4G 信号强度">{{ projectGatewayInfo.gatewayInfo.lteInfo?.signal || '-' }}</NDescriptionsItem>
                    <NDescriptionsItem label="4G SIM卡号">{{ projectGatewayInfo.gatewayInfo.lteInfo?.ccid || '-' }}</NDescriptionsItem>
                    <NDescriptionsItem label="4G IMEI">{{ projectGatewayInfo.gatewayInfo.lteInfo?.imei || '-' }}</NDescriptionsItem>
                    <NDescriptionsItem label="4G 入网类型">{{ projectGatewayInfo.gatewayInfo.lteInfo?.netInfo || '-' }}</NDescriptionsItem>
                    <NDescriptionsItem label="LAN口 IP 地址">{{ projectGatewayInfo.gatewayInfo.lanInfo?.ip || '-' }}</NDescriptionsItem>
                    <NDescriptionsItem label="LAN口 MAC地址">{{ projectGatewayInfo.gatewayInfo.lanInfo?.mac || '-' }}</NDescriptionsItem>
                    <NDescriptionsItem label="LAN口 DHCP">{{ projectGatewayInfo.gatewayInfo.lanInfo?.dhcpEnableName || '-' }}</NDescriptionsItem>
                    <NDescriptionsItem label="WAN口 IP地址">{{ projectGatewayInfo.gatewayInfo.wanInfo?.ip || '-' }}</NDescriptionsItem>
                    <NDescriptionsItem label="WAN口 MAC地址">{{ projectGatewayInfo.gatewayInfo.wanInfo?.mac || '-' }}</NDescriptionsItem>
                    <NDescriptionsItem label="WAN口 工作模式">{{ projectGatewayInfo.gatewayInfo.wanInfo?.modeName || '-' }}</NDescriptionsItem>
                  </NDescriptions>
                </NCard>
              </section>
            </NCard>
          </NSpin>
        </NTabPane>
        <NTabPane
          name="project"
          tab="项目信息"
          display-directive="show"
        >
          <NEmpty
            v-if="!selectedProjectUid"
            class="mt-16"
            description="请选择项目"
          />
          <NEmpty
            v-else-if="selectedIsGroup"
            class="mt-16"
            description="请选择具体项目"
          />
          <NSpin
            v-else
            :show="loading"
            class="project-config-spin"
            content-class="project-config-spin-content"
          >
            <NCard
              :bordered="false"
              class="project-config-card"
            >
              <header class="project-config-header">
                <div class="project-config-title">
                  <Icon
                    icon="ph:factory"
                    class="project-config-title-icon"
                  />
                  <div class="min-w-0">
                    <div class="truncate text-base font-medium">{{ form.name || selectedProjectName }}</div>
                    <div class="truncate text-xs text-neutral-400">{{ form.address || '未设置项目地址' }}</div>
                  </div>
                </div>
                <div class="project-config-location-bar">
                  <NInput
                    v-model:value="locationKeyword"
                    clearable
                    placeholder="输入地点关键字搜索定位"
                    @keyup.enter="searchLocation"
                  />
                  <NButton
                    secondary
                    type="primary"
                    :loading="mapLoading"
                    @click="searchLocation"
                  >
                    定位
                  </NButton>
                  <NButton
                    secondary
                    @click="locateMapCenter"
                  >
                    取中心点
                  </NButton>
                  <NButton
                    type="primary"
                    :loading="saving"
                    @click="submitProject"
                  >
                    保存
                  </NButton>
                </div>
              </header>

              <section class="project-config-main">
                <NCard
                  embedded
                  :bordered="false"
                  class="project-info-panel"
                >
                  <NForm
                    ref="formRef"
                    :model="form"
                    label-placement="top"
                    :show-feedback="false"
                  >
                    <div class="project-form-grid">
                      <NFormItem label="项目名称">
                        <NInput
                          v-model:value="form.name"
                          clearable
                        />
                      </NFormItem>
                      <NFormItem label="设计方量">
                        <NInputNumber
                          v-model:value="form.designCapacity"
                          clearable
                          class="w-full"
                          :min="0"
                          placeholder="m3/d"
                        />
                      </NFormItem>
                      <NFormItem label="处理工艺">
                        <NInput
                          v-model:value="form.treatmentProcess"
                          clearable
                          placeholder="如 A/O、A2/O、MBR"
                        />
                      </NFormItem>
                      <NFormItem label="建设日期">
                        <NDatePicker
                          v-model:value="constructionDateValue"
                          clearable
                          class="w-full"
                          type="date"
                        />
                      </NFormItem>
                      <NFormItem label="投运日期">
                        <NDatePicker
                          v-model:value="operationDateValue"
                          clearable
                          class="w-full"
                          type="date"
                        />
                      </NFormItem>
                      <NFormItem label="创建日期">
                        <NInput
                          :value="form.createTime || '-'"
                          readonly
                        />
                      </NFormItem>
                    </div>
                    <NFormItem label="项目地址">
                      <NInput
                        v-model:value="form.address"
                        clearable
                        placeholder="地图点击或搜索后自动回填，也可手动编辑"
                      />
                    </NFormItem>
                    <div class="project-form-grid">
                      <NFormItem label="经度">
                        <NInput
                          v-model:value="form.longitude"
                          clearable
                        />
                      </NFormItem>
                      <NFormItem label="纬度">
                        <NInput
                          v-model:value="form.latitude"
                          clearable
                        />
                      </NFormItem>
                    </div>
                    <NFormItem label="备注">
                      <NInput
                        v-model:value="form.remark"
                        clearable
                        type="textarea"
                        placeholder="补充工艺说明、站点情况等"
                      />
                    </NFormItem>
                  </NForm>
                </NCard>

                <NCard
                  embedded
                  :bordered="false"
                  class="project-map-panel"
                >
                  <template #header>
                    <NSpace
                      align="center"
                      justify="space-between"
                    >
                      <span>项目位置</span>
                      <span class="text-xs text-neutral-400">点击地图可选择经纬度</span>
                    </NSpace>
                  </template>
                  <NSpin
                    :show="mapLoading"
                    class="project-map-spin"
                    content-class="project-map-spin-content"
                  >
                    <div id="projectConfigMap" />
                  </NSpin>
                </NCard>
              </section>
            </NCard>
          </NSpin>
        </NTabPane>
      </NTabs>
    </main>

    <NModal
      v-model:show="bindGatewayVisible"
      preset="card"
      title="绑定网关"
      class="project-bind-gateway-modal"
      :bordered="false"
      :mask-closable="false"
    >
      <NSpin :show="bindGatewayLoading">
        <NScrollbar style="max-height: 500px">
          <NTree
            :data="bindGatewayForm.list || []"
            key-field="value"
            label-field="label"
            block-line
            block-node
            cascade
            checkable
            check-on-click
            check-strategy="child"
            default-expand-all
            :checked-keys="bindGatewayForm.gatewayUidList || []"
            :render-prefix="renderGatewayTreePrefix"
            @update:checked-keys="updateGatewayBindValue"
          />
        </NScrollbar>
      </NSpin>
      <template #footer>
        <div class="project-modal-footer">
          <NButton
            type="primary"
            :disabled="bindGatewayLoading"
            :loading="gatewaySaving"
            @click="confirmBindGateway"
          >
            确定
          </NButton>
        </div>
      </template>
    </NModal>

    <NModal
      v-model:show="remoteConfirmVisible"
      preset="dialog"
      type="warning"
      title="远程操作"
      content="是否确定执行该远程操作？"
      positive-text="确定"
      negative-text="取消"
      :positive-button-props="{ loading: gatewaySaving }"
      @positive-click="confirmRemoteAction"
    />
  </div>
</template>

<style scoped>
.project-config-page {
  display: grid;
  grid-template-columns: 300px minmax(0, 1fr);
  gap: 12px;
  height: 100%;
  min-height: 0;
  max-height: 100%;
  padding: 12px;
  overflow: hidden;
  background: rgb(250, 250, 250);
  box-sizing: border-box;
}

.project-config-page--dark {
  background: rgb(23, 23, 23);
}

.project-config-content {
  display: flex;
  min-height: 0;
  overflow: hidden;
  flex-direction: column;
  border-radius: 8px;
  background: rgb(255, 255, 255);
  box-shadow: 0 8px 28px rgba(15, 23, 42, 0.06);
}

.project-config-tabs {
  display: flex;
  min-height: 0;
  flex: 1 1 auto;
  flex-direction: column;
}

.project-config-tabs :deep(.n-tabs-nav) {
  flex: 0 0 auto;
  padding: 0 12px;
}

.project-config-tabs :deep(.n-tabs-pane-wrapper),
.project-config-tabs :deep(.n-tab-pane) {
  min-height: 0;
  flex: 1 1 auto;
  height: 100%;
}

.project-config-spin,
.project-config-spin :deep(.n-spin-container),
.project-config-spin :deep(.n-spin-content),
.project-config-spin :deep(.project-config-spin-content) {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.project-config-card {
  height: 100%;
  overflow: hidden;
}

.project-config-card :deep(.n-card__content),
.project-config-card :deep(.n-card-content) {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  min-height: 0;
  padding: 12px;
}

.project-config-header {
  flex: 0 0 auto;
  display: grid;
  grid-template-columns: minmax(220px, 1fr) minmax(420px, 1.3fr);
  gap: 12px;
  align-items: center;
}

.project-config-title {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 12px;
}

.project-config-title-icon {
  box-sizing: border-box;
  width: 38px;
  height: 38px;
  padding: 8px;
  border-radius: 8px;
  background: rgba(14, 165, 233, 0.12);
  color: rgb(2, 132, 199);
}

.project-config-title-icon--gateway {
  background: rgba(20, 184, 166, 0.12);
  color: rgb(13, 148, 136);
}

.project-config-location-bar {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto auto;
  gap: 8px;
  align-items: center;
}

.project-gateway-header {
  grid-template-columns: minmax(220px, 0.8fr) minmax(520px, 1.5fr);
}

.project-gateway-toolbar {
  display: grid;
  grid-template-columns: minmax(160px, 1fr) repeat(4, max-content);
  gap: 8px;
  align-items: center;
}

.project-config-main {
  min-height: 0;
  flex: 1 1 auto;
  display: grid;
  grid-template-columns: minmax(360px, 0.9fr) minmax(420px, 1.1fr);
  gap: 12px;
  overflow: hidden;
}

.project-info-panel,
.project-map-panel {
  min-height: 0;
  overflow: hidden;
}

.project-info-panel :deep(.n-card__content),
.project-info-panel :deep(.n-card-content) {
  height: 100%;
  overflow: auto;
  padding: 16px;
}

.project-form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.project-map-panel :deep(.n-card__content),
.project-map-panel :deep(.n-card-content) {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  padding: 0;
}

.project-gateway-grid {
  min-height: 0;
  flex: 1 1 auto;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  overflow: hidden;
}

.project-gateway-panel {
  min-height: 0;
  overflow: hidden;
}

.project-gateway-panel :deep(.n-card__content),
.project-gateway-panel :deep(.n-card-content) {
  height: 100%;
  overflow: auto;
  padding: 16px;
}

.project-bind-gateway-modal {
  width: min(820px, calc(100vw - 32px));
}

.project-bind-gateway-modal :deep(.n-card__content),
.project-bind-gateway-modal :deep(.n-card-content) {
  max-height: 520px;
  overflow: auto;
}

.project-modal-footer {
  display: flex;
  justify-content: flex-end;
}

.project-map-spin,
.project-map-spin :deep(.n-spin-container),
.project-map-spin :deep(.n-spin-content),
.project-map-spin :deep(.project-map-spin-content) {
  flex: 1 1 auto;
  height: 100%;
  min-height: 0;
}

#projectConfigMap {
  width: 100%;
  height: 100%;
  min-height: 420px;
}

.tree-prefix-icon {
  display: inline-block;
  width: 16px;
  height: 16px;
}

:deep(.project-status-dot) {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 999px;
  vertical-align: middle;
}

:deep(.project-status-dot.online) {
  background: #10b981;
  box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.16);
}

:deep(.project-status-dot.offline) {
  background: #a3a3a3;
  box-shadow: 0 0 0 3px rgba(115, 115, 115, 0.14);
}

.project-config-page--dark .project-config-content {
  background: rgb(38, 38, 38);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.24);
}

@media (max-width: 900px) {
  .project-config-header,
  .project-config-main,
  .project-gateway-grid {
    grid-template-columns: 1fr;
  }

  .project-gateway-toolbar {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 760px) {
  .project-config-page {
    grid-template-columns: 1fr;
    overflow: auto;
  }

  .project-config-location-bar,
  .project-form-grid {
    grid-template-columns: 1fr;
  }
}
</style>
