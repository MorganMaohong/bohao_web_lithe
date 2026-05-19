<script setup lang="ts">
import type { DataTableColumns, UploadCustomRequestOptions, UploadFileInfo } from 'naive-ui'
import { Icon } from '@iconify/vue'
import dayjs from 'dayjs'
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NDescriptions,
  NDescriptionsItem,
  NEmpty,
  NFlex,
  NFormItem,
  NGrid,
  NGi,
  NImage,
  NInput,
  NInputNumber,
  NModal,
  NPagination,
  NScrollbar,
  NSelect,
  NSpace,
  NSpin,
  NTab,
  NTabs,
  NTag,
  NText,
  NUpload,
  useDialog,
  useMessage,
} from 'naive-ui'
import { computed, h, onMounted, reactive, ref, watch } from 'vue'

import RepairWorkOrderDetail from '@/views/operations/repair/order/components/RepairWorkOrderDetail.vue'
import {
  FlowDefinitionTypeOptions,
  fetchCompletedTasks,
  fetchCopyTasks,
  fetchPendingTasks,
  fetchTaskDetail,
  submitBizTask,
  submitFlowTask,
  type BizTaskSubmitForm,
  type FlowTaskSubmitForm,
  type PurchaseApplyPriceSubmitItem,
  type TaskCenterAction,
  type TaskCenterActionField,
  type TaskCenterDetail,
  type TaskCenterItem,
} from '@/api'
import { uploadSystemFile } from '@/api/systemUser'
import { useTaskStore } from '@/stores'
import { calcPriceWithoutTax, formatMoney, syncPurchasePriceRows, validatePurchasePriceRows } from '@/utils/purchasePrice'

defineOptions({
  name: 'TaskCenterPage',
})

type TaskTab = 'pending' | 'completed' | 'copy' | 'history'
type LeaderAction = 'transfer' | 'dispatch' | 'handle' | ''

const message = useMessage()
const dialog = useDialog()
const taskStore = useTaskStore()

const currentTab = ref<TaskTab>('pending')
const loading = ref(false)
const detailLoading = ref(false)
const submitting = ref(false)
const tasks = ref<TaskCenterItem[]>([])
const total = ref(0)
const detailVisible = ref(false)
const detailData = ref<TaskCenterDetail>({})
const activeTask = ref<TaskCenterItem | null>(null)
const currentLeaderAction = ref<LeaderAction>('')
const leaderActionVisible = ref(false)
const selectedLeaderTargetUid = ref('')
const repairDetailRefreshKey = ref(0)
const processImageList = ref<UploadFileInfo[]>([])
const pagination = reactive({
  currentPage: 1,
  pageSize: 10,
})

const flowSubmitForm = reactive<FlowTaskSubmitForm>({
  comment: '',
  formData: undefined,
  priceDetailList: [],
  taskUid: '',
  variables: {},
})

const bizSubmitForm = reactive<BizTaskSubmitForm>({
  action: '',
  comment: '',
  formData: undefined,
  imageList: [],
  remark: '',
  reviewUserUid: '',
  targetUserUid: '',
  taskUid: '',
})

const isFlowTask = computed(() => detailData.value.taskSource === 'flow')
const isBizTask = computed(() => detailData.value.taskSource === 'biz')
const canEditPrice = computed(() => Boolean(getFlowActionField('approve', 'priceDetailList')))
const canEditPlan = computed(() => Boolean(getFlowActionField('approve', 'formData')))
const purchaseDetailList = computed<any[]>(() => detailData.value.data?.detailList || [])
const productionPlanData = computed<any>(() => detailData.value.data || {})
const flowLogs = computed<any[]>(() => detailData.value.historyList || [])
const currentLeaderActionOptions = computed(() => getActionField(currentLeaderAction.value, 'targetUserUid')?.options || [])
const bizTaskHint = computed(() => detailData.value.hint || '')

function resetDetailState() {
  detailData.value = {}
  activeTask.value = null
  detailVisible.value = false
  currentLeaderAction.value = ''
  leaderActionVisible.value = false
  selectedLeaderTargetUid.value = ''
  repairDetailRefreshKey.value = 0
  processImageList.value = []
  flowSubmitForm.comment = ''
  flowSubmitForm.formData = undefined
  flowSubmitForm.priceDetailList = []
  flowSubmitForm.taskUid = ''
  flowSubmitForm.flowType = undefined
  flowSubmitForm.variables = {}
  bizSubmitForm.action = ''
  bizSubmitForm.comment = ''
  bizSubmitForm.formData = undefined
  bizSubmitForm.imageList = []
  bizSubmitForm.remark = ''
  bizSubmitForm.reviewUserUid = ''
  bizSubmitForm.targetUserUid = ''
  bizSubmitForm.taskUid = ''
}

function formatTime(time?: string) {
  return time ? dayjs(time).format('YYYY-MM-DD HH:mm:ss') : '-'
}

function resolveTaskName(item: TaskCenterItem) {
  return item.taskName || '-'
}

function resolveTaskType(item: TaskCenterItem) {
  return item.taskSource === 'biz' ? item.taskTypeName || item.bizTypeName || '-' : item.flowTypeName || '-'
}

function resolveStatusText(item: TaskCenterItem) {
  return item.statusName || item.status || '-'
}

