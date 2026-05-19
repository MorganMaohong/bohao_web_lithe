<script setup lang="tsx">
import {
  NButton,
  NCard,
  NCheckbox,
  NDataTable,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NScrollbar,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NTransfer,
  NTreeSelect,
  useMessage,
} from 'naive-ui'
import { computed, onMounted, reactive, ref, useTemplateRef } from 'vue'

import {
  FlowDefinitionApprovalModeOptions,
  FlowDefinitionApprovalTypeOptions,
  FlowDefinitionNodeTypeOptions,
  FlowDefinitionNotifyModeOptions,
  FlowDefinitionNotifyTypeOptions,
  FlowDefinitionTypeOptions,
  deleteFlowDefinition,
  fetchFlowDefinitionForm,
  fetchFlowDefinitions,
  saveFlowDefinition,
  toggleFlowDefinitionActive,
  type ApprovalMode,
  type FlowDefinition,
  type FlowDefinitionForm,
  type FlowDefinitionQuery,
  type FlowNode,
  type FlowNodeForm,
  type FlowNodeConfig,
  type NotifyMode,
} from '@/api/flowDefinition'
import type { OptionVo } from '@/api/systemUser'
import { useComponentModifier } from '@/composables'

import type { DataTableColumns, FormInst, FormRules, PaginationProps } from 'naive-ui'

defineOptions({
  name: 'SystemFlow',
})

const message = useMessage()
const { getPopconfirmModifier } = useComponentModifier()
const formRef = useTemplateRef<FormInst>('formRef')

const loading = ref(false)
const saving = ref(false)
const nodeModalVisible = ref(false)
const flowModalVisible = ref(false)
const nodeTypeModalVisible = ref(false)
const rows = ref<FlowDefinition[]>([])
const total = ref(0)
const editingNodeIndex = ref(-1)
const approveMode = ref<ApprovalMode>(FlowDefinitionApprovalModeOptions.USER)
const notifyMode = ref<NotifyMode>(FlowDefinitionNotifyModeOptions.USER)

const query = reactive<FlowDefinitionQuery>({
  currentPage: 1,
  pageSize: 10,
  name: '',
  type: '',
})

const form = reactive<FlowDefinitionForm>(emptyForm())
const nodeForm = reactive<FlowNodeForm>(emptyNodeForm())

const modalTitle = computed(() => (form.uid ? '编辑流程' : '新增流程'))
const nodeModalTitle = computed(() => {
  const prefix = editingNodeIndex.value >= 0 ? '编辑' : '新增'
  return `${prefix}${nodeTypeLabels[nodeForm.nodeType || 'approve'] || ''}节点`
})
const transferUserOptions = computed(() =>
  (form.userOptions || []).map((item) => ({
    ...item,
    label: item.label || item.value || '-',
    value: item.value || '',
  })),
)

const pagination = computed<PaginationProps>(() => ({
  page: query.currentPage,
  pageSize: query.pageSize,
  itemCount: total.value,
  showSizePicker: true,
  pageSizes: [10, 20, 50],
  onUpdatePage: (page) => {
    query.currentPage = page
    loadList()
  },
  onUpdatePageSize: (pageSize) => {
    query.pageSize = pageSize
    query.currentPage = 1
    loadList()
  },
}))

const rules: FormRules = {
  name: [{ required: true, message: '请输入流程名称', trigger: ['input', 'blur'] }],
  type: [{ required: true, message: '请选择流程类型', trigger: ['change'] }],
}

const nodeTypeLabels: Record<string, string> = {
  start: '开始',
  end: '结束',
  approve: '审批',
  notify: '抄送',
  condition: '条件分支',
}

const nodeTypeTagTypes: Record<string, 'success' | 'error' | 'warning' | 'info' | 'default'> = {
  start: 'success',
  end: 'error',
  approve: 'warning',
  notify: 'default',
  condition: 'info',
}

const fallbackNodeTypeOptions: OptionVo[] = [
  { label: '审批', value: FlowDefinitionNodeTypeOptions.APPROVE },
  { label: '抄送', value: FlowDefinitionNodeTypeOptions.NOTIFY },
  { label: '条件分支', value: FlowDefinitionNodeTypeOptions.CONDITION },
]

