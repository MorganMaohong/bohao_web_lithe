<script setup lang="ts">
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NDescriptions,
  NDescriptionsItem,
  NEmpty,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  NThing,
  NTreeSelect,
  NUpload,
  useMessage,
} from 'naive-ui'
import { Icon } from '@iconify/vue'
import { computed, h, onMounted, reactive, ref, useTemplateRef, watch } from 'vue'

import {
  changeGatewaySn,
  deleteGateway,
  deleteGatewayGroup,
  fetchGatewayForm,
  fetchGatewayGroupForm,
  fetchGatewayInfo,
  fetchGateways,
  fetchNodeRedGatewayConfig,
  gatewayApi,
  publishNodeRedFlow,
  recallGateway,
  rebootGateway,
  restartGatewayFlows,
  saveGateway,
  saveGatewayGroup,
  saveNodeRedGatewayConfig,
  setGatewayHeartbeatTime,
  setGatewayReportTime,
  syncGateway,
  uploadNodeRedTemplate,
  type GatewayForm,
  type GatewayGroupForm,
  type GatewayInfo,
  type GatewayQuery,
  type GatewayTreeOptionVo,
  type NodeRedGatewayConfigVo,
} from '@/api/gateway'
import type { OptionVo } from '@/api/systemUser'
import GatewayTreeActions from '@/components/business/GatewayTreeActions.vue'
import SideTreePanel from '@/components/business/SideTreePanel.vue'
import { toRefsPreferencesStore } from '@/stores'
import { toRefsGatewayStore, useGatewayStore } from '@/stores/gateway'

import type { DataTableColumns, DropdownOption, FormInst, FormRules, TreeOption, UploadCustomRequestOptions } from 'naive-ui'

defineOptions({
  name: 'GatewayInfo',
})

const GatewayStatusDictionary = {
  ONLINE: 'gateway_status:online',
  OFFLINE: 'gateway_status:offline',
  UNBIND: 'gateway_status:unbind',
} as const

const ComportStatusDictionary = {
  ONLINE: 'comport_status:online',
  OFFLINE: 'comport_status:offline',
} as const

const message = useMessage()
const { isDark } = toRefsPreferencesStore()
const gatewayFormRef = useTemplateRef<FormInst>('gatewayFormRef')
const gatewayGroupFormRef = useTemplateRef<FormInst>('gatewayGroupFormRef')

const query = reactive<GatewayQuery>({
  keyword: '',
})

const treeLoading = ref(false)
const infoLoading = ref(false)
const submitting = ref(false)
const syncLoading = ref(false)
const nodeRedLoading = ref(false)
const nodeRedPublishing = ref(false)
const nodeRedTemplateUploading = ref(false)
const gatewayStore = useGatewayStore()
const { selectedGatewayUid, selectedGatewaySn } = toRefsGatewayStore()
const oldGatewaySn = ref('')
const newGatewaySn = ref('')
const treeData = ref<GatewayTreeOptionVo[]>([])
const gatewayInfo = ref<GatewayInfo>({})
const gatewayForm = reactive<GatewayForm>(emptyGatewayForm())
const gatewayGroupForm = reactive<GatewayGroupForm>(emptyGatewayGroupForm())
const nodeRedForm = reactive<NodeRedGatewayConfigVo>(emptyNodeRedForm())

const manageModalVisible = ref(false)
const unbindSnModalVisible = ref(false)
const updateSnModalVisible = ref(false)
const nodeRedModalVisible = ref(false)
const remoteConfirmVisible = ref(false)
const pendingRemoteAction = ref('')

const selectedGatewayKeys = computed(() => (selectedGatewayUid.value ? [selectedGatewayUid.value] : []))
const currentGatewayName = computed(() => gatewayInfo.value.name || '未选择网关')
const hasGateway = computed(() => Boolean(selectedGatewayUid.value))

const snOptions = computed<DropdownOption[]>(() => [
  { label: '解绑序列号', key: 'unbindSn', disabled: !hasGateway.value },
  { label: '更改序列号', key: 'updateSn', disabled: !hasGateway.value },
])

