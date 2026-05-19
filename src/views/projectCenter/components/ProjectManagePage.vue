<script setup lang="ts">
import type { AutoCompleteOption, DataTableColumns, FormInst, FormRules } from 'naive-ui'
import AMapLoader from '@amap/amap-jsapi-loader'
import { Icon } from '@iconify/vue'
import {
  NAutoComplete,
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NEllipsis,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NModal,
  NPagination,
  NPopconfirm,
  NProgress,
  NSelect,
  NSpace,
  NSpin,
  NStatistic,
  NTag,
  NText,
  NTreeSelect,
  useMessage,
} from 'naive-ui'
import { computed, h, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'

import {
  deleteProjectCenterProject,
  fetchProjectCenterProjectForm,
  fetchProjectCenterProjects,
  saveProjectCenterProject,
  type ProjectCenterProjectForm,
  type ProjectCenterProjectQuery,
  type ProjectCenterProjectVo,
} from '@/api'
import { toRefsPreferencesStore } from '@/stores'
import type { OptionVo, PageVo } from '@/api/systemUser'

declare global {
  interface Window {
    _AMapSecurityConfig?: {
      securityJsCode?: string
    }
  }
}

type PlaceSearchResult = {
  info?: string
  poiList?: {
    pois?: Array<{
      address?: string
      adname?: string
      cityname?: string
      location?: { lat: number; lng: number }
      name?: string
      pname?: string
    }>
  }
}

type AddressOption = {
  address: string
  label: string
  location?: { lat: number; lng: number }
  value: string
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
}

defineOptions({
  name: 'ProjectCenterProjectManagePage',
})

const DEFAULT_CENTER: [number, number] = [108.940174, 34.341568]
const amapKey = import.meta.env.VITE_AMAP_KEY || '72f719d8712f389e3e6dd32ff877efc4'
const amapSecurityJsCode = import.meta.env.VITE_AMAP_SECURITY_JS_CODE || 'b253de7add665203dcec23d746842392'
const message = useMessage()
const { isDark } = toRefsPreferencesStore()

const loading = reactive({
  form: false,
  map: false,
  save: false,
  table: false,
})

const query = reactive<ProjectCenterProjectQuery>({
  currentPage: 1,
  pageSize: 10,
  name: '',
  type: null,
})

const pageData = reactive<PageVo<ProjectCenterProjectVo, { typeOptions?: OptionVo[] }>>({
  count: 0,
  currentPage: 1,
  extraData: {},
  list: [],
  pageSize: 10,
})

const formVisible = ref(false)
const formRef = ref<FormInst | null>(null)
const modalMode = ref<'create' | 'edit' | 'child'>('create')
const mapContainerId = 'project-center-form-map'
let AMapInstance: AMapRuntime | null = null
let addressSearchTimer: ReturnType<typeof setTimeout> | null = null
const addressSearching = ref(false)
const addressSuggestionList = ref<AddressOption[]>([])
const mapContext: {
  geocoder?: InstanceType<AMapRuntime['Geocoder']>
  map?: InstanceType<AMapRuntime['Map']>
  marker?: InstanceType<AMapRuntime['Marker']>
  placeSearch?: InstanceType<AMapRuntime['PlaceSearch']>
} = {}

const typeLabelMap = computed(() =>
  Object.fromEntries(
    (pageData.extraData.typeOptions || []).map((item: OptionVo) => [String(item.value || ''), item.label || '-']),
  ),
)

const summary = computed(() => {
  const flat = flattenProjects(pageData.list)
  const activeProjects = flat.filter((item: ProjectCenterProjectVo) => Number(item.process || 0) > 0).length
  const avgProgress = flat.length
    ? Math.round(
        flat.reduce((total: number, item: ProjectCenterProjectVo) => total + Number(item.process || 0), 0) / flat.length,
      )
    : 0

  return {
    activeProjects,
    avgProgress,
    total: flat.length,
    types: new Set(flat.map((item: ProjectCenterProjectVo) => item.type).filter(Boolean)).size,
  }
})

const addressOptions = computed<AutoCompleteOption[]>(() =>
  addressSuggestionList.value.map((item) => ({
    label: `${item.label}${item.address && item.address !== item.label ? ` (${item.address})` : ''}`,
    value: item.value,
  })),
)

const formData = ref<ProjectCenterProjectForm>(createForm())

const rules: FormRules = {
  name: {
    required: true,
    message: '请输入项目名称',
    trigger: ['input', 'blur'],
  },
  type: {
    required: true,
    message: '请选择项目类型',
    trigger: ['change', 'blur'],
  },
}

const parentOptions = computed<OptionVo[]>(() => buildProjectTreeOptions(pageData.list))
const tableActionStyle = {
  alignItems: 'center',
  display: 'inline-flex',
  gap: '14px',
  justifyContent: 'flex-start',
}

const columns = computed<DataTableColumns<ProjectCenterProjectVo>>(() => [
  {
    title: '项目名称',
    key: 'name',
    tree: true,
    minWidth: 420,
    ellipsis: {
      tooltip: true,
    },
    render: (row) =>
      h('div', { class: 'project-manage-name-cell' }, [
        h(
          NEllipsis,
          {
            class: 'project-manage-name-text font-medium',
            tooltip: true,
          },
          { default: () => row.name || '-' },
        ),
      ]),
  },
  {
    title: '类型',
    key: 'type',
    minWidth: 120,
    render: (row) => h(NTag, { size: 'small', round: true }, { default: () => row.typeName || typeLabelMap.value[row.type || ''] || '-' }),
  },
  {
    title: '进度',
    key: 'process',
    minWidth: 160,
    render: (row) =>
      row.type === 'operation_project'
        ? h(NTag, { type: 'info', size: 'small', round: true }, { default: () => '运维中' })
        : h(NProgress, {
            percentage: Math.max(0, Math.min(100, Number(row.process || 0))),
            height: 14,
            indicatorPlacement: 'inside',
            processing: Number(row.process || 0) < 100,
          }),
  },
  {
    title: '计划周期',
    key: 'period',
    minWidth: 190,
    ellipsis: { tooltip: true },
    render: (row) => formatPeriodLabel(row.startTime, row.endTime),
  },
  {
    title: '位置',
    key: 'address',
    minWidth: 180,
    ellipsis: { tooltip: true },
    render: (row) => row.address || '-',
  },
  {
    title: '子项目',
    key: 'childrenCount',
    width: 96,
    align: 'center',
    render: (row) => String(row.children?.length || 0),
  },
  {
    title: '操作',
    key: 'actions',
    width: 220,
    fixed: 'right',
    render: (row) =>
      h('div', { class: 'table-actions', style: tableActionStyle }, [
        h(
          NButton,
          {
            text: true,
            type: 'primary',
            onClick: () => openChildModal(row),
          },
          { default: () => '新增子项目' },
        ),
        h(
          NButton,
          {
            text: true,
            onClick: () => openEditModal(row.uid || ''),
          },
          { default: () => '编辑' },
        ),
        h(
          NPopconfirm,
          {
            onPositiveClick: () => handleDelete(row.uid || ''),
          },
          {
            trigger: () =>
              h(
                NButton,
                {
                  text: true,
                  type: 'error',
                },
                { default: () => '删除' },
              ),
            default: () => '确定删除该项目吗？',
          },
        ),
      ]),
  },
])

function createForm(): ProjectCenterProjectForm {
  return {
    address: '',
    children: [],
    description: '',
    endTimestamp: null,
    latitude: '',
    longitude: '',
    name: '',
    operationFormList: [],
    parentUid: '',
    process: 0,
    startTimestamp: null,
    type: '',
    typeOptions: [],
  }
}

function flattenProjects(list: ProjectCenterProjectVo[]): ProjectCenterProjectVo[] {
  return list.flatMap((item) => [item, ...flattenProjects(item.children || [])])
}

function formatDateLabel(value?: string | null) {
  if (!value) return '-'
  return value.slice(0, 10)
}

function formatPeriodLabel(startTime?: string | null, endTime?: string | null) {
  return `${formatDateLabel(startTime)} 至 ${formatDateLabel(endTime)}`
}

function buildProjectTreeOptions(list: ProjectCenterProjectVo[]): OptionVo[] {
  return list.map((item) => ({
    label: item.name || '-',
    value: item.uid || '',
    ...(item.children?.length ? { children: buildProjectTreeOptions(item.children) } : {}),
  }))
}

function getFormCenter(): [number, number] {
  const lng = Number(formData.value.longitude)
  const lat = Number(formData.value.latitude)
  if (Number.isFinite(lng) && Number.isFinite(lat)) return [lng, lat]
  return DEFAULT_CENTER
}

function destroyProjectMap() {
  if (addressSearchTimer) {
    clearTimeout(addressSearchTimer)
    addressSearchTimer = null
  }
  mapContext.marker?.remove()
  mapContext.marker = undefined
  mapContext.map?.destroy()
  mapContext.map = undefined
  mapContext.geocoder = undefined
  mapContext.placeSearch = undefined
}

function drawProjectMarker() {
  if (!AMapInstance || !mapContext.map) return
  const lng = Number(formData.value.longitude)
  const lat = Number(formData.value.latitude)
  mapContext.marker?.remove()
  mapContext.marker = undefined
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return
  mapContext.marker = new AMapInstance.Marker({
    anchor: 'bottom-center',
    position: [lng, lat],
  })
  mapContext.marker.addTo(mapContext.map)
}

function updateProjectLocation(lng: number, lat: number, needAddress = false) {
  formData.value.longitude = lng.toFixed(6)
  formData.value.latitude = lat.toFixed(6)
  drawProjectMarker()
  mapContext.map?.setCenter([lng, lat], true)
  mapContext.map?.setZoom(15, true)
  if (!needAddress || !mapContext.geocoder) return
  mapContext.geocoder.getAddress([lng, lat], (status, result) => {
    if (status === 'complete' && result.info === 'OK') {
      formData.value.address = result.regeocode?.formattedAddress || formData.value.address
    }
  })
}

async function initProjectMap() {
  if (!formVisible.value) return
  const container = document.getElementById(mapContainerId)
  if (!container) return
  if (!amapKey) {
    message.warning('请配置有效的高德地图密钥')
    return
  }
  window._AMapSecurityConfig = amapSecurityJsCode ? { securityJsCode: amapSecurityJsCode } : undefined
  loading.map = true
  try {
    AMapInstance = (await AMapLoader.load({
      key: amapKey,
      version: '2.0',
      plugins: ['AMap.PlaceSearch', 'AMap.Geocoder', 'AMap.Marker', 'AMap.ToolBar', 'AMap.Scale'],
    })) as AMapRuntime
    destroyProjectMap()
    mapContext.map = new AMapInstance.Map(mapContainerId, {
      center: getFormCenter(),
      resizeEnable: true,
      zoom: formData.value.longitude && formData.value.latitude ? 15 : 11,
    })
    mapContext.map.on('click', (event) => updateProjectLocation(event.lnglat.lng, event.lnglat.lat, true))
    mapContext.map.addControl(new AMapInstance.ToolBar({ position: 'RB' }))
    mapContext.map.addControl(new AMapInstance.Scale({ position: 'RB' }))
    mapContext.geocoder = new AMapInstance.Geocoder({ city: '全国' })
    mapContext.placeSearch = new AMapInstance.PlaceSearch({ city: '', pageSize: 10 })
    drawProjectMarker()
  } catch (error) {
    message.error(`地图加载失败：${error instanceof Error ? error.message : '未知错误'}`)
  } finally {
    loading.map = false
  }
}

function buildAddressOptions(result: PlaceSearchResult) {
  return (result.poiList?.pois || [])
    .filter((poi) => poi.location)
    .map((poi) => ({
      value: poi.name || '',
      label: poi.name || poi.address || '',
      address: poi.address || `${poi.pname || ''}${poi.cityname || ''}${poi.adname || ''}`,
      location: poi.location,
    }))
    .filter((option) => option.value)
}

function handleAddressSearch(value: string) {
  formData.value.address = value
  addressSuggestionList.value = []
  if (addressSearchTimer) clearTimeout(addressSearchTimer)
  if (!value.trim()) {
    addressSearching.value = false
    return
  }
  addressSearchTimer = setTimeout(() => {
    if (!mapContext.placeSearch) {
      addressSearching.value = false
      return
    }
    addressSearching.value = true
    mapContext.placeSearch.search(value.trim(), (status, result) => {
      addressSearching.value = false
      if (status !== 'complete' || result.info !== 'OK') {
        addressSuggestionList.value = []
        return
      }
      addressSuggestionList.value = buildAddressOptions(result)
    })
  }, 300)
}

function handleAddressSelect(value: string) {
  const option = addressSuggestionList.value.find((item) => item.value === value)
  formData.value.address = option?.address || value
  addressSuggestionList.value = []
  if (!option?.location) return
  updateProjectLocation(option.location.lng, option.location.lat)
}

async function loadProjects() {
  loading.table = true
  try {
    const response = await fetchProjectCenterProjects(query)
    pageData.count = response.count || 0
    pageData.currentPage = response.currentPage || query.currentPage
    pageData.pageSize = response.pageSize || query.pageSize
    pageData.list = response.list || []
    pageData.extraData = response.extraData || {}
  } finally {
    loading.table = false
  }
}

function searchProjects() {
  query.currentPage = 1
  loadProjects()
}

function resetProjects() {
  query.currentPage = 1
  query.pageSize = 10
  query.name = ''
  query.type = null
  loadProjects()
}

function handlePageChange(page: number) {
  query.currentPage = page
  loadProjects()
}

function handlePageSizeChange(pageSize: number) {
  query.pageSize = pageSize
  query.currentPage = 1
  loadProjects()
}

async function openCreateModal() {
  modalMode.value = 'create'
  formVisible.value = true
  loading.form = true
  try {
    const response = await fetchProjectCenterProjectForm()
    formData.value = {
      ...createForm(),
      ...response,
      typeOptions: response.typeOptions || pageData.extraData.typeOptions || [],
      children: [],
      operationFormList: [],
      parentUid: '',
      process: response.process ?? 0,
      startTimestamp: response.startTimestamp ?? null,
      endTimestamp: response.endTimestamp ?? null,
    }
  } finally {
    loading.form = false
  }
}

async function openEditModal(uid: string) {
  if (!uid) return
  modalMode.value = 'edit'
  formVisible.value = true
  loading.form = true
  try {
    const response = await fetchProjectCenterProjectForm(uid)
    formData.value = {
      ...createForm(),
      ...response,
      typeOptions: response.typeOptions || pageData.extraData.typeOptions || [],
      children: response.children || [],
      operationFormList: response.operationFormList || [],
      process: response.process ?? 0,
      startTimestamp: response.startTimestamp ?? null,
      endTimestamp: response.endTimestamp ?? null,
    }
  } finally {
    loading.form = false
  }
}

async function openChildModal(parent: ProjectCenterProjectVo) {
  modalMode.value = 'child'
  formVisible.value = true
  loading.form = true
  try {
    const response = await fetchProjectCenterProjectForm()
    formData.value = {
      ...createForm(),
      ...response,
      typeOptions: response.typeOptions || pageData.extraData.typeOptions || [],
      parentUid: parent.uid || '',
      process: 0,
      startTimestamp: parent.startTimestamp ?? null,
      endTimestamp: parent.endTimestamp ?? null,
    }
  } finally {
    loading.form = false
  }
}

async function submitForm() {
  await formRef.value?.validate()
  loading.save = true
  try {
    await saveProjectCenterProject({
      ...formData.value,
      process: Number(formData.value.process || 0),
    })
    formVisible.value = false
    message.success(formData.value.uid ? '项目已更新' : '项目已创建')
    await loadProjects()
  } finally {
    loading.save = false
  }
}

async function handleDelete(uid: string) {
  if (!uid) return
  await deleteProjectCenterProject(uid)
  message.success('项目已删除')
  await loadProjects()
}

onMounted(() => {
  loadProjects()
})

watch(formVisible, async (visible) => {
  if (visible) {
    await nextTick()
    initProjectMap()
    return
  }
  addressSuggestionList.value = []
  addressSearching.value = false
  destroyProjectMap()
})

watch(
  () => [formData.value.longitude, formData.value.latitude] as const,
  ([longitude, latitude]) => {
    if (!mapContext.map) return
    const lng = Number(longitude)
    const lat = Number(latitude)
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
      mapContext.marker?.remove()
      mapContext.marker = undefined
      return
    }
    drawProjectMarker()
    mapContext.map.setCenter([lng, lat], true)
  },
)