const flowColumns: DataTableColumns<FlowDefinition> = [
  {
    key: 'name',
    title: '流程名称',
    minWidth: 220,
    render: (row) => (
      <div class='flex min-w-0 items-center gap-2'>
        <span class='iconify ph--git-branch text-lg text-primary' />
        <span class='truncate font-medium text-neutral-900 dark:text-neutral-100'>{row.name || '-'}</span>
      </div>
    ),
  },
  {
    key: 'type',
    title: '流程类型',
    width: 180,
    render: (row) => (
      <NTag
        bordered={false}
        type='info'
      >
        {row.typeName || row.type || '未分类'}
      </NTag>
    ),
  },
  {
    key: 'remark',
    title: '备注',
    minWidth: 240,
    ellipsis: {
      tooltip: true,
    },
    render: (row) => row.remark || '-',
  },
  {
    key: 'active',
    title: '状态',
    width: 160,
    align: 'center',
    render: (row) => (
      <div class='flex items-center justify-center gap-2'>
        <NTag
          bordered={false}
          type={row.active ? 'success' : 'default'}
        >
          {row.active ? '已启用' : '已禁用'}
        </NTag>
        <NSwitch
          value={Boolean(row.active)}
          onUpdateValue={() => handleToggleActive(row)}
        />
      </div>
    ),
  },
  {
    key: 'createTime',
    title: '创建时间',
    width: 180,
    ellipsis: {
      tooltip: true,
    },
  },
  {
    key: 'updateTime',
    title: '修改时间',
    width: 180,
    ellipsis: {
      tooltip: true,
    },
  },
  {
    key: 'actions',
    title: '操作',
    width: 160,
    fixed: 'right',
    align: 'right',
    render: (row) => (
      <div class='flex justify-end gap-2'>
        <NButton
          size='small'
          secondary
          type='primary'
          onClick={() => openFlowModal(row.uid || '')}
        >
          编辑
        </NButton>
        <NPopconfirm
          {...getPopconfirmModifier({
            positiveButtonProps: {
              ghost: false,
              type: 'error',
              size: 'small',
            },
          })}
          onPositiveClick={() => handleDelete(row)}
        >
          {{
            default: () => `确定删除 ${row.name || '该流程'} 吗？`,
            trigger: () => (
              <NButton
                size='small'
                secondary
                type='error'
              >
                删除
              </NButton>
            ),
          }}
        </NPopconfirm>
      </div>
    ),
  },
]

function emptyForm(): FlowDefinitionForm {
  return {
    active: true,
    approvalTypeOptions: [],
    approveModeOptions: [],
    deptOptions: [],
    name: '',
    nodeTypeOptions: [],
    nodes: [],
    notifyModeOptions: [],
    notifyTypeOptions: [],
    postOptions: [],
    remark: '',
    roleOptions: [],
    type: '',
    typeOptions: [],
    userOptions: [],
  }
}

function emptyNodeForm(): FlowNodeForm {
  return {
    config: {
      action: FlowDefinitionApprovalTypeOptions.ALL,
      approveType: FlowDefinitionApprovalModeOptions.USER,
      approves: [],
    },
    nodeName: '',
    nodeSort: 0,
    nodeType: FlowDefinitionNodeTypeOptions.APPROVE,
  }
}

function assignForm(nextForm: FlowDefinitionForm) {
  Object.keys(form).forEach((key) => delete form[key as keyof FlowDefinitionForm])
  Object.assign(form, emptyForm(), normalizeFlowOptions(nextForm), {
    nodes: (nextForm.nodes || []).map((node) => ({
      ...node,
      config: parseNodeConfig(node),
    })),
  })
}

function normalizeOptions(options?: OptionVo[]): OptionVo[] {
  return (options || []).map((item) => ({
    ...item,
    label: item.label || item.value || '-',
    value: item.value || '',
    children: item.children ? normalizeOptions(item.children) : undefined,
  }))
}

function normalizeFlowOptions(nextForm: FlowDefinitionForm): FlowDefinitionForm {
  return {
    ...nextForm,
    approvalTypeOptions: normalizeOptions(nextForm.approvalTypeOptions),
    approveModeOptions: normalizeOptions(nextForm.approveModeOptions),
    deptOptions: normalizeOptions(nextForm.deptOptions),
    nodeTypeOptions: normalizeOptions(nextForm.nodeTypeOptions),
    notifyModeOptions: normalizeOptions(nextForm.notifyModeOptions),
    notifyTypeOptions: normalizeOptions(nextForm.notifyTypeOptions),
    postOptions: normalizeOptions(nextForm.postOptions),
    roleOptions: normalizeOptions(nextForm.roleOptions),
    typeOptions: normalizeOptions(nextForm.typeOptions),
    userOptions: normalizeOptions(nextForm.userOptions),
  }
}