const remoteOptions = computed<DropdownOption[]>(() => [
  { label: '网关重启', key: 'restart', disabled: !hasGateway.value },
  { label: '重新拨号', key: 'recall', disabled: !hasGateway.value },
  { label: '重启节点', key: 'restartFlow', disabled: !hasGateway.value },
])

const nodeRedExportOptions: DropdownOption[] = [
  { label: '下载文件', key: 'download' },
  { label: '复制剪贴板', key: 'copy' },
]

const gatewayRules: FormRules = {
  groupUid: [{ required: true, message: '请选择分组', trigger: ['change'] }],
  name: [{ required: true, message: '请输入网关名称', trigger: ['input', 'blur'] }],
  sn: [{ required: true, message: '请输入网关 SN 码', trigger: ['input', 'blur'] }],
}

const gatewayGroupRules: FormRules = {
  name: [{ required: true, message: '请输入分组名称', trigger: ['input', 'blur'] }],
}

const manageColumns: DataTableColumns<GatewayTreeOptionVo> = [
  {
    key: 'label',
    title: '名称',
    minWidth: 220,
    render: (row) =>
      h('div', { class: 'flex min-w-0 items-center gap-2' }, [
        h(Icon, {
          icon: row.group ? 'ph:folder-open' : 'ph:hard-drives',
          class: row.group ? 'text-base text-primary' : 'text-base text-neutral-500',
        }),
        h('span', { class: 'truncate font-medium text-neutral-900 dark:text-neutral-100' }, row.label || '-'),
      ]),
  },
  {
    key: 'sn',
    title: 'SN 码',
    width: 190,
    ellipsis: { tooltip: true },
    render: (row) => (row.group ? '-' : row.sn || '-'),
  },
  {
    key: 'createTime',
    title: '创建时间',
    width: 180,
    ellipsis: { tooltip: true },
    render: (row) => row.createTime || '-',
  },
  {
    key: 'updateTime',
    title: '更新时间',
    width: 180,
    ellipsis: { tooltip: true },
    render: (row) => row.updateTime || '-',
  },
  {
    key: 'actions',
    title: '操作',
    width: 160,
    fixed: 'right',
    align: 'right',
    render: (row) =>
      h('div', { class: 'flex justify-end gap-2' }, [
        h(
          NButton,
          {
            size: 'small',
            secondary: true,
            type: 'primary',
            onClick: () => (row.group ? openGatewayGroupModal(row.value || '') : openGatewayModal(row.value || '')),
          },
          { default: () => '编辑' },
        ),
        h(
          NPopconfirm,
          {
            onPositiveClick: () => (row.group ? removeGatewayGroup(row.value || '') : removeGateway(row.value || '')),
          },
          {
            trigger: () =>
              h(
                NButton,
                { size: 'small', secondary: true, type: 'error' },
                { default: () => '删除' },
              ),
            default: () => (row.group ? '确定删除该分组吗？' : '确定删除该网关吗？'),
          },
        ),
      ]),
  },
]

function emptyGatewayForm(): GatewayForm {
  return {
    groupOptions: [],
    permissionOptions: [],
    permissionUidList: [],
  }
}

function emptyGatewayGroupForm(): GatewayGroupForm {
  return {
    treeData: [],
  }
}

function emptyNodeRedForm(): NodeRedGatewayConfigVo {
  return {
    gatewayUid: '',
    baseFlowTitle: '',
    mqttBroker: '',
    mqttPort: 1883,
    otaBaseUrl: 'https://bohao.wang/api',
  }
}

function assignObject<T extends Record<string, unknown>>(target: T, source: T) {
  Object.keys(target).forEach((key) => delete target[key])
  Object.assign(target, source)
}

function normalizeTreeOptions(options?: OptionVo[]): TreeOption[] {
  return (options || []).map((item) => {
    const children = normalizeTreeOptions(item.children)
    return {
      ...item,
      label: String(item.label || '-'),
      key: String(item.value || ''),
      value: String(item.value || ''),
      ...(children.length ? { children } : {}),
    }
  })
}

function normalizeGatewayTree(options?: GatewayTreeOptionVo[]): GatewayTreeOptionVo[] {
  return (options || []).map((item) => {
    const children = normalizeGatewayTree(item.children)
    return {
      ...item,
      key: item.value || '',
      label: item.label || '-',
      ...(children.length ? { children } : {}),
    }
  })
}

