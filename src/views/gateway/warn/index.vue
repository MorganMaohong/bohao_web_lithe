<script setup lang="ts">
import type { DataTableColumns, FormInst, FormRules, TreeOption } from 'naive-ui'
import { Icon } from '@iconify/vue'
import {
  NButton,
  NButtonGroup,
  NCard,
  NCheckbox,
  NCollapse,
  NCollapseItem,
  NDataTable,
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
  NRadio,
  NRadioGroup,
  NSelect,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  useMessage,
} from 'naive-ui'
import { computed, h, onMounted, reactive, ref, useTemplateRef, watch } from 'vue'

import GatewayManageModal from '@/components/business/GatewayManageModal.vue'
import GatewayTreeActions from '@/components/business/GatewayTreeActions.vue'
import SideTreePanel from '@/components/business/SideTreePanel.vue'
import {
  ContrastDictionary,
  RecordRuleDictionary,
  WarnTypeDictionary,
  deleteWarn,
  deleteWarnGroup,
  deleteWarns,
  fetchGateways,
  fetchWarnForm,
  fetchWarnGroups,
  fetchWarns,
  moveWarnsToGroup,
  saveWarn,
  saveWarnGroup,
  sortWarnGroups,
} from '@/api'
import type {
  GatewayTreeOptionVo,
  UpdateWarnByGroupForm,
  WarnForm,
  WarnGroupData,
  WarnGroupForm,
  WarnGroupSortForm,
  WarnGroupVo,
  WarnQuery,
  WarnVo,
} from '@/api'
import { toRefsPreferencesStore } from '@/stores'
import { toRefsGatewayStore, useGatewayStore } from '@/stores/gateway'

const message = useMessage()
const { isDark } = toRefsPreferencesStore()
const warnFormRef = useTemplateRef<FormInst>('warnFormRef')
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
const submitting = ref(false)
const selectedGroupUid = ref('')
const groupData = ref<WarnGroupData>({ defaultGroupUid: '', groupList: [] })
const selectedRowKeys = ref<string[]>([])
const draggingGroupUid = ref('')

const query = reactive<WarnQuery>({
  currentPage: 1,
  pageSize: 10,
  name: '',
})

const warnPage = reactive({
  count: 0,
  currentPage: 1,
  pageSize: 10,
  list: [] as WarnVo[],
})

const warnModalVisible = ref(false)
const deleteWarnVisible = ref(false)
const deleteWarnsVisible = ref(false)
const moveGroupVisible = ref(false)
const groupConfigVisible = ref(false)
const groupModalVisible = ref(false)
const deleteGroupVisible = ref(false)

const warnForm = reactive<WarnForm>(emptyWarnForm())
const moveGroupForm = reactive<UpdateWarnByGroupForm>({})
const groupForm = reactive<WarnGroupForm>({})

const zRequired = computed(() => warnStrategyHasZ(warnForm.warnStrategyType))
const hasGateway = computed(() => !!selectedGatewayUid.value)
const warnGroupList = computed(() => normalizeGroupList(groupData.value.groupList).filter((item) => !!item.uid))
const moveGroupOptions = computed(() => warnGroupList.value.filter((item) => item.uid !== selectedGroupUid.value))