function assignNode(nextNode: FlowNodeForm) {
  Object.keys(nodeForm).forEach((key) => delete nodeForm[key as keyof FlowNodeForm])
  Object.assign(nodeForm, nextNode)
}

function parseNodeConfig(node: FlowNode): FlowNodeConfig {
  if (node.config) return node.config
  if (!node.configJson) return {}
  try {
    return JSON.parse(node.configJson) as FlowNodeConfig
  } catch {
    return {}
  }
}

function configAsAny() {
  nodeForm.config ||= {}
  return nodeForm.config as Record<string, any>
}

function optionLabel(options: OptionVo[] | undefined, value?: string) {
  return options?.find((item) => item.value === value)?.label || value || ''
}

function nodeSummary(node: FlowNode) {
  const config = parseNodeConfig(node) as Record<string, any>
  if (node.nodeType === FlowDefinitionNodeTypeOptions.APPROVE) {
    const approveType = optionLabel(form.approveModeOptions, config.approveType)
    if (config.approveType === FlowDefinitionApprovalModeOptions.LEADER) return '审批人: 直属上级'
    if (config.approveType === FlowDefinitionApprovalModeOptions.LEADER_LEVEL) return '审批人: 多级上级'
    if (config.approveType === FlowDefinitionApprovalModeOptions.SELF_SELECT) return '审批人: 发起人自选'
    return `${approveType || '审批人'}: ${(config.approves || []).length}`
  }

  if (node.nodeType === FlowDefinitionNodeTypeOptions.NOTIFY) {
    const notifyType = optionLabel(form.notifyModeOptions, config.notifyMode)
    return `${notifyType || '抄送人'}: ${(config.notifies || []).length}`
  }

  if (node.nodeType === FlowDefinitionNodeTypeOptions.CONDITION) {
    return '条件分支配置'
  }

  return ''
}

function getNodeTypeOptions() {
  return form.nodeTypeOptions?.length ? form.nodeTypeOptions : fallbackNodeTypeOptions
}

function resetQuery() {
  query.currentPage = 1
  query.pageSize = 10
  query.name = ''
  query.type = ''
  loadList()
}

async function loadList() {
  loading.value = true
  try {
    const data = await fetchFlowDefinitions(query)
    rows.value = data.list || []
    total.value = data.count || 0
  } finally {
    loading.value = false
  }
}

async function openFlowModal(uid?: string) {
  const data = await fetchFlowDefinitionForm(uid)
  assignForm(data)
  flowModalVisible.value = true
}

async function submitFlow() {
  await formRef.value?.validate()
  if (!form.nodes?.length || form.nodes.length < 2) {
    message.error('至少需要开始和结束节点')
    return
  }

  saving.value = true
  try {
    const payload: FlowDefinitionForm = {
      ...form,
      nodes: form.nodes.map((node, index) => ({
        ...node,
        nodeSort: index + 1,
        configJson: node.config ? JSON.stringify(node.config) : node.configJson,
      })),
    }
    await saveFlowDefinition(payload)
    message.success('流程已保存')
    flowModalVisible.value = false
    await loadList()
  } finally {
    saving.value = false
  }
}

async function handleDelete(row: FlowDefinition) {
  if (!row.uid) return
  await deleteFlowDefinition(row.uid)
  message.success('流程已删除')
  await loadList()
}

async function handleToggleActive(row: FlowDefinition) {
  if (!row.uid) return
  await toggleFlowDefinitionActive(row.uid)
  message.success('状态已更新')
  await loadList()
}

