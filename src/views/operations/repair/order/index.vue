<script setup lang="ts">
import type { DataTableColumns } from 'naive-ui'
import { Icon } from '@iconify/vue'
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NInput,
  NModal,
  NPagination,
  NPopconfirm,
  NSelect,
  NTag,
} from 'naive-ui'
import { computed, h, reactive, ref } from 'vue'

import { deleteRepairWorkOrder, fetchRepairWorkOrders, type RepairWorkOrderQuery, type RepairWorkOrderQueryData, type RepairWorkOrderVo } from '@/api'
import type { PageVo } from '@/api/systemUser'
import { toRefsPreferencesStore } from '@/stores'

import RepairWorkOrderDetail from './components/RepairWorkOrderDetail.vue'
import RepairWorkOrderForm from './components/RepairWorkOrderForm.vue'

const { isDark } = toRefsPreferencesStore()

const query = reactive<RepairWorkOrderQuery>({
  currentPage: 1,
  pageSize: 50,
  desc: true,
  name: '',
  projectGroupUid: undefined,
})

const loading = ref(false)
const dateRange = ref<[number, number] | null>(null)
const formVisible = ref(false)
const detailVisible = ref(false)
const currentUid = ref('')

const pageData = reactive<PageVo<RepairWorkOrderVo, RepairWorkOrderQueryData>>({
  count: 0,
  currentPage: 1,
  extraData: {},
  list: [],
  pageSize: 50,
})

function statusTagType(status?: string) {
  if (status?.includes('complete')) return 'success'
  if (status?.includes('processing')) return 'info'
  if (status?.includes('wait')) return 'warning'
  return 'default'
}

function levelTagType(level?: string) {
  if (level?.includes('express')) return 'error'
  if (level?.includes('important')) return 'warning'
  return 'info'
}

function updateDateRange(value: [number, number] | null) {
  dateRange.value = value
  query.createStartTime = value?.[0] ?? null
  query.createEndTime = value?.[1] ?? null
}

async function loadOrders() {
  loading.value = true
  try {
    const data = await fetchRepairWorkOrders(query)
    Object.assign(pageData, data)
  } catch {
    pageData.list = []
    pageData.count = 0
  } finally {
    loading.value = false
  }
}

function searchOrders() {
  query.currentPage = 1
  loadOrders()
}

function resetOrders() {
  query.currentPage = 1
  query.pageSize = 50
  query.desc = true
  query.name = ''
  query.projectGroupUid = undefined
  query.createStartTime = null
  query.createEndTime = null
  dateRange.value = null
  loadOrders()
}

function toggleSort() {
  query.desc = !query.desc
  query.currentPage = 1
  loadOrders()
}

function openCreate() {
  currentUid.value = ''
  formVisible.value = true
}

function openDetail(uid?: string | null) {
  if (!uid) return
  currentUid.value = uid
  detailVisible.value = true
}

async function removeOrder(uid?: string | null) {
  if (!uid) return
  await deleteRepairWorkOrder(uid)
  loadOrders()
}

function handlePageChange(page: number) {
  query.currentPage = page
  loadOrders()
}

function handlePageSizeChange(pageSize: number) {
  query.pageSize = pageSize
  query.currentPage = 1
  loadOrders()
}

function handleFormClose() {
  formVisible.value = false
  loadOrders()
}

const columns = computed<DataTableColumns<RepairWorkOrderVo>>(() => [
  {
    title: () =>
      h('button', { class: 'repair-sort-button', type: 'button', onClick: toggleSort }, [
        h('span', null, '报修时间'),
        h(Icon, { icon: query.desc ? 'ph:caret-down' : 'ph:caret-up' }),
      ]),
    key: 'createTime',
    minWidth: 180,
    ellipsis: { tooltip: true },
  },
  { title: '工单名称', key: 'name', minWidth: 180, ellipsis: { tooltip: true } },
  { title: '问题描述', key: 'remark', minWidth: 240, ellipsis: { tooltip: true } },
  { title: '所属项目', key: 'projectName', minWidth: 180, ellipsis: { tooltip: true } },
  {
    title: '状态',
    key: 'statusName',
    minWidth: 120,
    render: (row) => h(NTag, { bordered: false, type: statusTagType(row.status) }, () => row.statusName || '-'),
  },
  {
    title: '紧急程度',
    key: 'levelName',
    minWidth: 120,
    render: (row) => h(NTag, { bordered: false, type: levelTagType(row.level) }, () => row.levelName || '-'),
  },
  { title: '负责人', key: 'leaderName', minWidth: 120, ellipsis: { tooltip: true } },
  { title: '联系人', key: 'createName', minWidth: 120, ellipsis: { tooltip: true } },
  { title: '联系电话', key: 'phone', minWidth: 140, ellipsis: { tooltip: true } },
  { title: '更新时间', key: 'updateTime', minWidth: 180, ellipsis: { tooltip: true } },
  {
    title: '操作',
    key: 'actions',
    width: 140,
    fixed: 'right',
    render: (row) =>
      h('div', { class: 'repair-order-actions' }, [
        h(
          NButton,
          {
            text: true,
            type: 'primary',
            onClick: () => openDetail(row.uid),
          },
          () => '详情',
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeOrder(row.uid) },
          {
            trigger: () =>
              h(
                NButton,
                { text: true, type: 'error' },
                () => '删除',
              ),
            default: () => '确定删除该工单吗？',
          },
        ),
      ]),
  },
])