onBeforeUnmount(() => {
  destroyProjectMap()
})
</script>

<template>
  <div
    class="project-center-page"
    :class="{ 'project-center-page--dark': isDark }"
  >
    <main class="project-center-content">
      <header class="project-center-header">
        <div class="project-center-title">
          <Icon
            icon="ph:kanban"
            class="project-center-title-icon"
          />
          <div>
            <div class="text-base font-medium">项目管理</div>
            <div class="text-xs text-neutral-400">项目台账、层级结构与计划周期维护</div>
          </div>
        </div>
        <NButton
          type="primary"
          @click="openCreateModal"
        >
          新增项目
        </NButton>
      </header>

      <section class="project-center-summary">
        <NCard :bordered="false">
          <NStatistic label="项目总数" :value="summary.total" />
        </NCard>
        <NCard :bordered="false">
          <NStatistic label="项目类型" :value="summary.types" />
        </NCard>
        <NCard :bordered="false">
          <NStatistic label="活跃项目" :value="summary.activeProjects" />
        </NCard>
        <NCard :bordered="false">
          <NStatistic label="平均进度" :value="summary.avgProgress">
            <template #suffix>%</template>
          </NStatistic>
        </NCard>
      </section>

      <NCard
        :bordered="false"
        class="project-center-card"
      >
        <NForm
          :model="query"
          label-placement="left"
          class="project-center-query-form"
        >
          <NGrid
            :cols="4"
            :x-gap="12"
            :y-gap="12"
          >
            <NGi>
              <NFormItem label="项目名称">
                <NInput
                  v-model:value="query.name"
                  clearable
                  placeholder="请输入项目名称"
                  @keyup.enter="searchProjects"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="项目类型">
                <NSelect
                  v-model:value="query.type"
                  clearable
                  placeholder="请选择类型"
                  :options="pageData.extraData.typeOptions || []"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem>
                <div class="project-center-query-actions">
                  <NButton
                    type="primary"
                    secondary
                    @click="searchProjects"
                  >
                    搜索
                  </NButton>
                  <NButton
                    secondary
                    @click="resetProjects"
                  >
                    重置
                  </NButton>
                </div>
              </NFormItem>
            </NGi>
          </NGrid>
        </NForm>

        <div class="project-center-table-wrap">
          <NEmpty
            v-if="!pageData.list.length && !loading.table"
            description="暂无项目数据"
            class="mt-10"
          />
          <NDataTable
            v-else
            flex-height
            remote
            default-expand-all
            class="project-center-table"
            :columns="columns"
            :data="pageData.list"
            :loading="loading.table"
            :pagination="false"
            :row-key="(row) => row.uid || ''"
            :children-key="'children'"
            :scroll-x="1500"
            size="small"
          />
        </div>

        <footer class="project-center-footer">
          <NPagination
            v-model:page="query.currentPage"
            v-model:page-size="query.pageSize"
            show-size-picker
            :item-count="pageData.count"
            :page-sizes="[10, 20, 50]"
            @update:page="handlePageChange"
            @update:page-size="handlePageSizeChange"
          />
        </footer>
      </NCard>
    </main>

    <NModal
      v-model:show="formVisible"
      preset="card"
      :title="modalMode === 'edit' ? '编辑项目' : modalMode === 'child' ? '新增子项目' : '新增项目'"
      class="project-center-modal"
      :bordered="false"
      :mask-closable="false"
    >
      <NForm
        ref="formRef"
        :model="formData"
        :rules="rules"
        label-placement="top"
      >
        <NGrid
          :cols="2"
          :x-gap="12"
          :y-gap="4"
        >
          <NGi>
            <NFormItem label="项目名称" path="name">
              <NInput v-model:value="formData.name" placeholder="请输入项目名称" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="项目类型" path="type">
              <NSelect
                v-model:value="formData.type"
                placeholder="请选择项目类型"
                :options="formData.typeOptions || pageData.extraData.typeOptions || []"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="所属项目">
              <NTreeSelect
                v-model:value="formData.parentUid"
                clearable
                placeholder="选填，作为子项目挂载"
                key-field="value"
                label-field="label"
                children-field="children"
                :options="parentOptions"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="项目进度">
              <NInputNumber
                v-model:value="formData.process"
                class="w-full"
                :min="0"
                :max="100"
                :precision="0"
                placeholder="0-100"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="开工时间">
              <NDatePicker
                v-model:value="formData.startTimestamp"
                class="w-full"
                type="date"
                clearable
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="完工时间">
              <NDatePicker
                v-model:value="formData.endTimestamp"
                class="w-full"
                type="date"
                clearable
              />
            </NFormItem>
          </NGi>
          <NGi :span="2">
            <NFormItem label="项目地址">
              <NAutoComplete
                v-model:value="formData.address"
                :options="addressOptions"
                :loading="addressSearching"
                clearable
                class="w-full"
                placeholder="输入城市或地点关键字搜索"
                @update:value="handleAddressSearch"
                @select="handleAddressSelect"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="经度">
              <NInput v-model:value="formData.longitude" placeholder="请输入经度" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="纬度">
              <NInput v-model:value="formData.latitude" placeholder="请输入纬度" />
            </NFormItem>
          </NGi>
          <NGi :span="2">
            <NFormItem label="地图选点">
              <NCard embedded :bordered="false" class="project-form-map-card">
                <template #header>
                  <NSpace align="center" justify="space-between">
                    <span>项目位置</span>
                    <span class="project-form-map-hint">点击地图可回填地址和经纬度</span>
                  </NSpace>
                </template>
                <NSpin :show="loading.map" class="project-form-map-spin">
                  <div :id="mapContainerId" class="project-form-map" />
                </NSpin>
              </NCard>
            </NFormItem>
          </NGi>
          <NGi :span="2">
            <NFormItem label="项目说明">
              <NInput
                v-model:value="formData.description"
                type="textarea"
                :rows="4"
                placeholder="请输入项目说明"
              />
            </NFormItem>
          </NGi>
        </NGrid>
      </NForm>

      <template #footer>
        <div class="project-center-modal-footer">
          <NButton @click="formVisible = false">取消</NButton>
          <NButton
            type="primary"
            :loading="loading.save"
            @click="submitForm"
          >
            保存
          </NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.project-center-page {
  height: 100%;
  min-height: 0;
  padding: 12px;
  box-sizing: border-box;
  background: rgb(250, 250, 250);
}