function selectNodeType(type?: string) {
  if (!type) return
  const maxSort = Math.max(...(form.nodes || []).map((node) => node.nodeSort || 0), 0)

  if (type === FlowDefinitionNodeTypeOptions.APPROVE) {
    approveMode.value = FlowDefinitionApprovalModeOptions.USER
    assignNode({
      config: {
        action: FlowDefinitionApprovalTypeOptions.ALL,
        allowEditPlan: false,
        allowEditPrice: false,
        approveType: FlowDefinitionApprovalModeOptions.USER,
        approves: [],
      },
      nodeName: '审批',
      nodeSort: maxSort + 1,
      nodeType: type,
    })
  } else if (type === FlowDefinitionNodeTypeOptions.NOTIFY) {
    notifyMode.value = FlowDefinitionNotifyModeOptions.USER
    assignNode({
      config: {
        message: '',
        notifies: [],
        notifyMode: FlowDefinitionNotifyModeOptions.USER,
        notifyType: FlowDefinitionNotifyTypeOptions.SYSTEM,
      },
      nodeName: '抄送',
      nodeSort: maxSort + 1,
      nodeType: type,
    })
  } else {
    assignNode({
      config: {
        defaultPath: '',
        rules: [],
      },
      nodeName: '条件分支',
      nodeSort: maxSort + 1,
      nodeType: type,
    })
  }

  editingNodeIndex.value = -1
  nodeTypeModalVisible.value = false
  nodeModalVisible.value = true
}

function editNode(index: number) {
  const node = form.nodes?.[index]
  if (!node || node.nodeType === 'start' || node.nodeType === 'end') {
    message.warning('不能编辑开始和结束节点')
    return
  }

  const nextNode = JSON.parse(JSON.stringify(node)) as FlowNodeForm
  nextNode.config = parseNodeConfig(nextNode)
  editingNodeIndex.value = index
  assignNode(nextNode)

  const config = configAsAny()
  if (node.nodeType === FlowDefinitionNodeTypeOptions.APPROVE) {
    approveMode.value = config.approveType || FlowDefinitionApprovalModeOptions.USER
  }
  if (node.nodeType === FlowDefinitionNodeTypeOptions.NOTIFY) {
    notifyMode.value = config.notifyMode || FlowDefinitionNotifyModeOptions.USER
  }

  nodeModalVisible.value = true
}

function deleteNode(index: number) {
  const node = form.nodes?.[index]
  if (!node || node.nodeType === 'start' || node.nodeType === 'end') return
  form.nodes?.splice(index, 1)
}

function moveNode(index: number, direction: -1 | 1) {
  const targetIndex = index + direction
  if (targetIndex <= 0 || targetIndex >= (form.nodes?.length || 0) - 1) {
    message.warning(direction < 0 ? '不能向上移动' : '不能向下移动')
    return
  }
  const nodes = form.nodes || []
  const current = nodes[index]
  nodes[index] = nodes[targetIndex]
  nodes[targetIndex] = current
}

function updateApproveMode(value: ApprovalMode) {
  approveMode.value = value
  const config = configAsAny()
  config.approveType = value
  if (!Array.isArray(config.approves)) config.approves = []
}

function updateNotifyMode(value: NotifyMode) {
  notifyMode.value = value
  const config = configAsAny()
  config.notifyMode = value
  if (!Array.isArray(config.notifies)) config.notifies = []
}

function userSelectionNotRequired() {
  return [
    FlowDefinitionApprovalModeOptions.LEADER,
    FlowDefinitionApprovalModeOptions.LEADER_LEVEL,
    FlowDefinitionApprovalModeOptions.SELF_SELECT,
  ].includes(approveMode.value as any)
}

function saveNode() {
  if (!nodeForm.nodeName?.trim()) {
    message.error('请输入节点名称')
    return
  }

  const config = configAsAny()
  if (nodeForm.nodeType === FlowDefinitionNodeTypeOptions.APPROVE && !userSelectionNotRequired()) {
    if (!config.approves?.length) {
      message.error('请选择审批人')
      return
    }
  }

  if (nodeForm.nodeType === FlowDefinitionNodeTypeOptions.NOTIFY && !config.notifies?.length) {
    message.error('请选择抄送人')
    return
  }

  nodeForm.configJson = JSON.stringify(nodeForm.config || {})
  const nextNode = JSON.parse(JSON.stringify(nodeForm)) as FlowNode

  if (editingNodeIndex.value >= 0) {
    Object.assign(form.nodes![editingNodeIndex.value], nextNode)
  } else {
    const endNodeIndex = form.nodes?.findIndex((node) => node.nodeType === 'end') ?? -1
    if (endNodeIndex >= 0) {
      form.nodes?.splice(endNodeIndex, 0, nextNode)
    } else {
      form.nodes?.push(nextNode)
    }
  }

  nodeModalVisible.value = false
  editingNodeIndex.value = -1
}

onMounted(() => {
  loadList()
})
</script>

