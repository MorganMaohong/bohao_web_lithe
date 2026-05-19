<script setup lang="ts">
import type { DataTableColumns } from 'naive-ui'
import { Icon } from '@iconify/vue'
import { NButton, NCard, NDataTable, NDatePicker, NDrawer, NDrawerContent, NModal, NPagination, NPopconfirm, NSelect, NTag } from 'naive-ui'
import { computed, h, reactive, ref } from 'vue'

import { deleteInspectionDaily, fetchInspectionDailyList, INSPECTION_PROJECT_CUSTOM, type InspectionDailyQuery, type InspectionDailyQueryData, type InspectionDailyVo } from '@/api'
import type { PageVo } from '@/api/systemUser'
import { toRefsPreferencesStore } from '@/stores'

import InspectionDailyDetail from './components/InspectionDailyDetail.vue'
import InspectionDailyForm from './components/InspectionDailyForm.vue'

const { isDark } = toRefsPreferencesStore()

const query = reactive<InspectionDailyQuery>({
  currentPage: 1,
  pageSize: 50,
  desc: true,
  projectGroupUid: undefined,
  projectUidList: [],
  userUidList: [],
})

const loading = ref(false)
const dateRange = ref<[number, number] | null>(null)
const formVisible = ref(false)
const detailVisible = ref(false)
const currentUid = ref('')

const pageData = reactive<PageVo<InspectionDailyVo, InspectionDailyQueryData>>({
  count: 0,
  currentPage: 1,
  extraData: {},
  list: [],
  pageSize: 50,
})

function stationName(row: InspectionDailyVo) {
  if (row.projectUid === INSPECTION_PROJECT_CUSTOM) return row.customProjectName || '-'
  return row.projectName || '-'
}

function imageCountTag(count: number, type: 'info' | 'success' | 'warning') {
  return h(NTag, { bordered: false, type, size: 'small' }, () => `${count} 张`)
}

function updateDateRange(value: [number, number] | null) {
  dateRange.value = value
  query.createStartTime = value?.[0] ?? null
  query.createEndTime = value?.[1] ?? null
}

async function loadInspectionDaily() {
  loading.value = true
  try {
    const data = await fetchInspectionDailyList(query)
    Object.assign(pageData, data)
  } catch {
    pageData.list = []
    pageData.count = 0
  } finally {
    loading.value = false
  }
}

function searchInspectionDaily() {
  query.currentPage = 1
  loadInspectionDaily()
}

function resetInspectionDaily() {
  query.currentPage = 1
  query.pageSize = 50
  query.desc = true
  query.projectGroupUid = undefined
  query.projectUidList = []
  query.userUidList = []
  query.createStartTime = null
  query.createEndTime = null
  dateRange.value = null
  loadInspectionDaily()
}

function toggleSort() {
  query.desc = !query.desc
  query.currentPage = 1
  loadInspectionDaily()
}

function openCreate() {
  currentUid.value = ''
  formVisible.value = true
}

function openEdit(uid?: string | null) {
  if (!uid) return
  currentUid.value = uid
  formVisible.value = true
}

function openDetail(uid?: string | null) {
  if (!uid) return
  currentUid.value = uid
  detailVisible.value = true
}

async function removeInspectionDaily(uid?: string | null) {
  if (!uid) return
  await deleteInspectionDaily(uid)
  loadInspectionDaily()
}

function handlePageChange(page: number) {
  query.currentPage = page
  loadInspectionDaily()
}

function handlePageSizeChange(pageSize: number) {
  query.pageSize = pageSize
  query.currentPage = 1
  loadInspectionDaily()
}

function handleFormClose() {
  formVisible.value = false
  loadInspectionDaily()
}

const columns = computed<DataTableColumns<InspectionDailyVo>>(() => [
  {
    title: '厂站名称',
    key: 'projectName',
    minWidth: 220,
    ellipsis: { tooltip: true },
    render: (row) => stationName(row),
  },
  { title: '创建人', key: 'createName', minWidth: 120, ellipsis: { tooltip: true } },
  {
    title: () =>
      h('button', { class: 'inspection-daily-sort-button', type: 'button', onClick: toggleSort }, [
        h('span', null, '巡检时间'),
        h(Icon, { icon: query.desc ? 'ph:caret-down' : 'ph:caret-up' }),
      ]),
    key: 'createTime',
    minWidth: 180,
    ellipsis: { tooltip: true },
  },
  {
    title: '照片情况',
    key: 'images',
    minWidth: 320,
    render: (row) =>
      h('div', { class: 'inspection-daily-counts' }, [
        imageCountTag(row.equipmentMaintainImageList?.length || 0, 'info'),
        imageCountTag(row.factoryLooksImageList?.length || 0, 'success'),
        imageCountTag(row.ledgerInspectionRecordImageList?.length || 0, 'warning'),
      ]),
  },
  { title: '备注', key: 'remark', minWidth: 320, ellipsis: { tooltip: true } },
  {
    title: '操作',
    key: 'actions',
    width: 170,
    fixed: 'right',
    render: (row) =>
      h('div', { class: 'inspection-daily-actions' }, [
        h(NButton, { text: true, type: 'primary', onClick: () => openDetail(row.uid) }, () => '详情'),
        h(NButton, { text: true, onClick: () => openEdit(row.uid) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeInspectionDaily(row.uid) },
          {
            trigger: () => h(NButton, { text: true, type: 'error' }, () => '删除'),
            default: () => '确定删除这条巡检记录吗？',
          },
        ),
      ]),
  },
])

