<script setup lang="ts">
import type { DataTableColumns } from 'naive-ui'
import { Icon } from '@iconify/vue'
import {
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NInput,
  NSelect,
  NPagination,
  NSpace,
  NSpin,
  useMessage,
} from 'naive-ui'
import { computed, h, onActivated, onBeforeUnmount, onDeactivated, reactive, ref, watch } from 'vue'

import ProjectSideTreePanel from '@/components/business/ProjectSideTreePanel.vue'
import { fetchProjectVariables, fetchVariableCache, writeVariable } from '@/api'
import type { Gateway, ProjectVarQuery, ProjectVarQueryData, VarVo } from '@/api'
import type { OptionVo, PageVo } from '@/api/systemUser'
import { toRefsPreferencesStore, toRefsProjectStore, useProjectStore } from '@/stores'
import { mqttUtil } from '@/utils/mqttUtil'

const ReadOnlyRwTypes = new Set(['ReadOnly', 'var_rw_type:read_only'])

const { isDark } = toRefsPreferencesStore()
const projectStore = useProjectStore()
const { selectedProjectUid, selectedProjectName, selectedProjectIsGroup } = toRefsProjectStore()
const message = useMessage()

const query = reactive<ProjectVarQuery>({
  currentPage: 1,
  gatewaySn: '',
  gatewayUid: '',
  name: '',
  pageSize: 50,
  varGroupUid: '',
})

const loading = ref(false)
const selectedIsGroup = computed({
  get: () => selectedProjectIsGroup.value,
  set: (value: boolean) => {
    projectStore.selectProject(selectedProjectUid.value, selectedProjectName.value, value)
  },
})
const varCache = ref<Record<string, string | number | boolean>>({})

const pageData = reactive<PageVo<VarVo, ProjectVarQueryData>>({
  count: 0,
  currentPage: 1,
  extraData: {},
  list: [],
  pageSize: 50,
})

const hasProject = computed(() => !!selectedProjectUid.value && !selectedIsGroup.value)
const gatewayOptions = computed(() => pageData.extraData.gatewayOptions || [])
const groupOptions = computed(() => pageData.extraData.varGroupOptions || [])
const reportTopic = ref('')
const activeTopic = ref('')
let messageHandler: ((topic: string, message: Uint8Array) => void) | null = null
let pendingMqttPatch: Record<string, string | number | boolean> = {}
let updateTableTimer: ReturnType<typeof setTimeout> | null = null
const varRowMap = new Map<string, VarVo>()

function isValueOnline(value?: string | number | boolean) {
  return value !== undefined && value !== null && value !== '!'
}

function formatVariableValue(row: VarVo) {
  if (row.value === '!') return '!'
  if (row.dataTypeName === 'bool') return row.value === 'true' || row.value === true ? '1' : '0'
  return row.value ?? '-'
}

function applyCacheToRows() {
  refreshVarRowMap()
  pageData.list.forEach((row) => {
    if (row.uid && Object.prototype.hasOwnProperty.call(varCache.value, row.uid)) {
      row.value = varCache.value[row.uid]
    } else if (row.value === undefined || row.value === null) {
      row.value = '!'
    }
  })
}

function refreshVarRowMap() {
  varRowMap.clear()
  pageData.list.forEach((row) => {
    if (row.uid) varRowMap.set(row.uid, row)
  })
}

function setRowValue(row: VarVo, value: string | number | boolean | undefined) {
  row.value = value === undefined ? '!' : value
}

function getReportTopic(sn: string) {
  reportTopic.value = `/v1/up/gateway/${sn}/report`
  return reportTopic.value
}