function resolveStatusType(status?: string) {
  if (status === 'completed' || status === '已完成') return 'success'
  if (status === 'timeout' || status === '已超时') return 'error'
  if (status === 'processing' || status === '进行中') return 'info'
  return 'warning'
}

function getTaskAction(action: string) {
  return (detailData.value.actionList || []).find((item) => item.action === action)
}

function hasAction(action: string) {
  return Boolean(getTaskAction(action))
}

function getActionField(action: string, field: string): TaskCenterActionField | undefined {
  return getTaskAction(action)?.fields?.find((item) => item.field === field)
}

function getFlowActionField(action: string, field: string) {
  if (!isFlowTask.value) return undefined
  return getActionField(action, field)
}

function getActionHint(action: string) {
  return getTaskAction(action)?.hint || ''
}

const columns = computed<DataTableColumns<TaskCenterItem>>(() => [
  {
    title: '序号',
    key: 'index',
    width: 72,
    align: 'center',
    render: (_, index) => (pagination.currentPage - 1) * pagination.pageSize + index + 1,
  },
  {
    title: '任务名称',
    key: 'taskName',
    ellipsis: { tooltip: true },
    render: (row) => resolveTaskName(row),
  },
  {
    title: '任务类型',
    key: 'taskType',
    width: 180,
    ellipsis: { tooltip: true },
    render: (row) => resolveTaskType(row),
  },
  {
    title: '状态',
    key: 'status',
    width: 140,
    align: 'center',
    render: (row) =>
      h(
        NTag,
        {
          size: 'small',
          type: resolveStatusType(row.status),
          bordered: false,
        },
        { default: () => resolveStatusText(row) },
      ),
  },
  {
    title: '创建时间',
    key: 'createTime',
    width: 190,
    align: 'center',
    render: (row) => formatTime(row.createTime),
  },
  {
    title: '发起人',
    key: 'sourceUserName',
    width: 140,
    align: 'center',
    render: (row) => row.sourceUserName || '-',
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    align: 'center',
    render: (row) =>
      h(
        NButton,
        {
          text: true,
          type: 'primary',
          onClick: () => openDetail(row),
        },
        { default: () => '详情' },
      ),
  },
])

const flowLogColumns: DataTableColumns<any> = [
  {
    title: '操作时间',
    key: 'createTime',
    width: 180,
    render: (row) => row.createTime || '-',
  },
  {
    title: '操作人',
    key: 'operatorName',
    width: 140,
    render: (row) => row.operatorName || '-',
  },
  {
    title: '节点',
    key: 'nodeName',
    width: 140,
    render: (row) => row.nodeName || '-',
  },
  {
    title: '操作',
    key: 'action',
    width: 120,
    render: (row) =>
      h(
        NTag,
        {
          size: 'small',
          type: row.action === 'APPROVE' ? 'success' : row.action === 'REJECT' ? 'error' : 'info',
          bordered: false,
        },
        {
          default: () =>
            row.action === 'START'
              ? '流程发起'
              : row.action === 'APPROVE'
                ? '审批通过'
                : row.action === 'REJECT'
                  ? '驳回'
                  : row.action || '-',
        },
      ),
  },
  {
    title: '意见',
    key: 'comment',
    ellipsis: { tooltip: true },
    render: (row) => row.comment || '-',
  },
]

const purchaseApplyColumns = computed<DataTableColumns<any>>(() => [
  { title: '名称', key: 'name', minWidth: 180, ellipsis: { tooltip: true } },
  { title: '供应商', key: 'supplierName', minWidth: 140, ellipsis: { tooltip: true } },
  {
    title: '含税单价',
    key: 'purchasePriceWithTax',
    width: 130,
    render: (row) =>
      canEditPrice.value
        ? h(NInputNumber, {
            min: 0.0001,
            precision: 4,
            value: row.purchasePriceWithTax ?? null,
            onUpdateValue: (value) => {
              row.purchasePriceWithTax = value
              row.purchasePriceWithoutTax = calcPriceWithoutTax(value, row.vatTaxRate)
            },
          })
        : formatMoney(row.purchasePriceWithTax),
  },
  {
    title: '税率%',
    key: 'vatTaxRate',
    width: 120,
    render: (row) =>
      canEditPrice.value
        ? h(NInputNumber, {
            min: 0,
            max: 100,
            precision: 2,
            value: row.vatTaxRate ?? null,
            onUpdateValue: (value) => {
              row.vatTaxRate = value
              row.purchasePriceWithoutTax = calcPriceWithoutTax(row.purchasePriceWithTax, value)
            },
          })
        : row.vatTaxRate ?? '-',
  },
  {
    title: '不含税单价',
    key: 'purchasePriceWithoutTax',
    width: 140,
    render: (row) => formatMoney(row.purchasePriceWithoutTax || calcPriceWithoutTax(row.purchasePriceWithTax, row.vatTaxRate)),
  },
  { title: '类型', key: 'typeName', width: 100, ellipsis: { tooltip: true } },
  { title: '单位', key: 'unitName', width: 100, ellipsis: { tooltip: true } },
  { title: '规格', key: 'spec', minWidth: 120, ellipsis: { tooltip: true } },
  { title: '材质', key: 'material', minWidth: 120, ellipsis: { tooltip: true } },
  { title: '申请数量', key: 'quantity', width: 100 },
])

