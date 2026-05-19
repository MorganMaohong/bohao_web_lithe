<script setup lang="ts">
import type {
  DataTableColumns,
  FormInst,
  FormRules,
  TreeOption,
  UploadCustomRequestOptions,
} from 'naive-ui'
import { Icon } from '@iconify/vue'
import {
  NButton,
  NButtonGroup,
  NCard,
  NCheckbox,
  NCollapse,
  NCollapseItem,
  NDataTable,
  NDropdown,
  NEmpty,
  NFlex,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NModal,
  NPagination,
  NScrollbar,
  NSelect,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  NTree,
  NUpload,
  NUploadDragger,
  NText,
  useMessage,
} from 'naive-ui'
import { computed, h, onBeforeUnmount, onDeactivated, onMounted, reactive, ref, useTemplateRef, watch } from 'vue'

import GatewayManageModal from '@/components/business/GatewayManageModal.vue'
import GatewayTreeActions from '@/components/business/GatewayTreeActions.vue'
import SideTreePanel from '@/components/business/SideTreePanel.vue'
import {
  deleteComport,
  deleteVariable,
  deleteVariableGroup,
  deleteVariables,
  downloadVariableExcel,
  downloadVariableTemplate,
  fetchComports,
  fetchGateways,
  fetchMoveVariablesToComportForm,
  fetchVariableCache,
  fetchVariableForm,
  fetchVariableGroups,
  fetchVariables,
  moveVariablesToComport,
  moveVariablesToGroup,
  saveComport,
  saveVariable,
  saveVariableGroup,
  sortVariableGroups,
  syncGateway,
  uploadVariableExcel,
  writeVariable,
} from '@/api'
import type {
  ComportVo,
  GatewayTreeOptionVo,
  UpdateVarByComportForm,
  UpdateVarByGroupForm,
  VarComportGroupData,
  VarComportGroupVo,
  VarForm,
  VarGroupForm,
  VarQuery,
  VarVo,
} from '@/api'
import type { OptionVo } from '@/api/systemUser'
import { toRefsPreferencesStore } from '@/stores'
import { toRefsGatewayStore, useGatewayStore } from '@/stores/gateway'
import { mqttUtil } from '@/utils/mqttUtil'

const ComportGroupType = 'comport_group'
const ReadOnlyRwType = 'var_rw_type:read_only'
const PeriodicStore = 'PeriodicStore'
const TransformStore = 'TransformStore'
const ConditionalStore = 'ConditionalStore'

const message = useMessage()
const { isDark } = toRefsPreferencesStore()
const variableFormRef = useTemplateRef<FormInst>('variableFormRef')
const groupFormRef = useTemplateRef<FormInst>('groupFormRef')

const gatewayQuery = reactive({ keyword: '' })
const treeLoading = ref(false)
const treeData = ref<GatewayTreeOptionVo[]>([])
const gatewayStore = useGatewayStore()
const { selectedGatewayUid, selectedGatewaySn } = toRefsGatewayStore()
const selectedGatewayKeys = computed(() => (selectedGatewayUid.value ? [selectedGatewayUid.value] : []))
const currentGateway = computed(() =>
  flattenGatewayTree(treeData.value).find((item) => String(item.value || '') === selectedGatewayUid.value),
)
const currentGatewaySn = computed(() => selectedGatewaySn.value || currentGateway.value?.sn || '')
const manageModalVisible = ref(false)

const groupLoading = ref(false)
const loading = ref(false)
const syncLoading = ref(false)
const uploadLoading = ref(false)
const selectedGroupUid = ref('')
const groupData = ref<VarComportGroupData>({ defaultGroupUid: '', groupList: [] })
const varCache = ref<Record<string, string | number | boolean>>({})
const selectedRowKeys = ref<string[]>([])
const draggingGroupUid = ref('')
const reportTopic = ref('')
const activeTopic = ref('')
let messageHandler: ((topic: string, message: Uint8Array) => void) | null = null
let pendingMqttPatch: Record<string, string | number | boolean> = {}
let updateTableTimer: ReturnType<typeof setTimeout> | null = null
const varRowMap = new Map<string, VarVo>()

const query = reactive<VarQuery>({
  currentPage: 1,
  pageSize: 50,
  name: '',
})

const variablePage = reactive({
  count: 0,
  currentPage: 1,
  pageSize: 50,
  list: [] as VarVo[],
})

const comportPage = reactive({
  count: 0,
  currentPage: 1,
  pageSize: 50,
  list: [] as ComportVo[],
})

const variableModalVisible = ref(false)
const deleteVariableVisible = ref(false)
const deleteVariablesVisible = ref(false)
const moveGroupVisible = ref(false)
const moveComportVisible = ref(false)
const groupConfigVisible = ref(false)
const groupModalVisible = ref(false)
const deleteGroupVisible = ref(false)
const uploadVisible = ref(false)
const comportSlaveVisible = ref(false)
const deleteComportVisible = ref(false)
const syncConfirmVisible = ref(false)
const submitting = ref(false)

const variableForm = reactive<VarForm>(emptyVariableForm())
const variableAddressOptions = ref<OptionVo[]>([])
const variableDataTypeOptions = ref<OptionVo[]>([])
const variableComportRef = ref<OptionVo | null>(null)
const groupForm = reactive<VarGroupForm>({})
const moveGroupForm = reactive<UpdateVarByGroupForm>({})
const moveComportForm = reactive<UpdateVarByComportForm>({ comportOptions: [], createGroup: false })
const comportForm = reactive<ComportVo>({})

const variableRules: FormRules = {
  name: { required: true, message: '请输入变量名称', trigger: ['input', 'blur'] },
  comportUid: { required: true, message: '请选择通讯口', trigger: 'change' },
  svdUid: { required: true, message: '请选择变量地址', trigger: 'change' },
  rwType: { required: true, message: '请选择读写类型', trigger: 'change' },
  dataTypeUid: { required: true, message: '请选择数据类型', trigger: 'change' },
  dataAccuracy: { required: true, message: '请选择数据精度', trigger: 'change' },
  adsOffset: { required: true, message: '请输入地址偏移', trigger: ['input', 'blur'] },
}