function bindRealtimeTopic(sn: string) {
  const client = mqttUtil.client.value
  if (!client || !sn) return
  const nextTopic = getReportTopic(sn)
  if (activeTopic.value && activeTopic.value !== nextTopic) mqttUtil.doUnSubscribe(activeTopic.value)
  activeTopic.value = nextTopic
  mqttUtil.doSubscribe(nextTopic)
  if (messageHandler) client.off('message', messageHandler)
  messageHandler = (topic: string, message: Uint8Array) => {
    if (topic !== reportTopic.value) return
    try {
      const payload = JSON.parse(new TextDecoder().decode(message))
      if (payload?.sn !== sn || !payload?.data || typeof payload.data !== 'object') return
      Object.assign(varCache.value, payload.data)
      Object.assign(pendingMqttPatch, payload.data)
      if (updateTableTimer) return
      updateTableTimer = setTimeout(() => {
        const patch = pendingMqttPatch
        pendingMqttPatch = {}
        updateTableTimer = null
        Object.entries(patch).forEach(([uid, value]) => {
          const row = varRowMap.get(uid)
          if (row) setRowValue(row, value)
        })
      }, 200)
    } catch (error) {
      console.error('MQTT payload parse failed:', error)
    }
  }
  client.on('message', messageHandler)
}

function initRealtime(sn?: string) {
  if (!sn) return
  const client = mqttUtil.client.value || mqttUtil.createConnection()
  if (!client) return
  if (client.connected) {
    bindRealtimeTopic(sn)
    return
  }
  const onConnect = () => {
    client.off('connect', onConnect)
    bindRealtimeTopic(sn)
  }
  client.on('connect', onConnect)
}

function cleanupRealtime() {
  if (updateTableTimer) {
    clearTimeout(updateTableTimer)
    updateTableTimer = null
  }
  const client = mqttUtil.client.value
  if (messageHandler && client) {
    client.off('message', messageHandler)
    messageHandler = null
  }
  if (activeTopic.value) mqttUtil.doUnSubscribe(activeTopic.value)
  activeTopic.value = ''
  reportTopic.value = ''
  pendingMqttPatch = {}
  mqttUtil.destroyConnection()
}

async function loadVariableCache(sn?: string) {
  if (!sn) {
    varCache.value = {}
    return
  }
  try {
    varCache.value = await fetchVariableCache(sn)
  } catch {
    varCache.value = {}
  }
}

async function loadVariables() {
  if (!hasProject.value) {
    pageData.list = []
    pageData.count = 0
    return
  }
  loading.value = true
  try {
    const data = await fetchProjectVariables(selectedProjectUid.value, query)
    Object.assign(pageData, data)
    query.gatewayUid = data.extraData?.currentGatewayUid || query.gatewayUid || ''
    query.gatewaySn = data.extraData?.currentGatewaySn || query.gatewaySn || ''
    query.varGroupUid = data.extraData?.currentVarGroupUid || query.varGroupUid || ''
    await loadVariableCache(query.gatewaySn)
    applyCacheToRows()
    initRealtime(query.gatewaySn)
  } catch {
    pageData.list = []
    pageData.count = 0
  } finally {
    loading.value = false
  }
}

function searchVariables() {
  query.currentPage = 1
  loadVariables()
}

function resetVariables() {
  query.currentPage = 1
  query.pageSize = 50
  query.gatewaySn = ''
  query.gatewayUid = ''
  query.name = ''
  query.varGroupUid = ''
  loadVariables()
}

function updateGateway(value: string, option: Gateway | null) {
  query.gatewayUid = value
  query.gatewaySn = option?.sn || ''
  query.varGroupUid = null
  query.currentPage = 1
  loadVariables()
}

function updateGroup(value: string | null) {
  query.varGroupUid = value
  query.currentPage = 1
  loadVariables()
}

function handlePageChange(page: number) {
  query.currentPage = page
  loadVariables()
}

function handlePageSizeChange(pageSize: number) {
  query.pageSize = pageSize
  query.currentPage = 1
  loadVariables()
}

async function writeRowValue(row: VarVo) {
  const value = row.controlValue
  if (ReadOnlyRwTypes.has(String(row.rwType || ''))) return
  if (value === undefined || value === null || value === '') {
    message.error('输入值异常')
    return
  }
  await writeVariable(row.uid || '', value)
  if (row.uid) {
    varCache.value = {
      ...varCache.value,
      [row.uid]: value,
    }
    setRowValue(row, value)
  }
  row.controlValue = null
}