function flattenGatewayTree(nodes: GatewayTreeOptionVo[]): GatewayTreeOptionVo[] {
  return nodes.flatMap((node) => [node, ...flattenGatewayTree(node.children || [])])
}

function normalizeStatus(status?: string) {
  return String(status || '')
    .toLowerCase()
    .replace(/^gateway_status:/, '')
    .replace(/^comport_status:/, '')
}

function getStatusType(status?: string) {
  const value = normalizeStatus(status)
  if (value === 'online') return 'success'
  if (value === 'offline') return 'default'
  return 'error'
}

function getStatusText(status?: string) {
  const value = normalizeStatus(status)
  if (value === 'online') return '在线'
  if (value === 'offline') return '离线'
  if (value === 'unbind') return '未绑定'
  return status || '未知'
}

function getStatusColor(status?: string) {
  const type = getStatusType(status)
  if (type === 'success') return '#10b981'
  if (type === 'error') return '#ef4444'
  return '#a3a3a3'
}

function renderTreePrefix({ option }: { option: GatewayTreeOptionVo }) {
  if (option.group) {
    return h(Icon, { icon: 'ph:folder-open', class: 'tree-prefix-icon text-primary' })
  }

  const status = option.status || (option.value === selectedGatewayUid.value ? gatewayInfo.value.status : '')

  return h('span', {
    class: 'gateway-status-dot',
    style: {
      backgroundColor: getStatusColor(status),
      borderRadius: '999px',
      boxShadow: '0 0 0 3px rgba(115, 115, 115, 0.14)',
      display: 'inline-block',
      height: '10px',
      width: '10px',
    },
    title: getStatusText(status),
  })
}

function renderTreeLabel({ option }: { option: GatewayTreeOptionVo }) {
  if (option.group) return option.label || '-'

  return h('div', { class: 'grid min-w-0 gap-0.5' }, [
    h('span', { class: 'truncate text-sm' }, option.label || '-'),
    h('span', { class: 'truncate text-xs text-neutral-400' }, option.sn || '-'),
  ])
}

async function loadTree(keepSelection = true) {
  treeLoading.value = true
  try {
    const data = await fetchGateways(query)
    treeData.value = normalizeGatewayTree(data.treeData)
    const matchedGateway = selectedGatewayUid.value
      ? flattenGatewayTree(treeData.value).find((item) => !item.group && String(item.value || '') === selectedGatewayUid.value)
      : undefined

    if (keepSelection && matchedGateway?.value) {
      gatewayStore.selectGateway(matchedGateway.value, matchedGateway.sn || selectedGatewaySn.value)
    } else if (!keepSelection || !selectedGatewayUid.value || !matchedGateway) {
      gatewayStore.selectGateway(data.firstData?.value || '', data.firstData?.sn || '')
    }

    if (selectedGatewayUid.value) {
      await loadInfo()
    } else {
      gatewayInfo.value = {}
    }
  } finally {
    treeLoading.value = false
  }
}

async function loadInfo() {
  if (!selectedGatewayUid.value) return
  infoLoading.value = true
  try {
    gatewayInfo.value = await fetchGatewayInfo(selectedGatewayUid.value)
  } finally {
    infoLoading.value = false
  }
}

function handleTreeSelected(keys: Array<string | number>, options: Array<TreeOption | null>) {
  const node = options[0] as GatewayTreeOptionVo | null
  if (!node || node.group) return
  gatewayStore.selectGateway(node.value, node.sn)
}

function handleSnSelect(key: string) {
  if (!selectedGatewayUid.value) {
    message.warning('请先选择网关')
    return
  }

  if (key === 'unbindSn') {
    unbindSnModalVisible.value = true
    return
  }

  oldGatewaySn.value = gatewayInfo.value.sn || ''
  newGatewaySn.value = ''
  updateSnModalVisible.value = true
}

function handleRemoteSelect(key: string) {
  if (!selectedGatewayUid.value) {
    message.warning('请先选择网关')
    return
  }

  pendingRemoteAction.value = key
  remoteConfirmVisible.value = true
}