const groupRules: FormRules = {
  name: { required: true, message: '请输入分组名称', trigger: ['input', 'blur'] },
}
const tableActionStyle = {
  alignItems: 'center',
  display: 'inline-flex',
  gap: '14px',
  justifyContent: 'flex-start',
}

const activeGroup = computed(() => groupData.value.groupList?.find((item) => item.uid === selectedGroupUid.value))
const hasGateway = computed(() => !!selectedGatewayUid.value)
const variableGroupList = computed(() => normalizeGroupList(groupData.value.groupList).filter(isVariableGroup))
const moveGroupOptions = computed(() =>
  variableGroupList.value.filter((item) => item.uid !== selectedGroupUid.value),
)
const isComportTab = computed(() => activeGroup.value?.type === ComportGroupType || !selectedGroupUid.value)
const showParseDataField = computed(() => {
  const protocol = String(variableComportRef.value?.protocol || variableComportRef.value?.protocolSeriesUid || '')
  return protocol.toLowerCase().includes('modbus')
})

const variableColumns: DataTableColumns<VarVo> = [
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
  { title: '变量地址', key: 'address', minWidth: 120, ellipsis: { tooltip: true } },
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
        disabled: row.rwType === ReadOnlyRwType,
        placeholder: row.rwType === ReadOnlyRwType ? '只读' : '输入后回车/失焦写入',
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
  { title: '更新时间', key: 'updateTime', minWidth: 180, ellipsis: { tooltip: true } },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render: (row) =>
      h('div', { class: 'table-actions', style: tableActionStyle }, [
        h(NButton, { text: true, type: 'primary', onClick: () => openVariableModal(row.uid || '') }, () => '编辑'),
        h(NButton, { text: true, type: 'info', onClick: () => copyVariable(row.uid || '') }, () => '复制'),
        h(NButton, { text: true, type: 'error', onClick: () => openDeleteVariable(row.uid || '') }, () => '删除'),
      ]),
  },
]

const comportColumns: DataTableColumns<ComportVo> = [
  { title: '名称', key: 'name', minWidth: 150, ellipsis: { tooltip: true } },
  { title: '品牌', key: 'type', minWidth: 120, ellipsis: { tooltip: true } },
  { title: '驱动名称', key: 'protocol', minWidth: 130, ellipsis: { tooltip: true } },
  { title: '端口属性', key: 'comport', minWidth: 160, ellipsis: { tooltip: true } },
  {
    title: '通讯属性',
    key: 'linkParam',
    minWidth: 220,
    ellipsis: { tooltip: true },
    render: (row) => formatComportLink(row),
  },
  { title: '创建时间', key: 'createTime', minWidth: 170, ellipsis: { tooltip: true } },
  { title: '更新时间', key: 'updateTime', minWidth: 170, ellipsis: { tooltip: true } },
  {
    title: '操作',
    key: 'actions',
    width: 160,
    fixed: 'right',
    render: (row) =>
      h('div', { class: 'table-actions', style: tableActionStyle }, [
        h(NButton, { text: true, type: 'primary', onClick: () => openComportSlave(row) }, () => '编辑从站'),
        row.markDelete
          ? h(NButton, { text: true, type: 'error', onClick: () => openDeleteComport(row) }, () => '删除节点')
          : null,
      ]),
  },
]

function emptyVariableForm(): VarForm {
  return {
    adsOffset: '',
    adsOffset2: '',
    comportOptions: [],
    comportUid: '',
    copyIncrement: 0,
    dataAccuracy: '',
    dataAccuracyOptions: [],
    dataTypeOptions: {},
    dataTypeUid: '',
    effectiveRangeEnable: false,
    groupUid: '',
    intercept: '',
    linearCalcEnable: false,
    linerOutDt: '',
    maxRangeValue: '',
    minRangeValue: '',
    name: '',
    parseData: '',
    remark: '',
    rwOptions: [],
    rwType: '',
    slope: '',
    storeForm: {
      conditionalOptions: [],
      periodicOptions: [],
      storeOptions: [],
    },
    svdUid: '',
    svdUid2: '',
    uid: '',
    unit: '',
    varAddressOptionMap: {},
  }
}