const columns: DataTableColumns<VarVo> = [
  { type: 'selection', width: 48, fixed: 'left' },
  {
    title: '状态',
    key: 'status',
    width: 70,
    align: 'center',
    render: (row) =>
      h('span', {
        class: ['var-status-dot', isValueOnline(row.value) ? 'var-status-dot--online' : 'var-status-dot--offline'],
      }),
  },
  { title: '变量名称', key: 'name', minWidth: 180, ellipsis: { tooltip: true } },
  { title: '变量地址', key: 'address', minWidth: 110, ellipsis: { tooltip: true } },
  { title: '数据类型', key: 'dataTypeName', minWidth: 110, ellipsis: { tooltip: true } },
  {
    title: '实时值',
    key: 'value',
    minWidth: 110,
    align: 'center',
    render: (row) =>
      h(
        'span',
        { class: ['var-value', row.value === '!' ? 'var-value--error' : 'var-value--info'] },
        formatVariableValue(row),
      ),
  },
  {
    title: '控制值',
    key: 'controlValue',
    minWidth: 170,
    render: (row) =>
      h(NInput, {
        value: row.controlValue ?? '',
        disabled: ReadOnlyRwTypes.has(String(row.rwType || '')),
        placeholder: ReadOnlyRwTypes.has(String(row.rwType || '')) ? '只读' : '输入后回车/失焦写入',
        onUpdateValue: (value: string) => {
          row.controlValue = value
        },
        onBlur: () => writeRowValue(row),
        onKeyup: (event: KeyboardEvent) => {
          if (event.key === 'Enter') writeRowValue(row)
        },
      }),
  },
  { title: '读写类型', key: 'rwName', minWidth: 120, ellipsis: { tooltip: true } },
  { title: '存储类型', key: 'storeName', minWidth: 120, ellipsis: { tooltip: true } },
  { title: '通讯口名称', key: 'comportName', minWidth: 160, ellipsis: { tooltip: true } },
  { title: '更新时间', key: 'createTime', minWidth: 180, ellipsis: { tooltip: true } },
]

function resetQueryAndLoadVariables() {
  query.currentPage = 1
  query.pageSize = 50
  query.gatewaySn = ''
  query.gatewayUid = ''
  query.name = ''
  query.varGroupUid = ''
  loadVariables()
}

watch(
  () => [selectedProjectUid.value, selectedIsGroup.value],
  () => {
    resetQueryAndLoadVariables()
  },
  { immediate: true },
)

onActivated(() => {
  if (selectedProjectUid.value) {
    loadVariables()
  }
})

onDeactivated(() => {
  cleanupRealtime()
})

onBeforeUnmount(() => {
  cleanupRealtime()
})
</script>

<template>
  <div
    class="project-var-page"
    :class="{ 'project-var-page--dark': isDark }"
  >
    <ProjectSideTreePanel :dark="isDark" />

    <main class="project-var-content">
      <header class="project-var-header">
        <div class="project-var-title">
          <Icon
            icon="ph:sliders-horizontal"
            class="project-var-title-icon"
          />
          <div>
            <div class="text-base font-medium">变量管理</div>
            <div class="text-xs text-neutral-400">{{ selectedProjectName || '请选择项目' }}</div>
          </div>
        </div>
      </header>

      <NEmpty
        v-if="!selectedProjectUid"
        class="mt-16"
        description="请选择项目"
      />
      <NEmpty
        v-else-if="selectedIsGroup"
        class="mt-16"
        description="请选择具体项目查看变量"
      />

      <NSpin
        v-else
        :show="loading"
        class="project-var-spin"
        content-class="project-var-spin-content"
      >
        <NCard
          :bordered="false"
          class="project-var-card"
        >
          <div class="project-var-toolbar">
            <NSelect
              v-model:value="query.gatewayUid"
              clearable
              label-field="name"
              value-field="uid"
              placeholder="请选择网关"
              :options="gatewayOptions"
              @update:value="updateGateway"
            />
            <NSelect
              v-model:value="query.varGroupUid"
              clearable
              placeholder="请选择分组"
              :options="groupOptions"
              @update:value="updateGroup"
            />
            <NInput
              v-model:value="query.name"
              clearable
              placeholder="请输入变量名称"
              @keyup.enter="searchVariables"
            />
            <NSpace>
              <NButton
                type="primary"
                secondary
                @click="searchVariables"
              >
                搜索
              </NButton>
              <NButton
                secondary
                @click="resetVariables"
              >
                重置
              </NButton>
            </NSpace>
          </div>

          <NDataTable
            flex-height
            class="project-var-table"
            :columns="columns"
            :data="pageData.list"
            :loading="loading"
            :pagination="false"
            :row-key="(row) => row.uid || ''"
            :scroll-x="1400"
            size="small"
          />

          <footer class="project-var-footer">
            <NPagination
              v-model:page="query.currentPage"
              v-model:page-size="query.pageSize"
              show-size-picker
              :page-sizes="[20, 50, 100, 200]"
              :item-count="pageData.count"
              @update:page="handlePageChange"
              @update:page-size="handlePageSizeChange"
            />
          </footer>
        </NCard>
      </NSpin>
    </main>
  </div>