const purchaseOrderColumns: DataTableColumns<any> = [
  { title: '名称', key: 'name', minWidth: 180, ellipsis: { tooltip: true } },
  { title: '供应商', key: 'supplierName', minWidth: 140, ellipsis: { tooltip: true } },
  { title: '规格', key: 'spec', minWidth: 120, ellipsis: { tooltip: true } },
  { title: '材质', key: 'material', minWidth: 120, ellipsis: { tooltip: true } },
  { title: '类型', key: 'typeName', width: 100 },
  { title: '单位', key: 'unitName', width: 90 },
  { title: '申请数量', key: 'applyQuantity', width: 110 },
  { title: '订单数量', key: 'quantity', width: 110 },
  { title: '已入库', key: 'inboundQuantity', width: 110 },
  { title: '已退货', key: 'returnQuantity', width: 110 },
]

const inventoryColumns: DataTableColumns<any> = [
  { title: '名称', key: 'name', minWidth: 180, ellipsis: { tooltip: true } },
  { title: '规格', key: 'spec', minWidth: 120, ellipsis: { tooltip: true } },
  { title: '材质', key: 'material', minWidth: 120, ellipsis: { tooltip: true } },
  { title: '类型', key: 'typeName', minWidth: 110 },
  { title: '单位', key: 'unitName', width: 90 },
  { title: '申请数量', key: 'quantity', width: 110 },
  { title: '已出库', key: 'issuedQuantity', width: 110 },
  { title: '可用库存', key: 'availableQuantity', width: 110 },
  { title: '备注', key: 'remark', minWidth: 180, ellipsis: { tooltip: true } },
]

const productionPlanColumns = computed<DataTableColumns<any>>(() => {
  const columns: DataTableColumns<any> = [
    { title: '成品', key: 'name', minWidth: 180 },
    { title: '仓库', key: 'warehouseName', minWidth: 160 },
    { title: '类型', key: 'typeName', width: 120 },
    { title: '规格', key: 'spec', minWidth: 120 },
    { title: '材质', key: 'material', minWidth: 120 },
    {
      title: '生产数量',
      key: 'quantity',
      width: 140,
      render: (row) =>
        canEditPlan.value
          ? h(NInputNumber, {
              min: 1,
              value: row.quantity ?? null,
              onUpdateValue: (value) => {
                row.quantity = value
              },
            })
          : row.quantity ?? '-',
    },
  ]
  if (canEditPlan.value) {
    columns.push({
      title: '操作',
      key: 'actions',
      width: 100,
      render: (_row, index) =>
        h(
          NButton,
          {
            text: true,
            type: 'error',
            onClick: () => removePlanProduct(index),
          },
          { default: () => '删除' },
        ),
    })
  }
  return columns
})

async function loadTasks() {
  loading.value = true
  try {
    const query = {
      currentPage: pagination.currentPage,
      pageSize: pagination.pageSize,
    }

    const response =
      currentTab.value === 'completed'
        ? await fetchCompletedTasks(query)
        : currentTab.value === 'copy'
          ? await fetchCopyTasks(query)
          : currentTab.value === 'history'
            ? { count: 0, currentPage: query.currentPage, pageSize: query.pageSize, list: [], extraData: {} }
            : await fetchPendingTasks(query)

    tasks.value = (response.list || []).slice().sort((a, b) => {
      return new Date(String(b.createTime || 0)).getTime() - new Date(String(a.createTime || 0)).getTime()
    })
    total.value = response.count || tasks.value.length
  } finally {
    loading.value = false
  }
}

async function openDetail(task: TaskCenterItem) {
  resetDetailState()
  activeTask.value = task
  detailVisible.value = true
  detailLoading.value = true

  try {
    const detail = await fetchTaskDetail(task.taskSource || 'flow', task.uid || '', task.flowType)
    detailData.value = {
      ...task,
      ...detail,
      taskSource: task.taskSource,
    }
    flowSubmitForm.taskUid = detailData.value.uid || task.uid || ''
    flowSubmitForm.flowType = detailData.value.flowType
    bizSubmitForm.taskUid = detailData.value.uid || task.uid || ''
    repairDetailRefreshKey.value++
  } finally {
    detailLoading.value = false
  }
}

function closeDetail() {
  resetDetailState()
}

function handlePageChange(page: number) {
  pagination.currentPage = page
  loadTasks()
}

function handlePageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize
  pagination.currentPage = 1
  loadTasks()
}

function removePlanProduct(index: number) {
  productionPlanData.value.productList?.splice(index, 1)
}

function validateImage(file: File) {
  if (!file.type.startsWith('image/')) {
    message.error('只支持上传图片')
    return false
  }
  if (file.size > 10 * 1024 * 1024) {
    message.error('图片大小不能超过 10MB')
    return false
  }
  return true
}

async function uploadProcessImage(options: UploadCustomRequestOptions) {
  const rawFile = options.file.file
  if (!rawFile || !validateImage(rawFile)) {
    options.onError?.()
    return
  }

  try {
    const url = await uploadSystemFile(rawFile)
    processImageList.value = [
      ...processImageList.value,
      {
        id: url,
        name: options.file.name || url.split('/').pop() || 'image',
        status: 'finished',
        url,
      },
    ]
    bizSubmitForm.imageList = processImageList.value.map((item) => item.url).filter(Boolean) as string[]
    options.onFinish?.()
  } catch (error) {
    options.onError?.()
    throw error
  }
}