loadOrders()
</script>

<template>
  <div
    class="repair-order-page"
    :class="{ 'repair-order-page--dark': isDark }"
  >
    <main class="repair-order-content">
      <header class="repair-order-header">
        <div class="repair-order-title">
          <Icon
            icon="ph:wrench"
            class="repair-order-title-icon"
          />
          <div>
            <div class="text-base font-medium">工单管理</div>
            <div class="text-xs text-neutral-400">运维报修工单查询、创建与详情追踪</div>
          </div>
        </div>
      </header>

      <NCard
        :bordered="false"
        class="repair-order-card"
      >
        <div class="repair-order-toolbar">
          <NSelect
            v-model:value="query.projectGroupUid"
            clearable
            filterable
            placeholder="请选择片区"
            :options="pageData.extraData.projectGroupTreeOptions || []"
          />
          <NInput
            v-model:value="query.name"
            clearable
            placeholder="请输入工单名称"
            @keyup.enter="searchOrders"
          />
          <NDatePicker
            :value="dateRange"
            clearable
            type="datetimerange"
            start-placeholder="开始时间"
            end-placeholder="结束时间"
            @update:value="updateDateRange"
          />
          <div class="repair-order-toolbar-actions">
            <NButton
              type="primary"
              secondary
              @click="searchOrders"
            >
              搜索
            </NButton>
            <NButton
              secondary
              @click="resetOrders"
            >
              重置
            </NButton>
            <NButton
              type="primary"
              @click="openCreate"
            >
              新增工单
            </NButton>
          </div>
        </div>

        <NDataTable
          flex-height
          class="repair-order-table"
          :columns="columns"
          :data="pageData.list"
          :loading="loading"
          :pagination="false"
          :row-key="(row) => row.uid || ''"
          :scroll-x="1700"
          size="small"
        />

        <footer class="repair-order-footer">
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
    </main>

    <NDrawer
      v-model:show="formVisible"
      placement="right"
      :default-width="720"
      resizable
    >
      <NDrawerContent
        title="工单信息"
        closable
      >
        <RepairWorkOrderForm
          :uid="currentUid || undefined"
          @close="handleFormClose"
        />
      </NDrawerContent>
    </NDrawer>

    <NModal
      v-model:show="detailVisible"
      preset="card"
      class="repair-order-detail-modal"
      title="工单详情"
      :bordered="false"
      :mask-closable="false"
    >
      <RepairWorkOrderDetail :work-order-uid="currentUid" />
    </NModal>
  </div>
</template>

<style scoped>
.repair-order-page {
  height: 100%;
  min-height: 0;
  padding: 12px;
  overflow: hidden;
  background: rgb(250, 250, 250);
  box-sizing: border-box;
}

.repair-order-page--dark {
  background: rgb(23, 23, 23);
}

.repair-order-content {
  display: flex;
  min-height: 0;
  height: 100%;
  overflow: hidden;
  flex-direction: column;
  border-radius: 8px;
  background: rgb(255, 255, 255);
  box-shadow: 0 8px 28px rgba(15, 23, 42, 0.06);
}

.repair-order-header {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 14px 16px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.16);
}

.repair-order-title {
  display: flex;
  align-items: center;
  gap: 12px;
}

.repair-order-title-icon {
  box-sizing: border-box;
  width: 38px;
  height: 38px;
  padding: 8px;
  border-radius: 8px;
  background: rgba(59, 130, 246, 0.1);
  color: rgb(37, 99, 235);
}

.repair-order-card {
  height: 100%;
  overflow: hidden;
}

.repair-order-card :deep(.n-card__content),
.repair-order-card :deep(.n-card-content) {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  min-height: 0;
  padding: 12px;
}

.repair-order-toolbar {
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1fr) minmax(0, 1.1fr) max-content;
  gap: 12px;
  align-items: center;
}

.repair-order-toolbar-actions {
  display: flex;
  gap: 8px;
  white-space: nowrap;
}

.repair-order-table {
  min-height: 0;
  flex: 1 1 auto;
}

.repair-order-footer {
  display: flex;
  justify-content: flex-end;
}

.repair-order-actions {
  display: flex;
  gap: 8px;
}

:deep(.repair-sort-button) {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 0;
  padding: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
  font: inherit;
}

.repair-order-detail-modal {
  width: min(1200px, calc(100vw - 32px));
}

.repair-order-page--dark .repair-order-content {
  background: rgb(38, 38, 38);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.24);
}

@media (max-width: 960px) {
  .repair-order-toolbar {
    grid-template-columns: 1fr;
  }

  .repair-order-toolbar-actions {
    flex-wrap: wrap;
    white-space: normal;
  }
}
</style>