async function confirmUnbindSn() {
  submitting.value = true
  try {
    await changeGatewaySn(selectedGatewayUid.value)
    message.success('序列号已解绑')
    await loadInfo()
    await loadTree()
  } finally {
    submitting.value = false
  }
}

async function confirmRemoteAction() {
  if (pendingRemoteAction.value === 'restart') await rebootGateway(selectedGatewayUid.value)
  if (pendingRemoteAction.value === 'recall') await recallGateway(selectedGatewayUid.value)
  if (pendingRemoteAction.value === 'restartFlow') await restartGatewayFlows(selectedGatewayUid.value)
  message.success('远程操作指令已发送')
  pendingRemoteAction.value = ''
  await loadInfo()
}

async function removeGateway(uid: string) {
  if (!uid) return
  await deleteGateway(uid)
  if (uid === selectedGatewayUid.value) {
    gatewayStore.clearGateway()
  }
  await loadTree(false)
}

async function removeGatewayGroup(uid: string) {
  if (!uid) return
  await deleteGatewayGroup(uid)
  await loadTree(false)
}

async function confirmUpdateSn() {
  if (!newGatewaySn.value) {
    message.warning('请输入新序列号')
    return
  }

  submitting.value = true
  try {
    await changeGatewaySn(selectedGatewayUid.value, newGatewaySn.value, oldGatewaySn.value)
    updateSnModalVisible.value = false
    await loadInfo()
    await loadTree()
  } finally {
    submitting.value = false
  }
}

async function confirmSync() {
  if (!selectedGatewayUid.value) {
    message.warning('请先选择网关')
    return
  }
  syncLoading.value = true
  try {
    await syncGateway(selectedGatewayUid.value)
    await loadInfo()
  } finally {
    syncLoading.value = false
  }
}

async function updateHeartbeatTime(value: number | null) {
  if (!selectedGatewayUid.value || !value || value <= 0) return
  await setGatewayHeartbeatTime(selectedGatewayUid.value, value)
}

async function updateReportTime(value: number | null) {
  if (!selectedGatewayUid.value || !value || value <= 0) return
  await setGatewayReportTime(selectedGatewayUid.value, value)
}

function applyNodeRedConfig(data: NodeRedGatewayConfigVo) {
  assignObject(nodeRedForm as Record<string, unknown>, {
    ...emptyNodeRedForm(),
    ...data,
    gatewayUid: selectedGatewayUid.value,
    baseFlowTitle: data.baseFlowTitle || gatewayInfo.value.name || '网关基础流程',
    mqttBroker: data.mqttBroker || 'bohao.wang',
    mqttPort: data.mqttPort || 1883,
    otaBaseUrl: data.otaBaseUrl || 'https://bohao.wang/api',
  } as Record<string, unknown>)
}

async function openNodeRedConfig() {
  if (!selectedGatewayUid.value) {
    message.warning('请先选择网关')
    return
  }

  nodeRedLoading.value = true
  try {
    const data = await fetchNodeRedGatewayConfig(selectedGatewayUid.value)
    applyNodeRedConfig(data)
    nodeRedModalVisible.value = true
  } finally {
    nodeRedLoading.value = false
  }
}

async function uploadNodeRedTemplateFile(options: UploadCustomRequestOptions) {
  const rawFile = options.file.file
  if (!rawFile) {
    options.onError()
    message.error('请选择 Node-RED 模板文件')
    return
  }

  nodeRedTemplateUploading.value = true
  try {
    const data = await uploadNodeRedTemplate(selectedGatewayUid.value, rawFile)
    applyNodeRedConfig(data)
    options.onFinish()
    message.success('Node-RED 模板已上传')
  } catch (error) {
    options.onError()
  } finally {
    nodeRedTemplateUploading.value = false
  }
}

async function saveNodeRedConfig() {
  nodeRedLoading.value = true
  try {
    await saveNodeRedGatewayConfig({
      gatewayUid: selectedGatewayUid.value,
      baseFlowTitle: nodeRedForm.baseFlowTitle,
      mqttBroker: nodeRedForm.mqttBroker,
      mqttPort: nodeRedForm.mqttPort,
      otaBaseUrl: nodeRedForm.otaBaseUrl,
    })
    nodeRedModalVisible.value = false
  } finally {
    nodeRedLoading.value = false
  }
}