.project-center-page--dark {
  background: rgb(23, 23, 23);
}

.project-center-content {
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  gap: 12px;
}

.project-center-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  border-radius: 8px;
  padding: 14px 16px;
  background: rgb(255, 255, 255);
  box-shadow: 0 8px 28px rgba(15, 23, 42, 0.06);
}

.project-center-title {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 12px;
}

.project-center-title-icon {
  width: 38px;
  height: 38px;
  padding: 8px;
  border-radius: 8px;
  background: rgba(59, 130, 246, 0.12);
  color: rgb(37, 99, 235);
}

.project-center-summary {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.project-center-summary :deep(.n-card__content),
.project-center-summary :deep(.n-card-content) {
  padding: 14px 16px;
}

.project-center-card {
  display: flex;
  min-height: 0;
  flex: 1 1 auto;
  border-radius: 8px;
  box-shadow: 0 8px 28px rgba(15, 23, 42, 0.06);
}

.project-center-card :deep(.n-card__content),
.project-center-card :deep(.n-card-content) {
  display: flex;
  min-height: 0;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 12px;
  padding: 12px;
}

.project-center-query-form {
  flex: 0 0 auto;
}

.project-center-query-actions {
  display: flex;
  gap: 12px;
}

.project-center-table-wrap {
  flex: 1 1 auto;
  min-height: 0;
}

.project-center-table {
  height: 100%;
}

.project-center-footer {
  display: flex;
  justify-content: flex-end;
}

.project-manage-name-cell {
  display: flex;
  align-items: center;
  min-height: 42px;
  min-width: 0;
  width: 100%;
  overflow: hidden;
  justify-content: flex-start;
  gap: 8px;
}

.project-manage-name-text {
  display: block;
  min-width: 0;
  width: 100%;
  max-width: 100%;
}

.project-manage-name-meta {
  flex: 0 0 auto;
  font-size: 12px;
  white-space: nowrap;
}

.table-actions :deep(.n-button) {
  padding: 0;
}

.project-center-table :deep(.n-data-table-td__content) {
  min-height: 42px;
}

.project-center-table :deep(.n-data-table-expand-trigger) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-right: 6px;
}

.project-center-modal {
  width: min(760px, calc(100vw - 32px));
}

.project-form-map-card {
  width: 100%;
}

.project-form-map-hint {
  font-size: 12px;
  color: rgb(115, 115, 115);
}

.project-form-map-spin {
  width: 100%;
}

.project-form-map {
  width: 100%;
  height: 280px;
  overflow: hidden;
  border-radius: 8px;
  background: rgb(245, 245, 245);
}

.project-center-modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

:global(.dark) .project-center-header,
:global(.dark) .project-center-card,
:global(.dark) .project-center-summary .n-card {
  background: rgb(38, 38, 38);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.26);
}

@media (max-width: 1100px) {
  .project-center-summary {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 768px) {
  .project-center-header {
    flex-direction: column;
    align-items: stretch;
  }

  .project-center-summary {
    grid-template-columns: 1fr;
  }
}
</style>