function removeProcessImage(index: number) {
  processImageList.value.splice(index, 1)
  bizSubmitForm.imageList = processImageList.value.map((item) => item.url).filter(Boolean) as string[]
}

function buildApprovePayload() {
  flowSubmitForm.priceDetailList = []
  flowSubmitForm.formData = undefined

  if (getFlowActionField('approve', 'priceDetailList')) {
    syncPurchasePriceRows(purchaseDetailList.value)
    const priceDetailList = purchaseDetailList.value.map((row) => ({
      uid: row.uid,
      vatTaxRate: row.vatTaxRate,
      purchasePriceWithTax: row.purchasePriceWithTax,
      purchasePriceWithoutTax: row.purchasePriceWithoutTax,
      name: row.name,
    })) as Array<PurchaseApplyPriceSubmitItem & { name?: string }>

    if (!validatePurchasePriceRows(priceDetailList, (text) => message.error(text))) {
      return false
    }
    flowSubmitForm.priceDetailList = priceDetailList
  }

  if (getFlowActionField('approve', 'formData')) {
    const plan = productionPlanData.value
    if (!plan?.uid) {
      message.error('生产计划数据异常')
      return false
    }
    if (!plan.name || !plan.startTime || !plan.planCompleteTime) {
      message.error('请完整填写生产计划基础信息')
      return false
    }
    if (!plan.productList?.length) {
      message.error('请至少保留一个成品')
      return false
    }
    for (const item of plan.productList) {
      if (!item.itemUid || !item.warehouseUid || !item.quantity || Number(item.quantity) <= 0) {
        message.error('请完整填写生产计划成品信息')
        return false
      }
    }
    flowSubmitForm.formData = {
      uid: plan.uid,
      name: plan.name,
      startTime: plan.startTime,
      planCompleteTime: plan.planCompleteTime,
      remark: plan.remark,
      imageList: plan.imageList || [],
      docList: plan.docList || [],
      productList: plan.productList || [],
    }
  }

  return true
}

async function handleFlowAction(action: 'approve' | 'reject') {
  if (!flowSubmitForm.taskUid) return
  if (action === 'approve' && !buildApprovePayload()) return

  submitting.value = true
  try {
    await submitFlowTask(action, flowSubmitForm)
    message.success(action === 'approve' ? '审批完成' : '已驳回')
    closeDetail()
    await loadTasks()
    await taskStore.refreshPendingCount()
  } finally {
    submitting.value = false
  }
}

function openLeaderAction(action: LeaderAction) {
  if (action === 'handle') {
    void handleBizAction('handle')
    return
  }
  currentLeaderAction.value = action
  selectedLeaderTargetUid.value = ''
  leaderActionVisible.value = true
}

async function confirmLeaderAction() {
  if (!currentLeaderAction.value) return
  await handleBizAction(currentLeaderAction.value)
}

async function reloadCurrentDetail() {
  if (!activeTask.value?.uid || !activeTask.value.taskSource) return
  detailData.value = {
    ...activeTask.value,
    ...(await fetchTaskDetail(activeTask.value.taskSource, activeTask.value.uid, activeTask.value.flowType)),
  }
  repairDetailRefreshKey.value++
}

async function handleBizAction(action: string) {
  if (!bizSubmitForm.taskUid) return

  const payload: BizTaskSubmitForm = {
    ...bizSubmitForm,
    action,
    taskUid: bizSubmitForm.taskUid,
    imageList: processImageList.value.map((item) => item.url).filter(Boolean) as string[],
  }

  if (action === 'transfer' || action === 'dispatch') {
    payload.targetUserUid = selectedLeaderTargetUid.value
    if (!payload.targetUserUid) {
      message.error(action === 'transfer' ? '请选择转交负责人' : '请选择派单人员')
      return
    }
  }

  if (action === 'process_log' && !payload.remark) {
    message.error('请填写处理记录')
    return
  }

  submitting.value = true
  try {
    const result = await submitBizTask(payload)

    if (action === 'agree' && detailData.value.detailType === 'user_password_reset') {
      const copyText = result?.temporaryPassword || ''
      dialog.success({
        title: '密码已重置',
        content: () =>
          h('div', { style: 'display:flex;flex-direction:column;gap:8px;line-height:1.8;' }, [
            h('div', null, `用户：${result?.name || result?.username || '-'}`),
            h('div', null, `账号：${result?.username || '-'}`),
            h('div', { style: 'font-weight:700;color:#d97706;' }, `一次性临时密码：${copyText || '-'}`),
            h('div', { style: 'color:#64748b;font-size:12px;' }, '该密码只在当前弹窗展示，请立即复制并通过其他方式通知申请人。'),
          ]),
        positiveText: '复制密码',
        negativeText: '关闭',
        async onPositiveClick() {
          if (copyText) {
            await navigator.clipboard.writeText(copyText)
            message.success('已复制临时密码')
          }
          return false
        },
      })
    }

    if (action === 'process_log') {
      bizSubmitForm.remark = ''
      processImageList.value = []
      bizSubmitForm.imageList = []
      await reloadCurrentDetail()
      await loadTasks()
      await taskStore.refreshPendingCount()
      message.success('处理记录已保存')
      return
    }

    message.success('任务处理成功')
    leaderActionVisible.value = false
    closeDetail()
    await loadTasks()
    await taskStore.refreshPendingCount()
  } finally {
    submitting.value = false
  }
}