</template>

<style scoped>
.project-var-page {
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

.project-var-page--dark {
  background: rgb(23, 23, 23);
}

.project-var-content {
  display: flex;
  min-height: 0;
  overflow: hidden;
  flex-direction: column;
  border-radius: 8px;
  background: rgb(255, 255, 255);
  box-shadow: 0 8px 28px rgba(15, 23, 42, 0.06);
}

.project-var-header {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 16px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.16);
}

.project-var-title {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 12px;
}

.project-var-title-icon {
  box-sizing: border-box;
  width: 38px;
  height: 38px;
  padding: 8px;
  border-radius: 8px;
  background: rgba(14, 165, 233, 0.12);
  color: rgb(2, 132, 199);
}

.project-var-spin,
.project-var-spin :deep(.n-spin-container),
.project-var-spin :deep(.n-spin-content),
.project-var-spin :deep(.project-var-spin-content) {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
}

.project-var-card {
  height: 100%;
  overflow: hidden;
}

.project-var-card :deep(.n-card__content),
.project-var-card :deep(.n-card-content) {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  min-height: 0;
  padding: 12px;
}

.project-var-toolbar {
  flex: 0 0 auto;
  display: grid;
  grid-template-columns: minmax(140px, 220px) minmax(140px, 220px) minmax(180px, 1fr) auto;
  gap: 12px;
  align-items: center;
}

.project-var-table {
  min-height: 0;
  flex: 1 1 auto;
}

.project-var-footer {
  flex: 0 0 auto;
  display: flex;
  justify-content: flex-end;
}

.project-tree-modal {
  width: min(92vw, 520px);
}

.project-tree-modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

.tree-prefix-icon {
  display: inline-block;
  width: 16px;
  height: 16px;
}

:deep(.project-status-dot),
:deep(.var-status-dot) {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 999px;
  vertical-align: middle;
}

:deep(.project-status-dot.online),
:deep(.var-status-dot--online) {
  background: #10b981;
  box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.16);
}

:deep(.project-status-dot.offline),
:deep(.var-status-dot--offline) {
  background: #a3a3a3;
  box-shadow: 0 0 0 3px rgba(115, 115, 115, 0.14);
}

:deep(.var-value) {
  display: inline-flex;
  min-width: 28px;
  max-width: 100%;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  padding: 2px 8px;
  font-weight: 600;
  line-height: 1.5;
  vertical-align: middle;
}

:deep(.var-value--info) {
  background: rgba(2, 132, 199, 0.1);
  color: rgb(2, 132, 199);
}

:deep(.var-value--error) {
  background: rgba(239, 68, 68, 0.1);
  color: rgb(220, 38, 38);
}

.project-var-page--dark .project-var-content {
  background: rgb(38, 38, 38);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.24);
}

@media (max-width: 1100px) {
  .project-var-toolbar {
    grid-template-columns: 1fr 1fr;
  }
}

@media (max-width: 760px) {
  .project-var-page {
    grid-template-columns: 1fr;
    overflow: auto;
  }

  .project-var-toolbar {
    grid-template-columns: 1fr;
  }
}
</style>