async function saveAndPublishNodeRedFlow() {
  nodeRedPublishing.value = true
  try {
    await saveNodeRedGatewayConfig({
      gatewayUid: selectedGatewayUid.value,
      baseFlowTitle: nodeRedForm.baseFlowTitle,
      mqttBroker: nodeRedForm.mqttBroker,
      mqttPort: nodeRedForm.mqttPort,
      otaBaseUrl: nodeRedForm.otaBaseUrl,
    })
    await publishNodeRedFlow(selectedGatewayUid.value)
    nodeRedModalVisible.value = false
    message.success('Node-RED OTA 发布指令已发送')
  } finally {
    nodeRedPublishing.value = false
  }
}

function getNodeRedFlowFileUrl() {
  const baseApi = String(import.meta.env.VITE_BASE_API || '').replace(/\/$/, '')
  return `${baseApi}${gatewayApi.downloadNodeRedFlow}/${selectedGatewayUid.value}`
}

function parseDownloadFilename(disposition: string | null) {
  if (!disposition) return `${gatewayInfo.value.name || 'gateway-flow'}.json`
  const filenameStar = disposition.match(/filename\*=UTF-8''([^;]+)/i)
  if (filenameStar?.[1]) return decodeURIComponent(filenameStar[1])
  const filename = disposition.match(/filename="?([^"]+)"?/i)
  return filename?.[1] ? decodeURIComponent(filename[1]) : `${gatewayInfo.value.name || 'gateway-flow'}.json`
}

async function downloadNodeRedFlow() {
  const response = await fetch(getNodeRedFlowFileUrl(), { method: 'GET', credentials: 'include' })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const blob = await response.blob()
  const filename = parseDownloadFilename(response.headers.get('Content-Disposition'))
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(objectUrl)
}

async function copyNodeRedFlowToClipboard() {
  const response = await fetch(getNodeRedFlowFileUrl(), { method: 'GET', credentials: 'include' })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const text = await response.text()
  await navigator.clipboard.writeText(text)
  message.success('Node-RED JSON 已复制到剪贴板')
}

async function handleNodeRedExport(key: string) {
  try {
    if (key === 'download') await downloadNodeRedFlow()
    if (key === 'copy') await copyNodeRedFlowToClipboard()
  } catch (error) {
    message.error('Node-RED JSON 导出失败')
  }
}

function formatRunTime(minutes?: number | string) {
  const value = Number(minutes)
  if (!Number.isFinite(value) || value < 0) return '-'
  return `${(value / 60).toFixed(1)} 小时`
}

watch(selectedGatewayUid, () => {
  loadInfo()
})

onMounted(() => {
  loadTree()
})
</script>