const warnRules: FormRules = {
  name: { required: true, message: '请输入报警详情', trigger: ['input', 'blur'] },
  type: { required: true, message: '请选择报警类型', trigger: 'change' },
  groupUid: { required: true, message: '请选择报警分组', trigger: 'change' },
  severityType: { required: true, message: '请选择严重级别', trigger: 'change' },
  x: { required: true, message: '请选择报警变量或状态', trigger: 'change' },
  warnStrategyType: { required: true, message: '请选择报警规则', trigger: 'change' },
  confirmStrategyType: { required: true, message: '请选择确认规则', trigger: 'change' },
  contrastType: { required: true, message: '请选择对比值类型', trigger: 'change' },
  y: { required: true, message: '请填写或选择Y值', trigger: ['input', 'change', 'blur'] },
  z: {
    trigger: ['input', 'change', 'blur'],
    validator: () => {
      if (!zRequired.value || warnForm.z) return true
      if (warnForm.contrastType === ContrastDictionary.CONST) return new Error('请输入对比值Z')
      if (warnForm.contrastType === ContrastDictionary.VAR) return new Error('请选择对比值Z')
      return true
    },
  },
  recordVarUid: { required: true, message: '请选择记录的变量', trigger: 'change' },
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

const warnTypeLabels: Record<string, string> = {
  [WarnTypeDictionary.VAR]: '变量报警',
  [WarnTypeDictionary.GATEWAY_STATUS]: '网关状态报警',
  [WarnTypeDictionary.COMPORT_STATUS]: '通讯口状态报警',
}

const severityLabels: Record<string, string> = {
  normal: '一般',
  important: '重要',
  express: '紧急',
}

const contrastLabels: Record<string, string> = {
  [ContrastDictionary.CONST]: '常数',
  [ContrastDictionary.VAR]: '变量',
}

const recordRuleLabels: Record<string, string> = {
  notValue: '不上传值',
  upValue: '上传自己的值',
  [RecordRuleDictionary.UP_VAR]: '上传选定的变量',
}

function displayText(value?: string | number | null) {
  return value === undefined || value === null || value === '' ? '-' : String(value)
}

const warnColumns: DataTableColumns<WarnVo> = [
  { type: 'selection', width: 48, fixed: 'left' },
  { title: '报警详情', key: 'name', minWidth: 150, ellipsis: { tooltip: true } },
  { title: '所属变量', key: 'propertyXName', minWidth: 180, ellipsis: { tooltip: true } },
  {
    title: '报警类型',
    key: 'type',
    minWidth: 130,
    ellipsis: { tooltip: true },
    render: (row) => warnTypeLabels[row.type || ''] || displayText(row.type),
  },
  {
    title: '严重级别',
    key: 'severityType',
    minWidth: 110,
    ellipsis: { tooltip: true },
    render: (row) => row.severityName || severityLabels[row.severityType || ''] || displayText(row.severityType),
  },
  { title: '报警规则', key: 'warnStrategyName', minWidth: 180, ellipsis: { tooltip: true } },
  { title: '确认规则', key: 'confirmStrategyName', minWidth: 180, ellipsis: { tooltip: true } },
  {
    title: '对比类型',
    key: 'contrastType',
    minWidth: 110,
    ellipsis: { tooltip: true },
    render: (row) => row.contrastName || contrastLabels[row.contrastType || ''] || displayText(row.contrastType),
  },
  {
    title: 'Y值',
    key: 'propertyYName',
    minWidth: 140,
    ellipsis: { tooltip: true },
    render: (row) => displayText(row.propertyYName || row.y),
  },
  {
    title: 'Z值',
    key: 'propertyZName',
    minWidth: 140,
    ellipsis: { tooltip: true },
    render: (row) => displayText(row.propertyZName || row.z),
  },
  {
    title: '记录规则',
    key: 'recordStrategyType',
    minWidth: 150,
    ellipsis: { tooltip: true },
    render: (row) =>
      row.recordStrategyName || recordRuleLabels[row.recordStrategyType || ''] || displayText(row.recordStrategyType),
  },
  {
    title: '延迟推送(秒)',
    key: 'delayedTime',
    minWidth: 130,
    align: 'center',
    render: (row) => row.delayedTime ?? '-',
  },
  { title: '报警恢复消息', key: 'recoveryRemark', minWidth: 180, ellipsis: { tooltip: true } },
  { title: '创建时间', key: 'createTime', minWidth: 170, ellipsis: { tooltip: true } },
  { title: '更新时间', key: 'updateTime', minWidth: 170, ellipsis: { tooltip: true } },
  {
    title: '操作',
    key: 'actions',
    width: 160,
    fixed: 'right',
    render: (row) =>
      h('div', { class: 'table-actions', style: tableActionStyle }, [
        h(NButton, { text: true, type: 'primary', onClick: () => openWarnModal(row.uid || '') }, () => '编辑'),
        h(NButton, { text: true, type: 'info', onClick: () => copyWarn(row.uid || '') }, () => '复制'),
        h(NButton, { text: true, type: 'error', onClick: () => openDeleteWarn(row.uid || '') }, () => '删除'),
      ]),
  },
]

function emptyWarnForm(): WarnForm {
  return {
    alarmRecovery: false,
    confirmStrategyOptions: [],
    contrastOptions: [],
    delayedPush: false,
    groupOptions: [],
    groupUid: '',
    name: '',
    recordStrategyOptions: [],
    settingComportStatusOptions: [],
    settingGatewayStatusOptions: [],
    severityOptions: [],
    type: WarnTypeDictionary.VAR,
    typeOptions: [],
    varOptions: [],
    warnStrategyOptions: [],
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

function normalizeGroupList(list?: WarnGroupVo[]) {
  return [...(list || [])]
    .map((item, index) => ({
      ...item,
      sort: Number.isFinite(Number(item.sort)) ? Number(item.sort) : index,
    }))
    .sort((a, b) => Number(a.sort || 0) - Number(b.sort || 0))
}

function isDefaultGroup(row?: WarnGroupVo | WarnGroupForm) {
  return !!row?.def
}

function warnStrategyHasZ(value?: string | null) {
  return String(value || '').includes('z')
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
    const data = await fetchWarnGroups(selectedGatewayUid.value)
    groupData.value = {
      ...data,
      groupList: normalizeGroupList(data.groupList),
    }
    selectedGroupUid.value = data.defaultGroupUid || groupData.value.groupList?.[0]?.uid || ''
    await loadWarns()
  } finally {
    groupLoading.value = false
  }
}

async function loadWarns() {
  if (!selectedGatewayUid.value || !selectedGroupUid.value) return
  loading.value = true
  selectedRowKeys.value = []
  try {
    const data = await fetchWarns({
      ...query,
      gatewayUid: selectedGatewayUid.value,
      groupUid: selectedGroupUid.value,
    })
    warnPage.count = data.count || 0
    warnPage.currentPage = data.currentPage || query.currentPage
    warnPage.pageSize = data.pageSize || query.pageSize
    warnPage.list = data.list || []
  } finally {
    loading.value = false
  }
}

function handleGroupChange(uid: string) {
  selectedGroupUid.value = uid
  query.currentPage = 1
  loadWarns()
}

function searchWarn() {
  query.currentPage = 1
  loadWarns()
}

function resetWarn() {
  query.name = ''
  query.currentPage = 1
  query.pageSize = 10
  loadWarns()
}

function handleWarnPageChange(page: number) {
  query.currentPage = page
  loadWarns()
}

function handleWarnPageSizeChange(pageSize: number) {
  query.pageSize = pageSize
  query.currentPage = 1
  loadWarns()
}

async function openWarnModal(uid?: string) {
  if (!selectedGatewayUid.value) return
  warnModalVisible.value = true
  assignObject(warnForm as Record<string, unknown>, emptyWarnForm() as Record<string, unknown>)
  const data = await fetchWarnForm(selectedGatewayUid.value, uid)
  assignObject(warnForm as Record<string, unknown>, {
    ...emptyWarnForm(),
    ...data,
    groupUid: data.groupUid || selectedGroupUid.value,
  } as Record<string, unknown>)
}

async function copyWarn(uid: string) {
  await openWarnModal(uid)
  warnForm.uid = ''
  warnForm.id = null
}

function handleWarnTypeChange() {
  warnForm.x = null
  warnForm.y = null
  warnForm.z = null
}

function handleWarnStrategyChange(value?: string | null) {
  if (!warnStrategyHasZ(value)) warnForm.z = null
}

function handleContrastChange() {
  warnForm.y = null
  warnForm.z = null
}

async function confirmWarn() {
  await warnFormRef.value?.validate()
  submitting.value = true
  try {
    await saveWarn(warnForm)
    warnModalVisible.value = false
    await loadWarns()
  } finally {
    submitting.value = false
  }
}

function openDeleteWarn(uid: string) {
  warnForm.uid = uid
  deleteWarnVisible.value = true
}

async function confirmDeleteWarn() {
  if (!warnForm.uid) return
  await deleteWarn(warnForm.uid)
  deleteWarnVisible.value = false
  await loadWarns()
}

function ensureSelectedRows() {
  if (!selectedRowKeys.value.length) {
    message.error('请选择报警')
    return false
  }
  return true
}

function openMoveGroup() {
  if (!ensureSelectedRows()) return
  assignObject(moveGroupForm as Record<string, unknown>, {})
  moveGroupVisible.value = true
}

async function confirmMoveGroup() {
  if (!moveGroupForm.targetGroupUid) {
    message.error('请选择目标分组')
    return
  }
  await moveWarnsToGroup({
    sourceGroupUid: selectedGroupUid.value,
    targetGroupUid: moveGroupForm.targetGroupUid,
    warnUidList: selectedRowKeys.value,
  })
  moveGroupVisible.value = false
  await loadWarns()
}

async function confirmDeleteWarns() {
  if (!ensureSelectedRows()) return
  await deleteWarns(selectedRowKeys.value)
  deleteWarnsVisible.value = false
  await loadWarns()
}

function openGroupModal(row?: WarnGroupVo | null) {
  assignObject(groupForm as Record<string, unknown>, {
    ...(row ? { uid: row.uid, name: row.name, def: row.def } : { name: '' }),
    gatewayUid: selectedGatewayUid.value,
    gatewaySn: currentGatewaySn.value,
  } as Record<string, unknown>)
  groupModalVisible.value = true
}

function openDeleteGroup(row: WarnGroupVo) {
  if (isDefaultGroup(row)) {
    message.warning('默认分组不允许删除')
    return
  }
  assignObject(groupForm as Record<string, unknown>, row as Record<string, unknown>)
  deleteGroupVisible.value = true
}

async function confirmGroup() {
  await groupFormRef.value?.validate()
  await saveWarnGroup(groupForm)
  groupModalVisible.value = false
  await loadGroups()
}

async function confirmDeleteGroup() {
  if (!groupForm.uid) return
  await deleteWarnGroup(groupForm.uid)
  deleteGroupVisible.value = false
  await loadGroups()
}

function handleGroupDragStart(row: WarnGroupVo) {
  draggingGroupUid.value = row.uid || ''
}

function handleGroupDrop(target: WarnGroupVo) {
  const sourceUid = draggingGroupUid.value
  if (!sourceUid || !target.uid || sourceUid === target.uid) return
  const list = warnGroupList.value
  const oldSortMap = new Map(list.map((item, index) => [item.uid, Number(item.sort ?? index)]))
  const sourceIndex = list.findIndex((item) => item.uid === sourceUid)
  const targetIndex = list.findIndex((item) => item.uid === target.uid)
  if (sourceIndex < 0 || targetIndex < 0) return
  const [moved] = list.splice(sourceIndex, 1)
  list.splice(targetIndex, 0, moved)
  const nextList = list.map((item, index) => ({ ...item, sort: index }))
  groupData.value.groupList = nextList
  draggingGroupUid.value = ''
  const changedList: WarnGroupSortForm[] = nextList
    .filter((item) => !!item.uid)
    .filter((item) => oldSortMap.get(item.uid) !== Number(item.sort ?? -1))
    .map((item) => ({ uid: item.uid || undefined, sort: item.sort }))
  if (!changedList.length) return
  sortWarnGroups(changedList).then(() => {
    message.success('分组排序已更新')
    loadGroups()
  })
}

watch(selectedGatewayUid, () => {
  query.currentPage = 1
  loadGroups()
}, { immediate: true })

onMounted(() => {
  loadTree()
})
</script>

<template>
  <div
    class="gateway-warn-page"
    :class="{ 'gateway-warn-page--dark': isDark }"
  >
    <SideTreePanel
      v-model:search-value="gatewayQuery.keyword"
      :data="treeData"
      :dark="isDark"
      :loading="treeLoading"
      :selected-keys="selectedGatewayKeys"
      :render-prefix="renderTreePrefix"
      :render-label="renderTreeLabel"
      @search="() => loadTree(false)"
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

    <main class="warn-content">
      <header class="warn-header">
        <div class="warn-title">
          <Icon
            icon="ph:warning-circle"
            class="warn-title-icon"
          />
          <div>
            <div class="text-base font-medium">报警管理</div>
            <div class="text-xs text-neutral-400">{{ currentGatewaySn || '请选择网关' }}</div>
          </div>
        </div>
        <NSpace>
          <NInput
            v-model:value="query.name"
            clearable
            class="warn-search"
            placeholder="请输入报警详情"
            :disabled="!hasGateway"
            @keyup.enter="searchWarn"
          />
          <NButtonGroup>
            <NButton
              secondary
              type="primary"
              :disabled="!hasGateway"
              @click="searchWarn"
            >
              搜索
            </NButton>
            <NButton
              secondary
              :disabled="!hasGateway"
              @click="resetWarn"
            >
              重置
            </NButton>
          </NButtonGroup>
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
        class="warn-main-spin"
        content-class="warn-main-spin-content"
      >
        <NCard
          :bordered="false"
          class="warn-card"
        >
          <NTabs
            v-model:value="selectedGroupUid"
            type="line"
            class="warn-tabs"
            @update:value="handleGroupChange"
          >
            <NTabPane
              v-for="item in groupData.groupList"
              :key="item.uid || 'warn-group'"
              :name="item.uid || ''"
              :tab="item.name || '-'"
            >
              <div class="warn-pane">
                <NDataTable
                  v-model:checked-row-keys="selectedRowKeys"
                  remote
                  flex-height
                  class="warn-table"
                  :columns="warnColumns"
                  :data="warnPage.list"
                  :loading="loading"
                  :row-key="(row) => row.uid || ''"
                  :pagination="false"
                  :scroll-x="2300"
                  size="small"
                />

                <footer class="warn-footer">
                  <NSpace>
                    <NButton
                      type="primary"
                      secondary
                      @click="openWarnModal('')"
                    >
                      新增报警
                    </NButton>
                    <NButton
                      secondary
                      @click="openMoveGroup"
                    >
                      变更分组
                    </NButton>
                    <NButton
                      secondary
                      @click="groupConfigVisible = true"
                    >
                      分组配置
                    </NButton>
                    <NButton
                      type="error"
                      secondary
                      @click="deleteWarnsVisible = true"
                    >
                      批量删除
                    </NButton>
                  </NSpace>
                  <NPagination
                    v-model:page="query.currentPage"
                    v-model:page-size="query.pageSize"
                    show-size-picker
                    :item-count="warnPage.count"
                    :page-sizes="[10, 20, 50, 100]"
                    @update:page="handleWarnPageChange"
                    @update:page-size="handleWarnPageSizeChange"
                  />
                </footer>
              </div>
            </NTabPane>
          </NTabs>
        </NCard>
      </NSpin>
    </main>

    <NModal
      v-model:show="warnModalVisible"
      preset="card"
      class="max-w-[1024px]"
      title="报警信息"
      :mask-closable="false"
    >
      <NForm
        ref="warnFormRef"
        :model="warnForm"
        :rules="warnRules"
        label-placement="top"
      >
        <NCollapse :default-expanded-names="['basic', 'more']">
          <NCollapseItem
            title="基本设置"
            name="basic"
          >
            <NGrid
              :cols="2"
              :x-gap="12"
            >
              <NGi>
                <NFormItem
                  label="报警详情"
                  path="name"
                >
                  <NInput
                    v-model:value="warnForm.name"
                    clearable
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem
                  label="报警类型"
                  path="type"
                >
                  <NSelect
                    v-model:value="warnForm.type"
                    :options="warnForm.typeOptions"
                    clearable
                    :disabled="!!warnForm.uid"
                    @update:value="handleWarnTypeChange"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem
                  label="报警分组"
                  path="groupUid"
                >
                  <NSelect
                    v-model:value="warnForm.groupUid"
                    :options="warnForm.groupOptions"
                    filterable
                    clearable
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem
                  label="严重级别"
                  path="severityType"
                >
                  <NSelect
                    v-model:value="warnForm.severityType"
                    :options="warnForm.severityOptions"
                    filterable
                    clearable
                  />
                </NFormItem>
              </NGi>
              <template v-if="warnForm.type === WarnTypeDictionary.VAR">
                <NGi>
                  <NFormItem
                    label="所属变量"
                    path="x"
                  >
                    <NSelect
                      v-model:value="warnForm.x"
                      :options="warnForm.varOptions"
                      filterable
                      clearable
                    />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem
                    label="报警规则"
                    path="warnStrategyType"
                  >
                    <NSelect
                      v-model:value="warnForm.warnStrategyType"
                      :options="warnForm.warnStrategyOptions"
                      filterable
                      clearable
                      @update:value="handleWarnStrategyChange"
                    />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem
                    label="确认规则"
                    path="confirmStrategyType"
                  >
                    <NRadioGroup v-model:value="warnForm.confirmStrategyType">
                      <NSpace>
                        <NRadio
                          v-for="item in warnForm.confirmStrategyOptions"
                          :key="String(item.value)"
                          :value="String(item.value)"
                        >
                          {{ item.label }}
                        </NRadio>
                      </NSpace>
                    </NRadioGroup>
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem
                    label="对比值类型"
                    path="contrastType"
                  >
                    <NSelect
                      v-model:value="warnForm.contrastType"
                      :options="warnForm.contrastOptions"
                      filterable
                      clearable
                      @update:value="handleContrastChange"
                    />
                  </NFormItem>
                </NGi>
                <NGi v-if="warnForm.contrastType === ContrastDictionary.CONST">
                  <NFormItem
                    label="Y值"
                    path="y"
                  >
                    <NInput
                      v-model:value="warnForm.y"
                      clearable
                    />
                  </NFormItem>
                </NGi>
                <NGi v-else-if="warnForm.contrastType === ContrastDictionary.VAR">
                  <NFormItem
                    label="Y值"
                    path="y"
                  >
                    <NSelect
                      v-model:value="warnForm.y"
                      :options="warnForm.varOptions"
                      filterable
                      clearable
                    />
                  </NFormItem>
                </NGi>
                <NGi v-if="zRequired && warnForm.contrastType === ContrastDictionary.CONST">
                  <NFormItem
                    label="Z值"
                    path="z"
                  >
                    <NInput
                      v-model:value="warnForm.z"
                      clearable
                    />
                  </NFormItem>
                </NGi>
                <NGi v-else-if="zRequired && warnForm.contrastType === ContrastDictionary.VAR">
                  <NFormItem
                    label="Z值"
                    path="z"
                  >
                    <NSelect
                      v-model:value="warnForm.z"
                      :options="warnForm.varOptions"
                      filterable
                      clearable
                    />
                  </NFormItem>
                </NGi>
              </template>
              <template v-else-if="warnForm.type === WarnTypeDictionary.GATEWAY_STATUS">
                <NGi>
                  <NFormItem
                    label="选择状态"
                    path="x"
                  >
                    <NSelect
                      v-model:value="warnForm.x"
                      :options="warnForm.settingGatewayStatusOptions"
                      clearable
                    />
                  </NFormItem>
                </NGi>
              </template>
              <template v-else-if="warnForm.type === WarnTypeDictionary.COMPORT_STATUS">
                <NGi>
                  <NFormItem
                    label="选择状态"
                    path="x"
                  >
                    <NSelect
                      v-model:value="warnForm.x"
                      :options="warnForm.settingComportStatusOptions"
                      clearable
                    />
                  </NFormItem>
                </NGi>
              </template>
            </NGrid>
          </NCollapseItem>
          <NCollapseItem
            v-if="warnForm.type === WarnTypeDictionary.VAR"
            title="更多设置"
            name="more"
          >
            <NGrid
              :cols="2"
              :x-gap="12"
            >
              <NGi>
                <NFormItem label="推送规则">
                  <div class="warn-setting-block">
                    <NCheckbox
                      v-model:checked="warnForm.delayedPush"
                      @update:checked="(value) => !value && (warnForm.delayedTime = null)"
                    >
                      延迟推送
                    </NCheckbox>
                    <NInputNumber
                      v-model:value="warnForm.delayedTime"
                      class="w-full"
                      :disabled="!warnForm.delayedPush"
                      clearable
                      :min="0"
                      placeholder="请输入间隔时间(秒)"
                    />
                  </div>
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="恢复消息">
                  <div class="warn-setting-block">
                    <NCheckbox
                      v-model:checked="warnForm.alarmRecovery"
                      @update:checked="(value) => !value && (warnForm.recoveryRemark = null)"
                    >
                      报警恢复消息
                    </NCheckbox>
                    <NInput
                      v-model:value="warnForm.recoveryRemark"
                      :disabled="!warnForm.alarmRecovery"
                      placeholder="请输入恢复消息"
                      clearable
                    />
                  </div>
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="报警记录规则">
                  <NSelect
                    v-model:value="warnForm.recordStrategyType"
                    :options="warnForm.recordStrategyOptions"
                    clearable
                  />
                </NFormItem>
              </NGi>
              <NGi v-if="warnForm.recordStrategyType === RecordRuleDictionary.UP_VAR">
                <NFormItem
                  label="记录变量"
                  path="recordVarUid"
                >
                  <NSelect
                    v-model:value="warnForm.recordVarUid"
                    :options="warnForm.varOptions"
                    clearable
                    filterable
                  />
                </NFormItem>
              </NGi>
            </NGrid>
          </NCollapseItem>
        </NCollapse>
      </NForm>
      <template #footer>
        <NFlex justify="end">
          <NButton @click="warnModalVisible = false">取消</NButton>
          <NButton
            type="primary"
            :loading="submitting"
            @click="confirmWarn"
          >
            确定
          </NButton>
        </NFlex>
      </template>
    </NModal>

    <NModal
      v-model:show="deleteWarnVisible"
      preset="dialog"
      type="error"
      title="警告"
      content="确定删除该报警吗？"
      positive-text="确定"
      negative-text="取消"
      @positive-click="confirmDeleteWarn"
    />

    <NModal
      v-model:show="deleteWarnsVisible"
      preset="dialog"
      type="error"
      title="警告"
      content="确定批量删除选中的报警吗？"
      positive-text="确定"
      negative-text="取消"
      @positive-click="confirmDeleteWarns"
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
          v-for="row in warnGroupList"
          :key="row.uid || row.name"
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
              class="ml-2"
            >
              默认
            </NTag>
          </div>
          <div>{{ row.createTime || '-' }}</div>
          <div>{{ row.updateTime || '-' }}</div>
          <div>
            <NSpace justify="center">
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
                :disabled="isDefaultGroup(row)"
                @click="openDeleteGroup(row)"
              >
                删除
              </NButton>
            </NSpace>
          </div>
        </div>
        <NEmpty
          v-if="!warnGroupList.length"
          description="暂无分组"
        />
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

    <GatewayManageModal
      v-model:show="manageModalVisible"
      :tree-data="treeData"
      @refresh="loadTree()"
    />
  </div>
</template>

<style scoped>
.gateway-warn-page {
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

.gateway-warn-page--dark {
  background: rgb(23, 23, 23);
}

.warn-content {
  min-height: 0;
  border-radius: 8px;
  background: rgb(255, 255, 255);
  box-shadow: 0 8px 28px rgba(15, 23, 42, 0.06);
  overflow: hidden;
}

.tree-prefix-icon {
  display: inline-block;
  width: 16px;
  height: 16px;
  color: rgb(2, 132, 199);
}

.warn-content {
  display: flex;
  flex-direction: column;
}

.warn-header {
  flex: 0 0 auto;
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: center;
  padding: 16px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.16);
}

.warn-title {
  display: flex;
  gap: 12px;
  align-items: center;
}

.warn-title-icon {
  box-sizing: border-box;
  width: 38px;
  height: 38px;
  padding: 8px;
  border-radius: 8px;
  background: rgba(14, 165, 233, 0.12);
  color: rgb(2, 132, 199);
}

.warn-search {
  width: 220px;
}

.warn-main-spin,
.warn-main-spin :deep(.n-spin-content),
.warn-main-spin-content {
  min-height: 0;
  flex: 1 1 auto;
}

.warn-main-spin {
  height: 100%;
  overflow: hidden;
}

.warn-main-spin :deep(.warn-main-spin-content) {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.warn-card {
  flex: 1 1 auto;
  height: 100%;
  min-height: 0;
  overflow: hidden;
}

.warn-card :deep(.n-card__content),
.warn-card :deep(.n-card-content) {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  padding: 0;
}

.warn-tabs {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.warn-tabs :deep(.n-tabs-pane-wrapper),
.warn-tabs :deep(.n-tab-pane) {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  height: 100%;
  min-height: 0;
  overflow: hidden;
}

.warn-tabs :deep(.n-tabs-nav) {
  padding: 0 12px;
}

.warn-pane {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  height: 100%;
  min-height: 0;
  padding: 0 12px 12px;
  overflow: hidden;
}

.warn-table {
  min-height: 0;
  flex: 1 1 auto;
}

.warn-footer {
  flex: 0 0 auto;
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 12px;
  align-items: center;
  padding-top: 10px;
}

.table-actions {
  display: inline-flex;
  align-items: center;
  justify-content: flex-start;
  gap: 14px;
  white-space: nowrap;
}

.warn-setting-block {
  display: grid;
  width: 100%;
  gap: 10px;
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
  background: rgba(32, 128, 240, 0.08);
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

.gateway-warn-page--dark .warn-content {
  background: rgb(38, 38, 38);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.24);
}

@media (max-width: 760px) {
  .gateway-warn-page {
    grid-template-columns: 1fr;
    overflow: auto;
  }
}
</style>