<template>
  <div class="flex h-full min-h-0 flex-col bg-naive-card">
    <div class="shrink-0 border-b border-naive-border px-4 py-3">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <h1 class="text-lg leading-6 font-semibold text-neutral-900 dark:text-neutral-100">流程管理</h1>
          <p class="mt-1 text-sm text-neutral-500">维护流程定义、启停状态与审批节点配置</p>
        </div>
        <NButton
          type="primary"
          @click="openFlowModal()"
        >
          <template #icon>
            <span class="iconify ph--plus" />
          </template>
          新增流程
        </NButton>
      </div>
    </div>

    <div class="shrink-0 border-b border-naive-border px-4 py-3">
      <NForm
        :model="query"
        label-placement="left"
        size="small"
      >
        <NGrid
          :cols="4"
          :x-gap="12"
          :y-gap="10"
          responsive="screen"
        >
          <NGi>
            <NFormItem label="流程名称">
              <NInput
                v-model:value="query.name"
                clearable
                placeholder="请输入流程名称"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="流程类型">
              <NInput
                v-model:value="query.type"
                clearable
                placeholder="请输入流程类型"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NSpace>
              <NButton
                size="small"
                type="primary"
                @click="query.currentPage = 1; loadList()"
              >
                查询
              </NButton>
              <NButton
                size="small"
                @click="resetQuery"
              >
                重置
              </NButton>
            </NSpace>
          </NGi>
        </NGrid>
      </NForm>
    </div>

    <div class="min-h-0 flex-1 px-4 py-3">
      <NDataTable
        remote
        flex-height
        striped
        class="h-full"
        :columns="flowColumns"
        :data="rows"
        :loading="loading"
        :pagination="pagination"
        :row-key="(row) => row.uid || row.name || ''"
        :scroll-x="1320"
      />
    </div>

    <NModal
      v-model:show="flowModalVisible"
      preset="card"
      :title="modalTitle"
      class="w-[860px] max-w-[calc(100vw-32px)]"
      :segmented="false"
    >
      <NScrollbar style="max-height: calc(90vh - 160px)">
        <div class="space-y-5 pr-2">
          <section>
            <div class="mb-3 border-b border-naive-border pb-2 text-base font-semibold">基础信息</div>
            <NForm
              ref="formRef"
              :model="form"
              :rules="rules"
              label-placement="top"
            >
              <NGrid
                :cols="2"
                :x-gap="16"
              >
                <NGi>
                  <NFormItem
                    label="流程名称"
                    path="name"
                  >
                    <NInput
                      v-model:value="form.name"
                      clearable
                      placeholder="请输入流程名称"
                    />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem
                    label="流程类型"
                    path="type"
                  >
                    <NSelect
                      v-model:value="form.type"
                      :options="form.typeOptions"
                      clearable
                      placeholder="请选择流程类型"
                    />
                  </NFormItem>
                </NGi>
              </NGrid>
              <NFormItem label="备注">
                <NInput
                  v-model:value="form.remark"
                  type="textarea"
                  placeholder="请输入备注信息"
                  :autosize="{ minRows: 2, maxRows: 4 }"
                />
              </NFormItem>
            </NForm>
          </section>

          <section>
            <div class="mb-3 flex items-center justify-between border-b border-naive-border pb-2">
              <div class="text-base font-semibold">流程节点配置</div>
              <NButton
                size="small"
                secondary
                type="primary"
                @click="nodeTypeModalVisible = true"
              >
                <template #icon>
                  <span class="iconify ph--plus-circle" />
                </template>
                添加节点
              </NButton>
            </div>

            <div
              v-if="form.nodes?.length"
              class="space-y-2"
            >
              <div
                v-for="(node, index) in form.nodes"
                :key="node.uid || `${node.nodeType}-${index}`"
              >
                <NCard
                  size="small"
                  :bordered="node.nodeType !== 'start' && node.nodeType !== 'end'"
                  :style="{
                    borderLeft: `3px solid ${
                      node.nodeType === 'start' ? '#18a058' : node.nodeType === 'end' ? '#d03050' : '#f0a020'
                    }`,
                  }"
                >
                  <div class="flex items-center justify-between gap-3">
                    <div class="flex min-w-0 items-center gap-2">
                      <NTag
                        :type="nodeTypeTagTypes[node.nodeType || 'start']"
                        size="small"
                        round
                      >
                        {{ nodeTypeLabels[node.nodeType || 'start'] || node.nodeType }}
                      </NTag>
                      <span class="truncate font-medium">{{ node.nodeName }}</span>
                      <span class="shrink-0 text-xs text-neutral-500">{{ nodeSummary(node) }}</span>
                    </div>
                    <NSpace
                      v-if="node.nodeType !== 'start' && node.nodeType !== 'end'"
                      :size="4"
                    >
                      <NButton
                        text
                        size="small"
                        type="primary"
                        @click="editNode(index)"
                      >
                        编辑
                      </NButton>
                      <NButton
                        text
                        size="small"
                        type="error"
                        @click="deleteNode(index)"
                      >
                        删除
                      </NButton>
                      <NButton
                        text
                        size="small"
                        :disabled="index <= 1"
                        @click="moveNode(index, -1)"
                      >
                        上移
                      </NButton>
                      <NButton
                        text
                        size="small"
                        :disabled="index >= (form.nodes?.length || 0) - 2"
                        @click="moveNode(index, 1)"
                      >
                        下移
                      </NButton>
                    </NSpace>
                  </div>
                </NCard>
              </div>
            </div>
            <NEmpty
              v-else
              description="暂无流程节点"
              class="py-8"
            />
          </section>
        </div>
      </NScrollbar>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="flowModalVisible = false">取消</NButton>
          <NButton
            type="primary"
            :loading="saving"
            @click="submitFlow"
          >
            保存
          </NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      v-model:show="nodeTypeModalVisible"
      preset="card"
      title="选择节点类型"
      class="w-[480px] max-w-[calc(100vw-32px)]"
    >
      <NSpace vertical>
        <NButton
          v-for="item in getNodeTypeOptions()"
          :key="item.value"
          block
          @click="selectNodeType(item.value)"
        >
          {{ item.label }}
        </NButton>
      </NSpace>
    </NModal>

    <NModal
      v-model:show="nodeModalVisible"
      preset="card"
      :title="nodeModalTitle"
      class="w-[760px] max-w-[calc(100vw-32px)]"
    >
      <NScrollbar style="max-height: calc(85vh - 160px)">
        <div class="space-y-5 pr-2">
          <NFormItem label="节点名称">
            <NInput
              v-model:value="nodeForm.nodeName"
              placeholder="请输入节点名称"
            />
          </NFormItem>

          <template v-if="nodeForm.nodeType === FlowDefinitionNodeTypeOptions.APPROVE">
            <section>
              <div class="mb-3 border-b border-naive-border pb-2 text-sm font-semibold">审批信息</div>
              <NGrid
                :cols="2"
                :x-gap="12"
              >
                <NGi>
                  <NFormItem label="审批人类型">
                    <NSelect
                      :value="approveMode"
                      :options="form.approveModeOptions"
                      @update:value="updateApproveMode"
                    />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="审批逻辑">
                    <NSelect
                      :value="configAsAny().action || FlowDefinitionApprovalTypeOptions.ALL"
                      :options="form.approvalTypeOptions"
                      @update:value="(value) => (configAsAny().action = value)"
                    />
                  </NFormItem>
                </NGi>
              </NGrid>
            </section>

            <section v-if="!userSelectionNotRequired()">
              <div class="mb-3 border-b border-naive-border pb-2 text-sm font-semibold">选择审批人</div>
              <NTreeSelect
                v-if="approveMode === FlowDefinitionApprovalModeOptions.DEPT"
                :value="configAsAny().approves || []"
                :options="form.deptOptions"
                cascade
                checkable
                clearable
                default-expand-all
                key-field="value"
                multiple
                placeholder="请选择部门"
                @update:value="(value) => (configAsAny().approves = value)"
              />
              <NSelect
                v-else-if="approveMode === FlowDefinitionApprovalModeOptions.ROLE"
                :value="configAsAny().approves || []"
                :options="form.roleOptions"
                clearable
                multiple
                placeholder="请选择角色"
                @update:value="(value) => (configAsAny().approves = value)"
              />
              <NTreeSelect
                v-else-if="approveMode === FlowDefinitionApprovalModeOptions.POST"
                :value="configAsAny().approves || []"
                :options="form.postOptions"
                checkable
                clearable
                key-field="value"
                multiple
                placeholder="请选择职位"
                @update:value="(value) => (configAsAny().approves = value)"
              />
              <NTransfer
                v-else
                :value="configAsAny().approves || []"
                :options="transferUserOptions"
                filterable
                source-title="待选列表"
                target-title="已选列表"
                @update:value="(value) => (configAsAny().approves = value)"
              />
            </section>

            <section>
              <div class="mb-3 border-b border-naive-border pb-2 text-sm font-semibold">其他设置</div>
              <NFormItem
                v-if="form.type === FlowDefinitionTypeOptions.PURCHASE_APPLY_FLOW"
                label="价格录入"
              >
                <NCheckbox v-model:checked="configAsAny().allowEditPrice">
                  当前审批节点允许审批人录入采购明细价格
                </NCheckbox>
              </NFormItem>
              <NFormItem
                v-if="form.type === FlowDefinitionTypeOptions.PRODUCTION_PLAN_FLOW"
                label="计划编辑"
              >
                <NCheckbox v-model:checked="configAsAny().allowEditPlan">
                  当前审批节点允许审批人编辑生产计划
                </NCheckbox>
              </NFormItem>
              <NFormItem label="超时天数">
                <NInputNumber
                  class="w-full"
                  :min="0"
                  :value="configAsAny().timeout ?? null"
                  placeholder="不填表示不超时"
                  @update:value="(value) => (configAsAny().timeout = value ?? undefined)"
                />
              </NFormItem>
            </section>
          </template>

          <template v-if="nodeForm.nodeType === FlowDefinitionNodeTypeOptions.NOTIFY">
            <section>
              <div class="mb-3 border-b border-naive-border pb-2 text-sm font-semibold">抄送配置</div>
              <NGrid
                :cols="2"
                :x-gap="12"
              >
                <NGi>
                  <NFormItem label="抄送人类型">
                    <NSelect
                      :value="notifyMode"
                      :options="form.notifyModeOptions"
                      @update:value="updateNotifyMode"
                    />
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="通知方式">
                    <NSelect
                      :value="configAsAny().notifyType || FlowDefinitionNotifyTypeOptions.SYSTEM"
                      :options="form.notifyTypeOptions"
                      @update:value="(value) => (configAsAny().notifyType = value)"
                    />
                  </NFormItem>
                </NGi>
              </NGrid>

              <NFormItem label="抄送人">
                <NTreeSelect
                  v-if="notifyMode === FlowDefinitionNotifyModeOptions.DEPT"
                  :value="configAsAny().notifies || []"
                  :options="form.deptOptions"
                  cascade
                  checkable
                  clearable
                  default-expand-all
                  key-field="value"
                  multiple
                  placeholder="请选择部门"
                  @update:value="(value) => (configAsAny().notifies = value)"
                />
                <NSelect
                  v-else-if="notifyMode === FlowDefinitionNotifyModeOptions.ROLE"
                  :value="configAsAny().notifies || []"
                  :options="form.roleOptions"
                  clearable
                  multiple
                  placeholder="请选择角色"
                  @update:value="(value) => (configAsAny().notifies = value)"
                />
                <NTreeSelect
                  v-else-if="notifyMode === FlowDefinitionNotifyModeOptions.POST"
                  :value="configAsAny().notifies || []"
                  :options="form.postOptions"
                  checkable
                  clearable
                  key-field="value"
                  multiple
                  placeholder="请选择职位"
                  @update:value="(value) => (configAsAny().notifies = value)"
                />
                <NTransfer
                  v-else
                  :value="configAsAny().notifies || []"
                  :options="transferUserOptions"
                  filterable
                  source-title="待选列表"
                  target-title="已选列表"
                  @update:value="(value) => (configAsAny().notifies = value)"
                />
              </NFormItem>

              <NFormItem label="抄送内容">
                <NInput
                  :value="configAsAny().message || ''"
                  type="textarea"
                  placeholder="输入通知内容"
                  :autosize="{ minRows: 3 }"
                  @update:value="(value) => (configAsAny().message = value)"
                />
              </NFormItem>
            </section>
          </template>

          <template v-if="nodeForm.nodeType === FlowDefinitionNodeTypeOptions.CONDITION">
            <div class="rounded border border-naive-border bg-naive-button2 px-4 py-6 text-center text-sm text-neutral-500">
              条件分支配置界面可在后续版本中完善
            </div>
          </template>
        </div>
      </NScrollbar>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="nodeModalVisible = false">取消</NButton>
          <NButton
            type="primary"
            @click="saveNode"
          >
            保存
          </NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>