watch(currentTab, () => {
  pagination.currentPage = 1
  loadTasks()
})

onMounted(() => {
  loadTasks()
})
</script>

<template>
  <div class="task-page">
    <section class="task-page__hero">
      <div>
        <h2 class="task-page__title">代办中心</h2>
        <p class="task-page__subtitle">查看当前账号待处理的流程事项。</p>
      </div>
      <NButton
        type="primary"
        @click="loadTasks"
      >
        刷新
      </NButton>
    </section>

    <NCard
      :bordered="false"
      class="task-page__table-card"
    >
      <template #header>
        <NTabs
          v-model:value="currentTab"
          type="line"
          animated
        >
          <NTab name="pending">待办事项</NTab>
          <NTab name="completed">已完成任务</NTab>
          <NTab name="copy">抄送任务</NTab>
          <NTab name="history">历史任务</NTab>
        </NTabs>
      </template>

      <div class="task-page__table-wrap">
        <NDataTable
          remote
          striped
          :bordered="false"
          :loading="loading"
          :columns="columns"
          :data="tasks"
          :single-line="false"
          :scroll-x="980"
          flex-height
          class="task-page__table"
        />

        <NEmpty
          v-if="!loading && !tasks.length"
          description="暂无任务"
          class="task-page__empty"
        />
      </div>

      <template #footer>
        <div class="task-page__pager">
          <NPagination
            :page="pagination.currentPage"
            :page-size="pagination.pageSize"
            :item-count="total"
            :page-sizes="[10, 20, 50, 100]"
            show-size-picker
            @update:page="handlePageChange"
            @update:page-size="handlePageSizeChange"
          />
        </div>
      </template>
    </NCard>

    <NModal
      v-model:show="detailVisible"
      preset="card"
      :mask-closable="false"
      class="task-detail-modal"
      title="任务详情"
      @close="closeDetail"
    >
      <NSpin :show="detailLoading || submitting">
        <div class="task-detail">
          <NDescriptions
            bordered
            :column="4"
            label-placement="left"
          >
            <NDescriptionsItem label="任务名称">{{ detailData.taskName || '-' }}</NDescriptionsItem>
            <NDescriptionsItem label="任务类型">
              {{ detailData.taskSource === 'biz' ? detailData.taskTypeName || '-' : detailData.flowTypeName || '-' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="状态">{{ detailData.statusName || '-' }}</NDescriptionsItem>
            <NDescriptionsItem label="创建时间">{{ detailData.createTime || '-' }}</NDescriptionsItem>
            <NDescriptionsItem
              v-if="detailData.assigneeName"
              label="任务接收人"
            >
              {{ detailData.assigneeName }}
            </NDescriptionsItem>
            <NDescriptionsItem
              v-if="detailData.sourceUserName"
              label="任务发起人"
            >
              {{ detailData.sourceUserName }}
            </NDescriptionsItem>
          </NDescriptions>

          <template v-if="isBizTask && detailData.bizType === 'repair_work_order'">
            <NAlert
              v-if="bizTaskHint"
              type="info"
              :show-icon="false"
            >
              {{ bizTaskHint }}
            </NAlert>

            <RepairWorkOrderDetail
              :key="repairDetailRefreshKey"
              :work-order-uid="detailData.bizUid || ''"
            />

            <section
              v-if="hasAction('transfer') || hasAction('dispatch') || hasAction('handle')"
              class="task-section"
            >
              <div class="task-section__title">负责人操作</div>
              <div class="repair-action-grid">
                <NCard
                  v-if="hasAction('transfer')"
                  size="small"
                  embedded
                >
                  <div class="repair-action-card__head">
                    <NTag
                      size="small"
                      type="warning"
                      :bordered="false"
                    >
                      转交
                    </NTag>
                    <div>
                      <div class="font-medium">内部转交</div>
                      <div class="text-xs text-neutral-400">切换当前负责人</div>
                    </div>
                  </div>
                  <NButton
                    type="warning"
                    secondary
                    block
                    @click="openLeaderAction('transfer')"
                  >
                    选择负责人
                  </NButton>
                </NCard>

                <NCard
                  v-if="hasAction('dispatch')"
                  size="small"
                  embedded
                >
                  <div class="repair-action-card__head">
                    <NTag
                      size="small"
                      type="info"
                      :bordered="false"
                    >
                      派单
                    </NTag>
                    <div>
                      <div class="font-medium">派单处理</div>
                      <div class="text-xs text-neutral-400">指定执行人处理</div>
                    </div>
                  </div>
                  <NButton
                    type="info"
                    secondary
                    block
                    @click="openLeaderAction('dispatch')"
                  >
                    选择执行人
                  </NButton>
                </NCard>

                <NCard
                  v-if="hasAction('handle')"
                  size="small"
                  embedded
                >
                  <div class="repair-action-card__head">
                    <NTag
                      size="small"
                      type="primary"
                      :bordered="false"
                    >
                      处理
                    </NTag>
                    <div>
                      <div class="font-medium">自行处理</div>
                      <div class="text-xs text-neutral-400">负责人直接进入处理环节</div>
                    </div>
                  </div>
                  <NButton
                    type="primary"
                    block
                    @click="openLeaderAction('handle')"
                  >
                    开始处理
                  </NButton>
                </NCard>
              </div>
            </section>

            <section
              v-if="hasAction('agree') || hasAction('reject') || hasAction('complete_confirm') || hasAction('complete_reject')"
              class="task-section"
            >
              <NFormItem label="处理意见">
                <NInput
                  v-model:value="bizSubmitForm.comment"
                  type="textarea"
                />
              </NFormItem>
              <NFlex>
                <NButton
                  v-if="hasAction('agree')"
                  type="primary"
                  @click="handleBizAction('agree')"
                >
                  同意
                </NButton>
                <NButton
                  v-if="hasAction('reject')"
                  type="error"
                  @click="handleBizAction('reject')"
                >
                  驳回
                </NButton>
                <NButton
                  v-if="hasAction('complete_confirm')"
                  type="primary"
                  @click="handleBizAction('complete_confirm')"
                >
                  确认完成
                </NButton>
                <NButton
                  v-if="hasAction('complete_reject')"
                  type="error"
                  @click="handleBizAction('complete_reject')"
                >
                  退回处理
                </NButton>
              </NFlex>
            </section>

            <section
              v-if="hasAction('process_log') || hasAction('submit_review')"
              class="task-section"
            >
              <div class="task-section__title">处理任务</div>
              <NAlert
                type="info"
                :show-icon="false"
              >
                当前已记录处理次数：{{ detailData.meta?.handlerLogCount || 0 }}，至少 1 次处理记录后才可以提交审核。
              </NAlert>
              <NFormItem :label="getActionField('process_log', 'remark')?.label || '处理记录'">
                <NInput
                  v-model:value="bizSubmitForm.remark"
                  type="textarea"
                  :placeholder="getActionField('process_log', 'remark')?.placeholder || '请输入本次处理内容'"
                />
              </NFormItem>
              <div class="task-upload-wall">
                <NUpload
                  :custom-request="uploadProcessImage"
                  :default-upload="false"
                  :show-file-list="false"
                  accept="image/*"
                >
                  <NButton secondary>上传处理图片</NButton>
                </NUpload>
                <div class="task-upload-grid">
                  <div
                    v-for="(item, index) in processImageList"
                    :key="item.id || item.url || index"
                    class="task-upload-item"
                  >
                    <img
                      :src="item.url || ''"
                      alt=""
                    >
                    <button
                      type="button"
                      class="task-upload-remove"
                      @click="removeProcessImage(index)"
                    >
                      <Icon icon="ph:trash" />
                    </button>
                  </div>
                </div>
              </div>
              <NAlert
                v-if="getActionHint('submit_review')"
                type="warning"
                :show-icon="false"
              >
                {{ getActionHint('submit_review') }}
              </NAlert>
              <NFlex>
                <NButton
                  v-if="hasAction('process_log')"
                  type="primary"
                  @click="handleBizAction('process_log')"
                >
                  记录处理
                </NButton>
                <NButton
                  v-if="hasAction('submit_review')"
                  type="warning"
                  @click="handleBizAction('submit_review')"
                >
                  提交审核
                </NButton>
              </NFlex>
            </section>
          </template>

          <template v-else-if="isBizTask">
            <NDescriptions
              bordered
              :column="2"
              title="任务内容"
            >
              <NDescriptionsItem label="任务类型">
                {{ detailData.taskTypeName || '-' }}
              </NDescriptionsItem>
              <NDescriptionsItem label="发起人">
                {{ detailData.sourceUserName || '-' }}
              </NDescriptionsItem>
              <NDescriptionsItem
                v-if="detailData.detailType === 'user_password_reset'"
                label="申请用户"
              >
                {{ detailData.data?.applicant?.name || '-' }}
              </NDescriptionsItem>
              <NDescriptionsItem
                v-if="detailData.detailType === 'user_password_reset'"
                label="登录账号"
              >
                {{ detailData.data?.applicant?.username || '-' }}
              </NDescriptionsItem>
              <NDescriptionsItem
                v-if="detailData.detailType === 'user_password_reset'"
                label="手机号"
              >
                {{ detailData.data?.applicant?.phone || '-' }}
              </NDescriptionsItem>
              <NDescriptionsItem
                v-if="detailData.detailType === 'user_password_reset'"
                label="申请时间"
              >
                {{ detailData.data?.applyTime || '-' }}
              </NDescriptionsItem>
              <NDescriptionsItem
                v-if="detailData.detailType === 'user_password_reset'"
                label="处理结果"
              >
                {{ detailData.data?.resultName || detailData.statusName || '-' }}
              </NDescriptionsItem>
              <NDescriptionsItem
                v-if="detailData.detailType === 'user_password_reset'"
                label="处理时间"
              >
                {{ detailData.data?.completeTime || '-' }}
              </NDescriptionsItem>
              <NDescriptionsItem
                v-if="detailData.detailType === 'user_password_reset'"
                label="处理说明"
                :span="2"
              >
                {{ detailData.data?.comment || '-' }}
              </NDescriptionsItem>
              <NDescriptionsItem
                v-if="detailData.detailType === 'user_password_reset'"
                label="申请原因"
                :span="2"
              >
                {{ detailData.data?.reason || '-' }}
              </NDescriptionsItem>
            </NDescriptions>

            <NAlert
              v-if="bizTaskHint"
              type="info"
              :show-icon="false"
            >
              {{ bizTaskHint }}
            </NAlert>

            <NFormItem
              v-if="hasAction('agree') || hasAction('reject')"
              label="处理意见"
            >
              <NInput
                v-model:value="bizSubmitForm.comment"
                type="textarea"
              />
            </NFormItem>
            <NFlex v-if="hasAction('agree') || hasAction('reject')">
              <NButton
                v-if="hasAction('agree')"
                type="primary"
                @click="handleBizAction('agree')"
              >
                同意
              </NButton>
              <NButton
                v-if="hasAction('reject')"
                type="error"
                @click="handleBizAction('reject')"
              >
                拒绝
              </NButton>
            </NFlex>
          </template>

          <template v-else-if="detailData.flowType === FlowDefinitionTypeOptions.PURCHASE_APPLY_FLOW">
            <NDescriptions
              bordered
              title="采购申请单"
            >
              <NDescriptionsItem label="编码">{{ detailData.data?.code || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="申请人">{{ detailData.data?.createName || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="需求来源">{{ detailData.data?.sourceTypeName || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="申请时间">{{ detailData.data?.applyTimeName || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="需求到货时间">{{ detailData.data?.expectTimeName || '-' }}</NDescriptionsItem>
            </NDescriptions>
            <div class="task-section">
              <div class="task-section__title">采购申请明细单</div>
              <NDataTable
                :columns="purchaseApplyColumns"
                :data="purchaseDetailList"
                :pagination="false"
                :scroll-x="1180"
                size="small"
              />
            </div>
            <NTag
              v-if="getActionHint('approve')"
              size="small"
              :type="canEditPrice ? 'warning' : 'default'"
              :bordered="false"
            >
              {{ getActionHint('approve') }}
            </NTag>
          </template>

          <template v-else-if="detailData.flowType === FlowDefinitionTypeOptions.PURCHASE_ORDER_FLOW">
            <NDescriptions
              bordered
              title="采购订单信息"
              :column="4"
            >
              <NDescriptionsItem label="订单编号">{{ detailData.data?.code || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="供应商">{{ detailData.data?.supplierName || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="订单类型">{{ detailData.data?.orderTypeName || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="状态">{{ detailData.data?.statusName || detailData.statusName || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="来源申请">{{ detailData.data?.applyOrderCode || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="来源订单">{{ detailData.data?.sourceOrderCode || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="预计到货">{{ detailData.data?.expectTimeName || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="含税总额">{{ formatMoney(detailData.data?.totalAmount) }}</NDescriptionsItem>
              <NDescriptionsItem label="不含税总额">{{ formatMoney(detailData.data?.totalAmountWithoutTax) }}</NDescriptionsItem>
              <NDescriptionsItem
                label="备注"
                :span="3"
              >
                {{ detailData.data?.remark || '-' }}
              </NDescriptionsItem>
            </NDescriptions>
            <div class="task-section">
              <div class="task-section__title">采购订单明细</div>
              <NDataTable
                :columns="purchaseOrderColumns"
                :data="detailData.data?.detailList || []"
                :pagination="false"
                :scroll-x="1260"
                size="small"
              />
            </div>
          </template>

          <template v-else-if="detailData.flowType === FlowDefinitionTypeOptions.INVENTORY_REQUEST_FLOW">
            <NDescriptions
              bordered
              title="领料申请信息"
              :column="4"
            >
              <NDescriptionsItem label="申请单号">{{ detailData.data?.code || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="状态">{{ detailData.data?.statusName || detailData.statusName || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="领料仓库">{{ detailData.data?.warehouseName || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="总数量">{{ detailData.data?.totalQuantity || 0 }}</NDescriptionsItem>
              <NDescriptionsItem label="用途类型">{{ detailData.data?.usageTypeName || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="业务类型">{{ detailData.data?.bizTypeName || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="关联对象">{{ detailData.data?.bizName || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="申请时间">{{ detailData.data?.applyTimeName || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="期望时间">{{ detailData.data?.expectTimeName || '-' }}</NDescriptionsItem>
              <NDescriptionsItem
                label="备注"
                :span="3"
              >
                {{ detailData.data?.remark || '-' }}
              </NDescriptionsItem>
            </NDescriptions>
            <div class="task-section">
              <div class="task-section__title">领料明细</div>
              <NDataTable
                :columns="inventoryColumns"
                :data="detailData.data?.detailList || []"
                :pagination="false"
                :scroll-x="1140"
                size="small"
              />
            </div>
          </template>

          <template v-else-if="detailData.flowType === FlowDefinitionTypeOptions.PRODUCTION_PLAN_FLOW">
            <NDescriptions
              bordered
              title="生产计划"
              :column="2"
            >
              <NDescriptionsItem label="计划名称">
                <NInput
                  v-model:value="productionPlanData.name"
                  :disabled="!canEditPlan"
                />
              </NDescriptionsItem>
              <NDescriptionsItem label="当前节点">
                {{ productionPlanData.currentNodeName || '-' }}
              </NDescriptionsItem>
              <NDescriptionsItem label="开工时间">
                <NDatePicker
                  v-model:value="productionPlanData.startTime"
                  type="datetime"
                  class="w-full"
                  :disabled="!canEditPlan"
                  value-format="x"
                />
              </NDescriptionsItem>
              <NDescriptionsItem label="计划完成">
                <NDatePicker
                  v-model:value="productionPlanData.planCompleteTime"
                  type="datetime"
                  class="w-full"
                  :disabled="!canEditPlan"
                  value-format="x"
                />
              </NDescriptionsItem>
              <NDescriptionsItem
                label="备注"
                :span="2"
              >
                <NInput
                  v-model:value="productionPlanData.remark"
                  type="textarea"
                  :disabled="!canEditPlan"
                />
              </NDescriptionsItem>
            </NDescriptions>
            <div class="task-section">
              <div class="task-section__title">生产成品明细</div>
              <NDataTable
                :columns="productionPlanColumns"
                :data="productionPlanData.productList || []"
                :pagination="false"
                :scroll-x="980"
                size="small"
              />
            </div>
            <NTag
              v-if="getActionHint('approve')"
              size="small"
              :type="canEditPlan ? 'warning' : 'default'"
              :bordered="false"
            >
              {{ getActionHint('approve') }}
            </NTag>
          </template>

          <section
            v-if="isFlowTask"
            class="task-section"
          >
            <div class="task-section__title">流程日志</div>
            <NDataTable
              :columns="flowLogColumns"
              :data="flowLogs"
              :pagination="false"
              :scroll-x="860"
              size="small"
            />
          </section>

          <section
            v-if="isFlowTask && (hasAction('approve') || hasAction('reject'))"
            class="task-section"
          >
            <NFormItem label="处理意见">
              <NInput
                v-model:value="flowSubmitForm.comment"
                type="textarea"
                placeholder="请输入审批意见"
              />
            </NFormItem>
            <NFlex>
              <NButton
                v-if="hasAction('approve')"
                type="primary"
                @click="handleFlowAction('approve')"
              >
                同意
              </NButton>
              <NButton
                v-if="hasAction('reject')"
                type="error"
                @click="handleFlowAction('reject')"
              >
                驳回
              </NButton>
            </NFlex>
          </section>
        </div>
      </NSpin>
    </NModal>

    <NModal
      v-model:show="leaderActionVisible"
      preset="card"
      :mask-closable="false"
      style="width: 420px"
      :title="currentLeaderAction === 'transfer' ? '选择内部转交负责人' : '选择派单人员'"
    >
      <div class="task-detail">
        <NSelect
          v-model:value="selectedLeaderTargetUid"
          placeholder="请选择用户"
          :options="currentLeaderActionOptions"
        />
        <NFlex justify="end">
          <NButton @click="leaderActionVisible = false">取消</NButton>
          <NButton
            type="primary"
            @click="confirmLeaderAction"
          >
            确定
          </NButton>
        </NFlex>
      </div>
    </NModal>
  </div>
</template>

<style scoped>
.task-page {
  box-sizing: border-box;
  display: flex;
  height: 100%;
  min-height: 100%;
  flex-direction: column;
  gap: 16px;
  overflow: hidden;
  padding: 16px;
  background: rgb(250, 250, 250);
}

.task-page__hero {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.task-page__title {
  margin: 0;
  font-size: 24px;
  font-weight: 700;
  line-height: 1.2;
}

.task-page__subtitle {
  margin: 8px 0 0;
  color: rgb(115, 115, 115);
}

.task-page__table-card {
  display: flex;
  min-height: 0;
  flex: 1;
}

.task-page__table-card :deep(.n-card__content) {
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  padding-top: 0;
}

.task-page__table-wrap {
  position: relative;
  flex: 1;
  min-height: 0;
}

.task-page__table {
  height: 100%;
}

.task-page__pager {
  display: flex;
  justify-content: flex-end;
}

.task-page__empty {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(255, 255, 255);
}

.task-detail-modal {
  width: min(1320px, calc(100vw - 48px));
}

.task-detail {
  display: grid;
  gap: 16px;
  max-height: calc(100vh - 180px);
  overflow: auto;
}

.task-section {
  display: grid;
  gap: 12px;
}

.task-section__title {
  font-size: 14px;
  font-weight: 600;
}

.repair-action-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.repair-action-card__head {
  display: grid;
  gap: 10px;
  margin-bottom: 12px;
}

.task-upload-wall {
  display: grid;
  gap: 12px;
}

.task-upload-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(96px, 96px));
  gap: 12px;
}

.task-upload-item {
  position: relative;
  width: 96px;
  height: 96px;
  overflow: hidden;
  border-radius: 8px;
  background: rgb(245, 245, 245);
}

.task-upload-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.task-upload-remove {
  position: absolute;
  top: 6px;
  right: 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border: 0;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.72);
  color: rgb(255, 255, 255);
  cursor: pointer;
}

@media (max-width: 960px) {
  .repair-action-grid {
    grid-template-columns: 1fr;
  }
}
</style>