function assignObject<T extends Record<string, unknown>>(target: T, source: Record<string, unknown>) {
  Object.keys(target).forEach((key) => delete target[key])
  Object.assign(target, source)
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

function normalizeGroupList(list?: VarComportGroupVo[]) {
  return [...(list || [])]
    .map((item, index) => ({
      ...item,
      sort: Number.isFinite(Number(item.sort)) ? Number(item.sort) : index,
    }))
    .sort((a, b) => Number(a.sort || 0) - Number(b.sort || 0))
}

function isVariableGroup(item?: VarComportGroupVo) {
  return !!item?.uid && item.type !== ComportGroupType
}

function isDefaultGroup(row?: VarComportGroupVo | VarGroupForm) {
  return !!row?.def
}

function isValueOnline(value?: string | number | boolean) {
  return value !== undefined && value !== null && value !== '!'
}

function formatVariableValue(row: VarVo) {
  if (row.value === '!') return '!'
  if (row.dataTypeName === 'bool') return row.value === 'true' || row.value === true ? '1' : '0'
  return row.value ?? '-'
}

function formatComportLink(row: ComportVo) {
  const link = row.parsedLinkParam || row.linkParam || {}
  if (row.protocol === 'SiemensS7') return `${link.IPAddress || '-'}:${link.DestPort || '-'}`
  if (row.protocol === 'SiemensPPI') {
    return `${link.Baudrate || '-'}:${link.Paritybit || '-'}:${link.Databits || '-'}:${link.Stopbit || '-'}`
  }
  if (row.protocol === 'modbus' || row.protocol === 'Modbus') {
    return `${link.baudrate || '-'}:${link.parity || '-'}:${link.databits || '-'}:${link.stopbits || '-'}`
  }
  return JSON.stringify(link)
}

function applyCacheToRows() {
  refreshVarRowMap()
  variablePage.list.forEach((row) => {
    if (row.uid && Object.prototype.hasOwnProperty.call(varCache.value, row.uid)) {
      row.value = varCache.value[row.uid]
    } else if (row.value === undefined || row.value === null) {
      row.value = '!'
    }
  })
}

function refreshVarRowMap() {
  varRowMap.clear()
  variablePage.list.forEach((row) => {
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

async function loadTree(autoSelect = true) {
  treeLoading.value = true
  try {
    const data = await fetchGateways(gatewayQuery)
    treeData.value = normalizeGatewayTree(data.treeData || [])
    const matchedGateway = selectedGatewayUid.value
      ? flattenGatewayTree(treeData.value).find((item) => !item.group && String(item.value || '') === selectedGatewayUid.value)
      : undefined
    if (matchedGateway?.value) {
      selectGateway(matchedGateway)
    } else if (autoSelect) {
      const firstGateway = flattenGatewayTree(treeData.value).find((item) => !item.group)
      if (firstGateway?.value) selectGateway(firstGateway)
    }
  } finally {
    treeLoading.value = false
  }
}

function selectGateway(option: GatewayTreeOptionVo) {
  gatewayStore.selectGateway(option.value, option.sn)
}

function handleTreeSelected(keys: Array<string | number>, options: Array<TreeOption | null>) {
  const option = options[0] as GatewayTreeOptionVo | undefined
  if (!option || option.group) return
  selectGateway(option)
}

function renderTreePrefix({ option }: { option: GatewayTreeOptionVo }) {
  if (option.group) return h(Icon, { icon: 'ph:folder-open', class: 'tree-prefix-icon text-primary' })
  return h('span', {
    class: 'gateway-status-dot',
    style: {
      backgroundColor: String(option.status || '').includes('online') ? '#10b981' : '#a3a3a3',
      borderRadius: '999px',
      display: 'inline-block',
      height: '10px',
      width: '10px',
    },
  })
}

function renderTreeLabel({ option }: { option: GatewayTreeOptionVo }) {
  if (option.group) return option.label || '-'
  return h('div', { class: 'grid min-w-0 gap-0.5' }, [
    h('span', { class: 'truncate text-sm' }, option.label || '-'),
    h('span', { class: 'truncate text-xs text-neutral-400' }, option.sn || ''),
  ])
}

async function loadGroups() {
  if (!selectedGatewayUid.value) {
    groupData.value = { defaultGroupUid: '', groupList: [] }
    return
  }
  groupLoading.value = true
  try {
    const data = await fetchVariableGroups(selectedGatewayUid.value)
    groupData.value = {
      ...data,
      groupList: normalizeGroupList(data.groupList),
    }
    selectedGroupUid.value = data.defaultGroupUid || groupData.value.groupList?.[0]?.uid || ''
    await loadCache()
    await loadCurrentTab()
  } finally {
    groupLoading.value = false
  }
}

async function loadCache() {
  if (!selectedGatewayUid.value) return
  try {
    varCache.value = await fetchVariableCache(currentGatewaySn.value || selectedGatewayUid.value)
    applyCacheToRows()
  } catch {
    varCache.value = {}
  }
}

async function loadVariables() {
  if (!selectedGatewayUid.value || !selectedGroupUid.value) return
  loading.value = true
  selectedRowKeys.value = []
  try {
    const data = await fetchVariables({
      ...query,
      gatewayUid: selectedGatewayUid.value,
      groupUid: selectedGroupUid.value,
    })
    variablePage.count = data.count
    variablePage.currentPage = data.currentPage
    variablePage.pageSize = data.pageSize
    variablePage.list = data.list || []
    applyCacheToRows()
  } finally {
    loading.value = false
  }
}

async function loadComports() {
  if (!selectedGatewayUid.value) return
  loading.value = true
  try {
    const data = await fetchComports({
      gatewayUid: selectedGatewayUid.value,
      currentPage: comportPage.currentPage,
      pageSize: comportPage.pageSize,
    })
    comportPage.count = data.count
    comportPage.currentPage = data.currentPage
    comportPage.pageSize = data.pageSize
    comportPage.list = data.list || []
  } finally {
    loading.value = false
  }
}

async function loadCurrentTab() {
  if (isComportTab.value) await loadComports()
  else await loadVariables()
}

function handleGroupChange(uid: string) {
  selectedGroupUid.value = uid
  query.currentPage = 1
  loadCurrentTab()
}

function searchVariable() {
  query.currentPage = 1
  loadVariables()
}

function resetVariable() {
  query.name = ''
  query.currentPage = 1
  query.pageSize = 50
  loadVariables()
}

function handleVariablePageChange(page: number) {
  query.currentPage = page
  loadVariables()
}

function handleVariablePageSizeChange(pageSize: number) {
  query.pageSize = pageSize
  query.currentPage = 1
  loadVariables()
}

function handleComportPageChange(page: number) {
  comportPage.currentPage = page
  loadComports()
}

function handleComportPageSizeChange(pageSize: number) {
  comportPage.pageSize = pageSize
  comportPage.currentPage = 1
  loadComports()
}

async function openVariableModal(uid?: string) {
  if (!selectedGatewayUid.value) return
  variableAddressOptions.value = []
  variableDataTypeOptions.value = []
  variableComportRef.value = null
  variableModalVisible.value = true
  assignObject(variableForm as Record<string, unknown>, emptyVariableForm() as Record<string, unknown>)
  const data = await fetchVariableForm(selectedGatewayUid.value, uid)
  assignObject(variableForm as Record<string, unknown>, {
    ...emptyVariableForm(),
    ...data,
    storeForm: { ...emptyVariableForm().storeForm, ...data.storeForm },
  } as Record<string, unknown>)
  hydrateVariableOptions()
}

async function copyVariable(uid: string) {
  await openVariableModal(uid)
  variableForm.uid = ''
  variableForm.id = null
  variableForm.name = ''
  variableForm.adsOffset = ''
  if (variableForm.storeForm) {
    variableForm.storeForm.uid = ''
    variableForm.storeForm.id = null
    variableForm.storeForm.varUid = ''
  }
}

function hydrateVariableOptions() {
  if (!variableForm.comportUid || !variableForm.comportOptions?.length) return
  const comport = variableForm.comportOptions.find((item) => item.value === variableForm.comportUid || item.uid === variableForm.comportUid) || null
  variableComportRef.value = comport
  const protocolSeriesUid = String(comport?.protocolSeriesUid || '')
  if (protocolSeriesUid && variableForm.varAddressOptionMap?.[protocolSeriesUid]) {
    variableAddressOptions.value = variableForm.varAddressOptionMap[protocolSeriesUid] || []
  }
  if (variableForm.svdUid && variableForm.dataTypeOptions?.[variableForm.svdUid]) {
    variableDataTypeOptions.value = variableForm.dataTypeOptions[variableForm.svdUid] || []
  }
}

function updateVariableComport(value: string) {
  variableAddressOptions.value = []
  variableDataTypeOptions.value = []
  variableForm.svdUid = ''
  variableForm.dataTypeUid = ''
  const comport = variableForm.comportOptions?.find((item) => item.value === value || item.uid === value) || null
  variableComportRef.value = comport
  const protocolSeriesUid = String(comport?.protocolSeriesUid || '')
  variableAddressOptions.value = variableForm.varAddressOptionMap?.[protocolSeriesUid] || []
}

function updateVariableAddress(value: string) {
  variableDataTypeOptions.value = []
  variableForm.dataTypeUid = ''
  variableDataTypeOptions.value = variableForm.dataTypeOptions?.[value] || []
}

async function confirmVariable() {
  await variableFormRef.value?.validate()
  submitting.value = true
  try {
    variableForm.groupUid = selectedGroupUid.value
    await saveVariable(variableForm)
    variableModalVisible.value = false
    await loadVariables()
  } finally {
    submitting.value = false
  }
}

function openDeleteVariable(uid: string) {
  variableForm.uid = uid
  deleteVariableVisible.value = true
}

async function confirmDeleteVariable() {
  if (!variableForm.uid) return
  await deleteVariable(variableForm.uid)
  deleteVariableVisible.value = false
  await loadVariables()
}

function ensureSelectedRows() {
  if (!selectedRowKeys.value.length) {
    message.error('请选择变量')
    return false
  }
  return true
}

async function confirmDeleteVariables() {
  if (!ensureSelectedRows()) return
  await deleteVariables(selectedRowKeys.value)
  deleteVariablesVisible.value = false
  await loadVariables()
}

async function writeRowValue(row: VarVo) {
  if (row.rwType === ReadOnlyRwType) return
  const value = String(row.controlValue ?? '')
  if (!row.uid || value === '') return
  await writeVariable(row.uid, value)
  varCache.value = {
    ...varCache.value,
    [row.uid]: value,
  }
  setRowValue(row, value)
  row.controlValue = null
}

function openMoveGroup() {
  if (!ensureSelectedRows()) return
  moveGroupForm.sourceGroupUid = selectedGroupUid.value
  moveGroupForm.targetGroupUid = ''
  moveGroupForm.varUidList = selectedRowKeys.value
  moveGroupVisible.value = true
}

async function confirmMoveGroup() {
  if (!moveGroupForm.targetGroupUid) {
    message.error('请选择目标分组')
    return
  }
  await moveVariablesToGroup(moveGroupForm)
  moveGroupVisible.value = false
  await loadVariables()
}

async function openMoveComport() {
  if (!ensureSelectedRows()) return
  assignObject(moveComportForm as Record<string, unknown>, {
    comportOptions: [],
    comportUid: '',
    createGroup: false,
    varUidList: selectedRowKeys.value,
  })
  const data = await fetchMoveVariablesToComportForm(selectedGatewayUid.value)
  Object.assign(moveComportForm, data, { varUidList: selectedRowKeys.value })
  moveComportVisible.value = true
}

async function confirmMoveComport() {
  if (!moveComportForm.comportUid) {
    message.error('请选择通讯口')
    return
  }
  await moveVariablesToComport(moveComportForm)
  moveComportVisible.value = false
  await loadGroups()
}

async function confirmSync() {
  syncLoading.value = true
  try {
    await syncGateway(selectedGatewayUid.value)
    syncConfirmVisible.value = false
    await loadCurrentTab()
  } finally {
    syncLoading.value = false
  }
}

function openGroupModal(row?: VarComportGroupVo | null) {
  groupModalVisible.value = true
  assignObject(groupForm as Record<string, unknown>, {
    gatewaySn: currentGatewaySn.value,
    gatewayUid: selectedGatewayUid.value,
    ...(row ? { uid: row.uid, name: row.name, def: row.def, sort: row.sort } : { name: '' }),
  })
}

async function confirmGroup() {
  await groupFormRef.value?.validate()
  await saveVariableGroup(groupForm)
  groupModalVisible.value = false
  await loadGroups()
}

function openDeleteGroup(row: VarComportGroupVo) {
  if (isDefaultGroup(row)) {
    message.warning('默认分组不允许删除')
    return
  }
  assignObject(groupForm as Record<string, unknown>, row as Record<string, unknown>)
  deleteGroupVisible.value = true
}

async function confirmDeleteGroup() {
  if (!groupForm.uid) return
  await deleteVariableGroup(groupForm.uid)
  deleteGroupVisible.value = false
  await loadGroups()
}

function handleGroupDragStart(row: VarComportGroupVo) {
  draggingGroupUid.value = row.uid || ''
}

function handleGroupDrop(target: VarComportGroupVo) {
  const sourceUid = draggingGroupUid.value
  if (!sourceUid || !target.uid || sourceUid === target.uid) return
  const list = [...variableGroupList.value]
  const oldSortMap = new Map(list.map((item, index) => [item.uid, Number(item.sort ?? index)]))
  const sourceIndex = list.findIndex((item) => item.uid === sourceUid)
  const targetIndex = list.findIndex((item) => item.uid === target.uid)
  if (sourceIndex < 0 || targetIndex < 0) return
  const [moved] = list.splice(sourceIndex, 1)
  list.splice(targetIndex, 0, moved)
  const nextList = list.map((item, index) => ({ ...item, sort: index }))
  groupData.value.groupList = [
    ...(groupData.value.groupList || []).filter((item) => !isVariableGroup(item)),
    ...nextList,
  ]
  draggingGroupUid.value = ''
  const changed = nextList
    .filter((item) => oldSortMap.get(item.uid) !== Number(item.sort ?? -1))
    .map((item) => ({ uid: item.uid, sort: item.sort }))
  if (changed.length) sortVariableGroups(changed).then(() => loadGroups())
}

async function exportVariables() {
  const blob = await downloadVariableExcel(selectedGatewayUid.value)
  saveBlob(blob, `变量数据-${currentGatewaySn.value || selectedGatewayUid.value}.xlsx`)
}

async function downloadTemplate() {
  const blob = await downloadVariableTemplate()
  saveBlob(blob, '变量导入模板.xlsx')
}

function saveBlob(blob: Blob, filename: string) {
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(objectUrl)
}

async function uploadExcel(options: UploadCustomRequestOptions) {
  const file = options.file.file
  if (!file) {
    options.onError()
    return
  }
  uploadLoading.value = true
  try {
    await uploadVariableExcel(selectedGatewayUid.value, selectedGroupUid.value, file)
    uploadVisible.value = false
    options.onFinish()
    await loadVariables()
  } catch {
    options.onError()
  } finally {
    uploadLoading.value = false
  }
}

function openComportSlave(row: ComportVo) {
  assignObject(comportForm as Record<string, unknown>, row as Record<string, unknown>)
  comportSlaveVisible.value = true
}

async function confirmComportSlave() {
  if (!comportForm.slavesId) {
    message.error('请输入正确的从站Id')
    return
  }
  await saveComport(comportForm)
  comportSlaveVisible.value = false
  await loadComports()
}

function openDeleteComport(row: ComportVo) {
  assignObject(comportForm as Record<string, unknown>, row as Record<string, unknown>)
  deleteComportVisible.value = true
}

async function confirmDeleteComport() {
  if (!comportForm.uid) return
  await deleteComport(comportForm.uid)
  deleteComportVisible.value = false
  await loadComports()
}

watch([selectedGatewayUid, currentGatewaySn], ([gatewayUid, gatewaySn]) => {
  cleanupRealtime()
  query.currentPage = 1
  if (gatewaySn) initRealtime(gatewaySn)
  if (!gatewayUid) {
    groupData.value = { defaultGroupUid: '', groupList: [] }
    variablePage.list = []
    variablePage.count = 0
    comportPage.list = []
    comportPage.count = 0
    return
  }
  loadGroups()
}, { immediate: true })

onMounted(() => {
  loadTree()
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
    class="gateway-variable-page"
    :class="{ 'gateway-variable-page--dark': isDark }"
  >
    <SideTreePanel
      v-model:search-value="gatewayQuery.keyword"
      :data="treeData"
      :dark="isDark"
      :loading="treeLoading"
      :selected-keys="selectedGatewayKeys"
      :render-prefix="renderTreePrefix"
      :render-label="renderTreeLabel"
      @search="loadTree(false)"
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

    <main class="variable-content">
      <header class="variable-header">
        <div class="variable-title">
          <Icon
            icon="ph:sliders-horizontal"
            class="variable-title-icon"
          />
          <div>
            <div class="text-base font-medium">变量管理</div>
            <div class="text-xs text-neutral-400">{{ currentGatewaySn || '请选择网关' }}</div>
          </div>
        </div>
        <NSpace>
          <NInput
            v-model:value="query.name"
            clearable
            class="variable-search"
            placeholder="请输入变量名称"
            :disabled="!hasGateway || isComportTab"
            @keyup.enter="searchVariable"
          />
          <NButtonGroup>
            <NButton
              secondary
              type="primary"
              :disabled="!hasGateway || isComportTab"
              @click="searchVariable"
            >
              搜索
            </NButton>
            <NButton
              secondary
              :disabled="!hasGateway || isComportTab"
              @click="resetVariable"
            >
              重置
            </NButton>
          </NButtonGroup>
          <NButton
            type="primary"
            secondary
            :disabled="!hasGateway"
            :loading="syncLoading"
            @click="syncConfirmVisible = true"
          >
            同步网关
          </NButton>
        </NSpace>
      </header>

      <NEmpty
        v-if="!hasGateway"
        class="mt-16"
        description="暂无网关，请先选择网关"
      />

      <NSpin
        v-else
        :show="groupLoading"
        class="variable-main-spin"
        content-class="variable-main-spin-content"
      >
        <NCard
          :bordered="false"
          class="variable-card"
        >
          <NTabs
            v-model:value="selectedGroupUid"
            type="line"
            class="variable-tabs"
            @update:value="handleGroupChange"
          >
            <NTabPane
              v-for="item in groupData.groupList"
              :key="item.uid || 'comport'"
              :name="item.uid || ''"
              :tab="item.name || '通讯口'"
            >
              <div class="variable-pane">
                <NDataTable
                  v-if="!isComportTab"
                  v-model:checked-row-keys="selectedRowKeys"
                  remote
                  flex-height
                  class="variable-table"
                  :columns="variableColumns"
                  :data="variablePage.list"
                  :loading="loading"
                  :row-key="(row) => row.uid || ''"
                  :pagination="false"
                  :scroll-x="1500"
                  size="small"
                />
                <NDataTable
                  v-else
                  remote
                  flex-height
                  class="variable-table"
                  :columns="comportColumns"
                  :data="comportPage.list"
                  :loading="loading"
                  :row-key="(row) => row.uid || ''"
                  :pagination="false"
                  :scroll-x="1200"
                  size="small"
                />

                <footer class="variable-footer">
                  <NSpace
                    v-if="!isComportTab"
                    class="variable-footer-actions"
                  >
                    <NButton
                      type="primary"
                      secondary
                      @click="openVariableModal('')"
                    >
                      新增变量
                    </NButton>
                    <NDropdown
                      trigger="click"
                      :options="[
                        { label: '变更分组', key: 'group' },
                        { label: '变更通讯口', key: 'comport' },
                      ]"
                      @select="(key) => (key === 'group' ? openMoveGroup() : openMoveComport())"
                    >
                      <NButton secondary>变更组</NButton>
                    </NDropdown>
                    <NDropdown
                      trigger="click"
                      :options="[
                        { label: '导入变量', key: 'import' },
                        { label: '导出变量', key: 'export' },
                        { label: '下载模板', key: 'template' },
                      ]"
                      @select="
                        (key) =>
                          key === 'import'
                            ? (uploadVisible = true)
                            : key === 'export'
                              ? exportVariables()
                              : downloadTemplate()
                      "
                    >
                      <NButton secondary>导入导出</NButton>
                    </NDropdown>
                    <NButton
                      secondary
                      @click="groupConfigVisible = true"
                    >
                      分组配置
                    </NButton>
                    <NButton
                      type="error"
                      secondary
                      @click="deleteVariablesVisible = true"
                    >
                      批量删除
                    </NButton>
                  </NSpace>
                  <NPagination
                    v-if="!isComportTab"
                    v-model:page="query.currentPage"
                    v-model:page-size="query.pageSize"
                    class="variable-footer-pagination"
                    show-size-picker
                    :page-sizes="[20, 50, 100, 200]"
                    :item-count="variablePage.count"
                    @update:page="handleVariablePageChange"
                    @update:page-size="handleVariablePageSizeChange"
                  />
                  <NPagination
                    v-else
                    v-model:page="comportPage.currentPage"
                    v-model:page-size="comportPage.pageSize"
                    class="variable-footer-pagination"
                    show-size-picker
                    :page-sizes="[10, 20, 50]"
                    :item-count="comportPage.count"
                    @update:page="handleComportPageChange"
                    @update:page-size="handleComportPageSizeChange"
                  />
                </footer>
              </div>
            </NTabPane>
          </NTabs>
        </NCard>
      </NSpin>
    </main>

    <GatewayManageModal
      v-model:show="manageModalVisible"
      :tree-data="treeData"
      @refresh="loadTree()"
    />

    <NModal
      v-model:show="variableModalVisible"
      preset="card"
      class="max-w-[900px]"
      title="变量信息"
      :mask-closable="false"
    >
      <NForm
        ref="variableFormRef"
        :model="variableForm"
        :rules="variableRules"
        label-placement="top"
      >
        <NGrid
          :cols="2"
          :x-gap="12"
        >
          <NGi>
            <NFormItem
              label="通讯口"
              path="comportUid"
            >
              <NSelect
                v-model:value="variableForm.comportUid"
                :options="variableForm.comportOptions"
                label-field="name"
                value-field="uid"
                clearable
                @update:value="updateVariableComport"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem
              label="读写类型"
              path="rwType"
            >
              <NSelect
                v-model:value="variableForm.rwType"
                :options="variableForm.rwOptions"
                clearable
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem
              label="名称"
              path="name"
            >
              <NInput
                v-model:value="variableForm.name"
                clearable
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="单位">
              <NInput
                v-model:value="variableForm.unit"
                clearable
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem
              label="地址"
              path="svdUid"
            >
              <NSelect
                v-model:value="variableForm.svdUid"
                :options="variableAddressOptions"
                clearable
                @update:value="updateVariableAddress"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem
              label="地址偏移"
              path="adsOffset"
            >
              <NInput
                v-model:value="variableForm.adsOffset"
                clearable
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem
              label="数据类型"
              path="dataTypeUid"
            >
              <NSelect
                v-model:value="variableForm.dataTypeUid"
                :options="variableDataTypeOptions"
                :placeholder="variableDataTypeOptions.length ? '请选择数据类型' : '请先选择地址'"
                clearable
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem
              label="数据精度"
              path="dataAccuracy"
            >
              <NSelect
                v-model:value="variableForm.dataAccuracy"
                :options="variableForm.dataAccuracyOptions"
                clearable
              />
            </NFormItem>
          </NGi>
          <NGi v-if="showParseDataField">
            <NFormItem label="解析倍数">
              <NInput
                v-model:value="variableForm.parseData"
                clearable
              />
            </NFormItem>
          </NGi>
        </NGrid>

        <NCollapse
          class="mt-2"
          :default-expanded-names="['settings']"
        >
          <NCollapseItem
            title="更多设置"
            name="settings"
          >
            <NFormItem
              label="存储类型"
              label-placement="left"
            >
              <NSelect
                v-model:value="variableForm.storeForm!.storeType"
                :options="variableForm.storeForm?.storeOptions"
                clearable
              />
            </NFormItem>
            <NFormItem
              v-if="variableForm.storeForm?.storeType === PeriodicStore"
              label="周期时间"
              label-placement="left"
            >
              <NSelect
                v-model:value="variableForm.storeForm.periodic"
                :options="variableForm.storeForm.periodicOptions"
              />
            </NFormItem>
            <template v-if="variableForm.storeForm?.storeType === TransformStore">
              <NFormItem
                label="上限"
                label-placement="left"
              >
                <NInput v-model:value="variableForm.storeForm.fluctuationCap" />
              </NFormItem>
              <NFormItem
                label="下限"
                label-placement="left"
              >
                <NInput v-model:value="variableForm.storeForm.fluctuationLower" />
              </NFormItem>
            </template>
            <template v-if="variableForm.storeForm?.storeType === ConditionalStore">
              <NFormItem
                label="条件"
                label-placement="left"
              >
                <NSelect
                  v-model:value="variableForm.storeForm.conditional"
                  :options="variableForm.storeForm.conditionalOptions"
                />
              </NFormItem>
              <NFormItem
                label="对比值Y"
                label-placement="left"
              >
                <NInput v-model:value="variableForm.storeForm.conditionalY" />
              </NFormItem>
              <NFormItem
                label="对比值Z"
                label-placement="left"
              >
                <NInput v-model:value="variableForm.storeForm.conditionalZ" />
              </NFormItem>
            </template>
          </NCollapseItem>
        </NCollapse>
      </NForm>
      <template #footer>
        <NFlex justify="end">
          <NButton @click="variableModalVisible = false">取消</NButton>
          <NButton
            type="primary"
            :loading="submitting"
            @click="confirmVariable"
          >
            确定
          </NButton>
        </NFlex>
      </template>
    </NModal>

    <NModal
      v-model:show="deleteVariableVisible"
      preset="dialog"
      type="error"
      title="警告"
      content="确定删除该变量吗？"
      positive-text="确定"
      negative-text="取消"
      @positive-click="confirmDeleteVariable"
    />

    <NModal
      v-model:show="deleteVariablesVisible"
      preset="dialog"
      type="error"
      title="警告"
      content="确定批量删除选中的变量吗？"
      positive-text="确定"
      negative-text="取消"
      @positive-click="confirmDeleteVariables"
    />

    <NModal
      v-model:show="moveGroupVisible"
      preset="card"
      class="max-w-[520px]"
      title="更新分组"
      :mask-closable="false"
    >
      <NForm label-placement="top">
        <NFormItem label="新分组">
          <NSelect
            v-model:value="moveGroupForm.targetGroupUid"
            :options="moveGroupOptions"
            label-field="name"
            value-field="uid"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NFlex justify="end">
          <NButton @click="moveGroupVisible = false">取消</NButton>
          <NButton
            type="primary"
            @click="confirmMoveGroup"
          >
            确定
          </NButton>
        </NFlex>
      </template>
    </NModal>

    <NModal
      v-model:show="moveComportVisible"
      preset="card"
      class="max-w-[520px]"
      title="更新通讯口"
      :mask-closable="false"
    >
      <NForm label-placement="top">
        <NFormItem label="新通讯口">
          <NSelect
            v-model:value="moveComportForm.comportUid"
            :options="moveComportForm.comportOptions"
          />
        </NFormItem>
        <NCheckbox v-model:checked="moveComportForm.createGroup">创建分组</NCheckbox>
      </NForm>
      <template #footer>
        <NFlex justify="end">
          <NButton @click="moveComportVisible = false">取消</NButton>
          <NButton
            type="primary"
            @click="confirmMoveComport"
          >
            确定
          </NButton>
        </NFlex>
      </template>
    </NModal>

    <NModal
      v-model:show="groupConfigVisible"
      preset="card"
      class="max-w-[960px]"
      title="分组配置"
      :mask-closable="false"
    >
      <div class="mb-3">
        <NButton
          type="primary"
          @click="openGroupModal(null)"
        >
          新增分组
        </NButton>
      </div>
      <div class="group-sort-table">
        <div class="group-sort-row group-sort-row--header">
          <div>拖动</div>
          <div>排序</div>
          <div>名称</div>
          <div>创建时间</div>
          <div>更新时间</div>
          <div>操作</div>
        </div>
        <div
          v-for="row in variableGroupList"
          :key="row.uid"
          class="group-sort-row"
          :class="{ 'is-dragging': draggingGroupUid === row.uid }"
          draggable="true"
          @dragstart="handleGroupDragStart(row)"
          @dragend="draggingGroupUid = ''"
          @dragover.prevent
          @drop.prevent="handleGroupDrop(row)"
        >
          <div><span class="group-drag-handle">::</span></div>
          <div>{{ row.sort ?? 0 }}</div>
          <div>
            {{ row.name || '-' }}
            <NTag
              v-if="row.def"
              size="small"
              type="info"
            >
              默认
            </NTag>
          </div>
          <div>{{ row.createTime || '-' }}</div>
          <div>{{ row.updateTime || '-' }}</div>
          <div class="table-actions">
            <NButton
              text
              type="primary"
              @click="openGroupModal(row)"
            >
              编辑
            </NButton>
            <NButton
              text
              type="error"
              :disabled="row.def"
              @click="openDeleteGroup(row)"
            >
              删除
            </NButton>
          </div>
        </div>
      </div>
    </NModal>

    <NModal
      v-model:show="groupModalVisible"
      preset="card"
      class="max-w-[520px]"
      title="分组信息"
      :mask-closable="false"
    >
      <NForm
        ref="groupFormRef"
        :model="groupForm"
        :rules="groupRules"
        label-placement="top"
      >
        <NFormItem
          label="名称"
          path="name"
        >
          <NInput
            v-model:value="groupForm.name"
            clearable
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NFlex justify="end">
          <NButton @click="groupModalVisible = false">取消</NButton>
          <NButton
            type="primary"
            @click="confirmGroup"
          >
            确定
          </NButton>
        </NFlex>
      </template>
    </NModal>

    <NModal
      v-model:show="deleteGroupVisible"
      preset="dialog"
      type="error"
      title="警告"
      content="确定删除该分组吗？"
      positive-text="确定"
      negative-text="取消"
      @positive-click="confirmDeleteGroup"
    />

    <NModal
      v-model:show="uploadVisible"
      preset="card"
      class="max-w-[620px]"
      title="上传文件"
      :mask-closable="false"
    >
      <NSpin :show="uploadLoading">
        <NUpload
          accept=".xls,.xlsx"
          :show-file-list="false"
          :custom-request="uploadExcel"
        >
          <NUploadDragger>
            <Icon
              icon="ph:archive"
              class="upload-icon"
            />
            <NText>点击或者拖动文件到该区域上传</NText>
          </NUploadDragger>
        </NUpload>
      </NSpin>
    </NModal>

    <NModal
      v-model:show="comportSlaveVisible"
      preset="card"
      class="max-w-[620px]"
      title="通讯口从站"
      :mask-closable="false"
    >
      <NForm label-placement="top">
        <NFormItem label="从站Id">
          <NInputNumber
            v-model:value="comportForm.slavesId"
            class="w-full"
            :min="1"
            :show-button="false"
          />
        </NFormItem>
        <NFormItem label="名称">
          <NInput
            :value="comportForm.name"
            disabled
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NFlex justify="end">
          <NButton @click="comportSlaveVisible = false">取消</NButton>
          <NButton
            type="primary"
            @click="confirmComportSlave"
          >
            确定
          </NButton>
        </NFlex>
      </template>
    </NModal>

    <NModal
      v-model:show="deleteComportVisible"
      preset="dialog"
      type="error"
      title="警告"
      content="确定删除该通讯节点吗？"
      positive-text="确定"
      negative-text="取消"
      @positive-click="confirmDeleteComport"
    />

    <NModal
      v-model:show="syncConfirmVisible"
      preset="dialog"
      type="info"
      title="提示"
      content="是否同步该网关数据？"
      positive-text="确定"
      negative-text="取消"
      :positive-button-props="{ loading: syncLoading }"
      @positive-click="confirmSync"
    />
  </div>
</template>

<style scoped>
.gateway-variable-page {
  box-sizing: border-box;
  display: grid;
  grid-template-columns: 300px minmax(0, 1fr);
  gap: 12px;
  height: 100%;
  min-height: 0;
  max-height: 100%;
  padding: 12px;
  overflow: hidden;
  background: rgb(250, 250, 250);
}

.gateway-tree-panel,
.variable-content {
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
  padding: 12px;
  border-bottom: 1px solid var(--n-border-color);
}

.gateway-tree-spin,
.variable-main-spin {
  min-height: 0;
  flex: 1 1 auto;
}

.gateway-tree-spin :deep(.n-spin-container),
.gateway-tree-spin :deep(.n-spin-content),
.gateway-tree-spin :deep(.gateway-tree-spin-content),
.variable-main-spin :deep(.n-spin-container),
.variable-main-spin :deep(.n-spin-content),
.variable-main-spin :deep(.variable-main-spin-content) {
  height: 100%;
  min-height: 0;
}

.gateway-tree-scroll {
  box-sizing: border-box;
  height: 100%;
  max-height: 100%;
  padding: 8px;
}

.tree-prefix-icon {
  display: inline-block;
  width: 16px;
  height: 16px;
}

.gateway-status-dot,
.var-status-dot {
  display: inline-block;
  border-radius: 999px;
}

:deep(.var-status-dot) {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 999px;
  vertical-align: middle;
}

:deep(.var-status-dot--online) {
  background: #10b981;
  box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.16);
}

:deep(.var-status-dot--offline) {
  background: #a3a3a3;
  box-shadow: 0 0 0 3px rgba(115, 115, 115, 0.14);
}

.variable-content {
  min-width: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.variable-header {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--n-border-color);
}

.variable-title {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 12px;
}

.variable-title-icon {
  box-sizing: border-box;
  width: 38px;
  height: 38px;
  padding: 8px;
  border-radius: 8px;
  background: rgba(14, 165, 233, 0.12);
  color: rgb(2, 132, 199);
}

.variable-search {
  width: 220px;
}

.variable-card {
  height: 100%;
  overflow: hidden;
}

.variable-card :deep(.n-card__content),
.variable-card :deep(.n-card-content) {
  height: 100%;
  min-height: 0;
  padding: 0;
}

.variable-tabs {
  height: 100%;
}

.variable-tabs :deep(.n-tabs-pane-wrapper),
.variable-tabs :deep(.n-tab-pane) {
  height: 100%;
  min-height: 0;
}

.variable-tabs :deep(.n-tabs-nav) {
  padding: 0 12px;
}

.variable-pane {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  padding: 0 12px 12px;
}

.variable-table {
  min-height: 0;
  flex: 1 1 auto;
}

.variable-footer {
  flex: 0 0 auto;
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 12px;
  align-items: center;
  padding-top: 10px;
}

.variable-footer-actions {
  flex: 0 1 auto;
  flex-wrap: nowrap !important;
  min-width: min(100%, max-content);
}

.variable-footer-pagination {
  flex: 0 0 auto;
  margin-left: auto;
}

.table-actions {
  display: inline-flex;
  align-items: center;
  justify-content: flex-start;
  gap: 14px;
  white-space: nowrap;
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

.group-sort-table {
  max-height: 520px;
  overflow: auto;
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
}

.group-sort-row {
  display: grid;
  grid-template-columns: 72px 88px minmax(180px, 1.2fr) minmax(180px, 1fr) minmax(180px, 1fr) 150px;
  min-width: 900px;
  min-height: 46px;
  align-items: center;
  border-bottom: 1px solid var(--n-border-color);
}

.group-sort-row > div {
  min-width: 0;
  padding: 0 12px;
  overflow: hidden;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.group-sort-row--header {
  position: sticky;
  top: 0;
  z-index: 1;
  background: var(--n-color);
  font-weight: 600;
}

.group-sort-row.is-dragging {
  opacity: 0.7;
}

.group-drag-handle {
  display: inline-flex;
  width: 28px;
  height: 28px;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: rgba(148, 163, 184, 0.18);
  cursor: grab;
  user-select: none;
}

.upload-icon {
  display: block;
  width: 48px;
  height: 48px;
  margin: 0 auto 12px;
  color: rgb(2, 132, 199);
}

.gateway-variable-page--dark {
  background: rgb(23, 23, 23);
}

.gateway-variable-page--dark .gateway-tree-panel,
.gateway-variable-page--dark .variable-content {
  background: rgb(38, 38, 38);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.24);
}

@media (max-width: 1100px) {
  .gateway-variable-page {
    grid-template-columns: 1fr;
    overflow: auto;
  }

  .gateway-tree-scroll {
    height: 360px;
    max-height: 360px;
  }

  .variable-header {
    flex-direction: column;
    align-items: stretch;
  }

  .variable-footer-actions {
    flex-wrap: wrap !important;
    min-width: 0;
  }
}
</style>