loadInspectionDaily()
</script>

<template>
  <div
    class="inspection-daily-page"
    :class="{ 'inspection-daily-page--dark': isDark }"
  >
    <main class="inspection-daily-content">
      <header class="inspection-daily-header">
        <div class="inspection-daily-title">
          <Icon
            icon="ph:clipboard-text"
            class="inspection-daily-title-icon"
          />
          <div>
            <div class="text-base font-medium">日常巡检</div>
            <div class="text-xs text-neutral-400">日常运维巡检记录、附件归档与设备维护跟踪</div>
          </div>
        </div>
      </header>

      <NCard
        :bordered="false"
        class="inspection-daily-card"
      >
        <div class="inspection-daily-toolbar">
          <NSelect
            v-model:value="query.projectGroupUid"
            clearable
            filterable
            placeholder="请选择片区"
            :options="pageData.extraData.projectGroupTreeOptions || []"
          />
          <NSelect
            v-model:value="query.projectUidList"
            multiple
            clearable
            filterable
            max-tag-count="responsive"
            placeholder="请选择厂站"
            :options="pageData.extraData.projectOptions || []"
          />
          <NSelect
            v-model:value="query.userUidList"
            multiple
            clearable
            filterable
            max-tag-count="responsive"
            placeholder="请选择创建人"
            :options="pageData.extraData.userOptions || []"
          />
          <NDatePicker
            :value="dateRange"
            clearable
            type="datetimerange"
            start-placeholder="开始时间"
            end-placeholder="结束时间"
            @update:value="updateDateRange"
          />
          <div class="inspection-daily-toolbar-actions">
            <NButton
              type="primary"
              secondary
              @click="searchInspectionDaily"
            >
              搜索
            </NButton>
            <NButton
              secondary
              @click="resetInspectionDaily"
            >
              重置
            </NButton>
            <NButton
              type="primary"
              @click="openCreate"
            >
              新增巡检
            </NButton>
          </div>
        </div>

        <NDataTable
          flex-height
          class="inspection-daily-table"
          :columns="columns"
          :data="pageData.list"
          :loading="loading"
          :pagination="false"
          :row-key="(row) => row.uid || ''"
          :scroll-x="1460"
          size="small"
        />

        <footer class="inspection-daily-footer">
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
      :default-width="980"
      resizable
    >
      <NDrawerContent
        title="日常巡检信息"
        closable
      >
        <InspectionDailyForm
          :uid="currentUid || undefined"
          @close="handleFormClose"
        />
      </NDrawerContent>
    </NDrawer>

    <NModal
      v-model:show="detailVisible"
      preset="card"
      class="inspection-daily-detail-modal"
      title="日常巡检详情"
      :bordered="false"
    >
      <InspectionDailyDetail :uid="currentUid" />
    </NModal>
  </div>
</template>

<style scoped>
.inspection-daily-page {
  height: 100%;
  min-height: 0;
  padding: 12px;
  overflow: hidden;
  background: rgb(250, 250, 250);
  box-sizing: border-box;
}

.inspection-daily-page--dark {
  background: rgb(23, 23, 23);
}

.inspection-daily-content {
  display: flex;
  min-height: 0;
  height: 100%;
  overflow: hidden;
  flex-direction: column;
  border-radius: 8px;
  background: rgb(255, 255, 255);
  box-shadow: 0 8px 28px rgba(15, 23, 42, 0.06);
}

.inspection-daily-header {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 14px 16px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.16);
}

.inspection-daily-title {
  display: flex;
  align-items: center;
  gap: 12px;
}

.inspection-daily-title-icon {
  box-sizing: border-box;
  width: 38px;
  height: 38px;
  padding: 8px;
  border-radius: 8px;
  background: rgba(245, 158, 11, 0.12);
  color: rgb(217, 119, 6);
}

.inspection-daily-card {
  height: 100%;
  overflow: hidden;
}

.inspection-daily-card :deep(.n-card__content),
.inspection-daily-card :deep(.n-card-content) {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  min-height: 0;
  padding: 12px;
}

.inspection-daily-toolbar {
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.1fr) max-content;
  gap: 12px;
  align-items: center;
}

.inspection-daily-toolbar-actions {
  display: flex;
  gap: 8px;
  white-space: nowrap;
}

.inspection-daily-table {
  min-height: 0;
  flex: 1 1 auto;
}

.inspection-daily-footer {
  display: flex;
  justify-content: flex-end;
}

.inspection-daily-actions,
.inspection-daily-counts {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

:deep(.inspection-daily-sort-button) {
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

.inspection-daily-detail-modal {
  width: min(1180px, calc(100vw - 32px));
}

.inspection-daily-page--dark .inspection-daily-content {
  background: rgb(38, 38, 38);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.24);
}

@media (max-width: 1100px) {
  .inspection-daily-toolbar {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .inspection-daily-toolbar-actions {
    grid-column: 1 / -1;
    flex-wrap: wrap;
    white-space: normal;
  }
}

@media (max-width: 720px) {
  .inspection-daily-toolbar {
    grid-template-columns: 1fr;
  }
}
</style>