<template>
  <div
    class="gateway-info-page"
    :class="{ 'gateway-info-page--dark': isDark }"
  >
    <SideTreePanel
      v-model:search-value="query.keyword"
      :data="treeData"
      :dark="isDark"
      :loading="treeLoading"
      :selected-keys="selectedGatewayKeys"
      :render-prefix="renderTreePrefix"
      :render-label="renderTreeLabel"
      @search="loadTree()"
      @update:selected-keys="handleTreeSelected"
    >
      <template #toolbar-extra>
        <GatewayTreeActions
          show-manage
          @saved="loadTree()"
          @manage="manageModalVisible = true"
        />
      </template>
    </SideTreePanel>

    <main class="gateway-content">
      <header class="gateway-header">
        <NThing>
          <template #avatar>
            <Icon
              icon="ph:hard-drives"
              class="gateway-title-icon"
            />
          </template>
          <template #header>
            <div class="flex items-center gap-2">
              <span>网关信息</span>
              <NTag
                v-if="gatewayInfo.status"
                round
                :type="getStatusType(gatewayInfo.status)"
              >
                {{ getStatusText(gatewayInfo.status) }}
              </NTag>
            </div>
          </template>
          <template #description>
            {{ currentGatewayName }}
            <span v-if="gatewayInfo.sn"> / {{ gatewayInfo.sn }}</span>
          </template>
        </NThing>

        <NSpace>
          <NPopconfirm
            :disabled="!hasGateway"
            @positive-click="confirmSync"
          >
            <template #trigger>
              <NButton
                secondary
                type="primary"
                :loading="syncLoading"
                :disabled="!hasGateway"
              >
                网关同步
              </NButton>
            </template>
            是否同步该网关数据？
          </NPopconfirm>
          <NButton
            secondary
            type="primary"
            :loading="nodeRedLoading"
            :disabled="!hasGateway"
            @click="openNodeRedConfig"
          >
            Node-RED配置
          </NButton>
          <NDropdown
            trigger="click"
            :options="snOptions"
            @select="handleSnSelect"
          >
            <NButton
              secondary
              :disabled="!hasGateway"
            >
              序列号操作
            </NButton>
          </NDropdown>
          <NDropdown
            trigger="click"
            :options="remoteOptions"
            @select="handleRemoteSelect"
          >
            <NButton
              secondary
              :disabled="!hasGateway"
            >
              远程操作
            </NButton>
          </NDropdown>
        </NSpace>
      </header>

      <NEmpty
        v-if="!hasGateway"
        class="mt-16"
        description="暂无网关，请先新增或选择网关"
      />

      <NSpin
        v-else
        :show="infoLoading"
        class="gateway-info-spin"
        content-class="gateway-info-spin-content"
      >
        <div class="gateway-info-grid">
          <NCard
            class="gateway-info-card"
            title="基础信息"
            :bordered="false"
          >
            <NDescriptions
              label-placement="left"
              bordered
              :column="1"
            >
              <NDescriptionsItem label="网关名称">{{ gatewayInfo.name || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="网关序列号">{{ gatewayInfo.sn || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="网关型号">{{ gatewayInfo.deviceInfo?.model || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="网关分组">{{ gatewayInfo.groupName || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="网关在线状态">
                <NTag
                  round
                  :type="getStatusType(gatewayInfo.status)"
                >
                  {{ getStatusText(gatewayInfo.status) }}
                </NTag>
              </NDescriptionsItem>
              <NDescriptionsItem label="设置心跳间隔">
                <NInputNumber
                  v-model:value="gatewayInfo.heartbeatTime"
                  :min="1"
                  class="w-full"
                  @update:value="updateHeartbeatTime"
                />
              </NDescriptionsItem>
              <NDescriptionsItem label="设置上报间隔">
                <NInputNumber
                  v-model:value="gatewayInfo.reportTime"
                  :min="1"
                  class="w-full"
                  @update:value="updateReportTime"
                />
              </NDescriptionsItem>
              <NDescriptionsItem label="固件版本">{{ gatewayInfo.deviceInfo?.version || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="运行时长">{{ formatRunTime(gatewayInfo.totalRunTime) }}</NDescriptionsItem>
              <NDescriptionsItem
                v-for="item in gatewayInfo.comportInfo || []"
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
            class="gateway-info-card"
            title="网络信息"
            :bordered="false"
          >
            <NDescriptions
              label-placement="left"
              bordered
              :column="1"
            >
              <NDescriptionsItem label="4G IP 地址">{{ gatewayInfo.lteInfo?.ip || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="4G 信号强度">{{ gatewayInfo.lteInfo?.signal || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="4G SIM卡号">{{ gatewayInfo.lteInfo?.ccid || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="4G IMEI">{{ gatewayInfo.lteInfo?.imei || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="4G 入网类型">{{ gatewayInfo.lteInfo?.netInfo || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="LAN口 IP 地址">{{ gatewayInfo.lanInfo?.ip || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="LAN口 MAC地址">{{ gatewayInfo.lanInfo?.mac || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="LAN口 DHCP">{{ gatewayInfo.lanInfo?.dhcpEnableName || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="WAN口 IP地址">{{ gatewayInfo.wanInfo?.ip || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="WAN口 MAC地址">{{ gatewayInfo.wanInfo?.mac || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="WAN口 工作模式">{{ gatewayInfo.wanInfo?.modeName || '-' }}</NDescriptionsItem>
            </NDescriptions>
          </NCard>
        </div>
    </NSpin>
    </main>

    <NModal
      v-model:show="manageModalVisible"
      preset="card"
      class="max-w-[1180px]"
      title="网关管理"
      :mask-closable="false"
    >
      <NDataTable
        :columns="manageColumns"
        :data="treeData"
        :row-key="(row) => row.value || ''"
        :max-height="560"
        default-expand-all
        :bordered="false"
      />
    </NModal>

    <NModal
      v-model:show="unbindSnModalVisible"
      preset="dialog"
      type="warning"
      title="警告"
      content="是否解绑该网关的 SN？"
      positive-text="确定"
      negative-text="取消"
      :positive-button-props="{ loading: submitting }"
      @positive-click="confirmUnbindSn"
    />

    <NModal
      v-model:show="remoteConfirmVisible"
      preset="dialog"
      type="warning"
      title="警告"
      content="是否确定执行该远程操作？"
      positive-text="确定"
      negative-text="取消"
      @positive-click="confirmRemoteAction"
    />

    <NModal
      v-model:show="updateSnModalVisible"
      preset="card"
      class="max-w-[520px]"
      title="更改序列号"
      :mask-closable="false"
    >
      <NForm label-placement="top">
        <NFormItem label="原序列号">
          <NInput
            v-model:value="oldGatewaySn"
            placeholder="输入序列号可更改变量和报警归属"
          />
        </NFormItem>
        <NFormItem
          label="新序列号"
          required
        >
          <NInput
            v-model:value="newGatewaySn"
            clearable
            placeholder="请输入新序列号"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="flex justify-end gap-2">
          <NButton @click="updateSnModalVisible = false">取消</NButton>
          <NButton
            type="primary"
            :loading="submitting"
            @click="confirmUpdateSn"
          >
            确定
          </NButton>
        </div>
      </template>
    </NModal>

    <NModal
      v-model:show="nodeRedModalVisible"
      preset="card"
      class="max-w-[720px]"
      title="Node-RED 网关流程配置"
      :mask-closable="false"
    >
      <NAlert
        type="info"
        class="mb-3"
        :bordered="false"
      >
        当前支持基础模板参数：流程标题、MQTT Broker、OTA 发布。SN、birth、will 会由后端根据当前网关自动生成。
      </NAlert>
      <NForm
        label-placement="left"
        label-width="120"
      >
        <NFormItem label="模板文件">
          <NSpace
            vertical
            class="w-full"
            size="small"
          >
            <NUpload
              accept=".json,application/json"
              :show-file-list="false"
              :custom-request="uploadNodeRedTemplateFile"
              :disabled="nodeRedTemplateUploading"
            >
              <NButton
                secondary
                type="primary"
                :loading="nodeRedTemplateUploading"
              >
                上传模板JSON
              </NButton>
            </NUpload>
            <NSpace
              size="small"
              wrap
            >
              <NTag
                size="small"
                type="info"
              >
                {{ nodeRedForm.templateSource || '项目默认模板' }}
              </NTag>
              <NTag
                v-if="nodeRedForm.templateSize"
                size="small"
                type="success"
              >
                模板大小：{{ nodeRedForm.templateSize }} bytes
              </NTag>
              <NTag
                v-if="nodeRedForm.templateUpdateTime"
                size="small"
              >
                更新时间：{{ nodeRedForm.templateUpdateTime }}
              </NTag>
            </NSpace>
          </NSpace>
        </NFormItem>
        <NFormItem label="流程标题">
          <NInput
            v-model:value="nodeRedForm.baseFlowTitle"
            clearable
            placeholder="例如：红莲泵站"
          />
        </NFormItem>
        <NFormItem label="MQTT Broker">
          <NInput
            v-model:value="nodeRedForm.mqttBroker"
            clearable
            placeholder="例如：bohao.wang"
          />
        </NFormItem>
        <NFormItem label="MQTT端口">
          <NInputNumber
            v-model:value="nodeRedForm.mqttPort"
            :min="1"
            :max="65535"
            class="w-full"
          />
        </NFormItem>
        <NFormItem label="OTA基础地址">
          <NInput
            v-model:value="nodeRedForm.otaBaseUrl"
            clearable
            placeholder="例如：https://bohao.wang/api"
          />
        </NFormItem>
        <NFormItem label="OTA参数">
          <div class="grid gap-1 text-sm text-neutral-500 dark:text-neutral-400">
            <span>下载地址：{{ nodeRedForm.url || '保存配置后生成' }}</span>
            <span>预估文件大小：{{ nodeRedForm.len || '-' }} bytes</span>
            <span>文件大小MD5：{{ nodeRedForm.fileSizeMd5 || '-' }}</span>
          </div>
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="flex justify-end gap-2">
          <NDropdown
            trigger="click"
            :options="nodeRedExportOptions"
            @select="handleNodeRedExport"
          >
            <NButton secondary>导出</NButton>
          </NDropdown>
          <NButton @click="nodeRedModalVisible = false">取消</NButton>
          <NButton
            secondary
            type="primary"
            :loading="nodeRedLoading"
            @click="saveNodeRedConfig"
          >
            保存配置
          </NButton>
          <NButton
            type="primary"
            :loading="nodeRedPublishing"
            @click="saveAndPublishNodeRedFlow"
          >
            保存并发布OTA
          </NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.gateway-info-page {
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

.gateway-tree-panel,
.gateway-content {
  min-height: 0;
  border-radius: 8px;
  background: rgb(255, 255, 255);
  box-shadow: 0 8px 28px rgba(15, 23, 42, 0.06);
}

.gateway-tree-panel {
  min-width: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.gateway-toolbar {
  flex: 0 0 auto;
  display: flex;
  gap: 8px;
  padding: 12px;
  border-bottom: 1px solid var(--n-border-color);
}

.gateway-tree-spin {
  min-height: 0;
  flex: 1 1 auto;
}

.gateway-tree-spin :deep(.n-spin-container),
.gateway-tree-spin :deep(.n-spin-content),
.gateway-tree-spin :deep(.gateway-tree-spin-content) {
  height: 100%;
  min-height: 0;
}

.gateway-tree-scroll {
  height: 100%;
  max-height: 100%;
  padding: 8px;
  box-sizing: border-box;
}

.gateway-content {
  min-width: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.gateway-header {
  flex: 0 0 auto;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--n-border-color);
}

.gateway-title-icon {
  box-sizing: border-box;
  display: inline-grid;
  width: 38px;
  height: 38px;
  padding: 8px;
  place-items: center;
  border-radius: 8px;
  background: rgba(14, 165, 233, 0.12);
  color: rgb(2, 132, 199);
  font-size: 22px;
}

.tree-prefix-icon {
  display: inline-block;
  width: 16px;
  height: 16px;
}

.gateway-status-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 999px;
  box-shadow: 0 0 0 3px rgba(115, 115, 115, 0.14);
}

.gateway-info-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  height: 100%;
  min-height: 0;
  padding: 12px;
  box-sizing: border-box;
}

.gateway-info-grid :deep(.n-card) {
  border-radius: 8px;
}

.gateway-info-spin {
  min-height: 0;
  flex: 1 1 auto;
}

.gateway-info-spin :deep(.n-spin-container),
.gateway-info-spin :deep(.n-spin-content),
.gateway-info-spin :deep(.gateway-info-spin-content) {
  height: 100%;
  min-height: 0;
}

.gateway-info-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

.gateway-info-card :deep(.n-card-header) {
  flex: 0 0 auto;
}

.gateway-info-card :deep(.n-card-content) {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
}

.gateway-info-page--dark {
  background: rgb(23, 23, 23);
}

.gateway-info-page--dark .gateway-tree-panel,
.gateway-info-page--dark .gateway-content {
  background: rgb(38, 38, 38);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.24);
}

@media (max-width: 1100px) {
  .gateway-info-page {
    grid-template-columns: 1fr;
    overflow: auto;
  }

  .gateway-tree-scroll {
    height: 360px;
    max-height: 360px;
  }

  .gateway-info-grid {
    grid-template-columns: 1fr;
  }
}
</style>
