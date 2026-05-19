<script setup lang="ts">
import type { DataTableColumns } from 'naive-ui'
import { Icon } from '@iconify/vue'
import { NButton, NCard, NDataTable, NDatePicker, NDrawer, NDrawerContent, NInput, NModal, NPagination, NPopconfirm, NSelect, NTag } from 'naive-ui'
import { computed, h, reactive, ref } from 'vue'

import { deleteInspectionStation, fetchInspectionStations, INSPECTION_PROJECT_CUSTOM, type InspectionStationQuery, type InspectionStationQueryData, type InspectionStationVo } from '@/api'
import type { PageVo } from '@/api/systemUser'
import { toRefsPreferencesStore } from '@/stores'

import InspectionStationDetail from './components/InspectionStationDetail.vue'
import InspectionStationForm from './components/InspectionStationForm.vue'

const { isDark } = toRefsPreferencesStore()

const query = reactive<InspectionStationQuery>({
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

const pageData = reactive<PageVo<InspectionStationVo, InspectionStationQueryData>>({
  count: 0,
  currentPage: 1,
  extraData: {},
  list: [],
  pageSize: 50,
})

function stationName(row: InspectionStationVo) {
  if (row.projectUid === INSPECTION_PROJECT_CUSTOM) return row.customProjectName || '-'
  return row.projectName || '-'
}

function imageCountTag(count: number, type: 'info' | 'success' | 'warning' | 'error') {
  return h(NTag, { bordered: false, type, size: 'small' }, () => `${count} 张`)
}

function updateDateRange(value: [number, number] | null) {
  dateRange.value = value
  query.createStartTime = value?.[0] ?? null
  query.createEndTime = value?.[1] ?? null
}

async function loadStations() {
  loading.value = true
  try {
    const data = await fetchInspectionStations(query)
    Object.assign(pageData, data)
  } catch {
    pageData.list = []
    pageData.count = 0
  } finally {
    loading.value = false
  }
}

function searchStations() {
  query.currentPage = 1
  loadStations()
}

function resetStations() {
  query.currentPage = 1
  query.pageSize = 50
  query.desc = true
  query.projectGroupUid = undefined
  query.projectUidList = []
  query.userUidList = []
  query.createStartTime = null
  query.createEndTime = null
  dateRange.value = null
  loadStations()
}

function toggleSort() {
  query.desc = !query.desc
  query.currentPage = 1
  loadStations()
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

async function removeStation(uid?: string | null) {
  if (!uid) return
  await deleteInspectionStation(uid)
  loadStations()
}

function handlePageChange(page: number) {
  query.currentPage = page
  loadStations()
}

function handlePageSizeChange(pageSize: number) {
  query.pageSize = pageSize
  query.currentPage = 1
  loadStations()
}

function handleFormClose() {
  formVisible.value = false
  loadStations()
}

const columns = computed<DataTableColumns<InspectionStationVo>>(() => [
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
      h('button', { class: 'inspection-station-sort-button', type: 'button', onClick: toggleSort }, [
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
    minWidth: 360,
    render: (row) =>
      h('div', { class: 'inspection-station-counts' }, [
        imageCountTag(row.factoryLooksImageList?.length || 0, 'info'),
        imageCountTag(row.workRecordImageList?.length || 0, 'success'),
        imageCountTag(row.waterOutletImageList?.length || 0, 'warning'),
        imageCountTag(row.equipmentInspectionImageList?.length || 0, 'error'),
      ]),
  },
  { title: '备注', key: 'remark', minWidth: 280, ellipsis: { tooltip: true } },
  {
    title: '操作',
    key: 'actions',
    width: 170,
    fixed: 'right',
    render: (row) =>
      h('div', { class: 'inspection-station-actions' }, [
        h(NButton, { text: true, type: 'primary', onClick: () => openDetail(row.uid) }, () => '详情'),
        h(NButton, { text: true, onClick: () => openEdit(row.uid) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeStation(row.uid) },
          {
            trigger: () => h(NButton, { text: true, type: 'error' }, () => '删除'),
            default: () => '确定删除这条巡检记录吗？',
          },
        ),
      ]),
  },
])

loadStations()
</script>

<template>
  <div
    class="inspection-station-page"
    :class="{ 'inspection-station-page--dark': isDark }"
  >
    <main class="inspection-station-content">
      <header class="inspection-station-header">
        <div class="inspection-station-title">
          <Icon
            icon="ph:map-pin-line"
            class="inspection-station-title-icon"
          />
          <div>
            <div class="text-base font-medium">场站巡检</div>
            <div class="text-xs text-neutral-400">场站巡检记录、照片归档与现场情况追踪</div>
          </div>
        </div>
      </header>

      <NCard
        :bordered="false"
        class="inspection-station-card"
      >
        <div class="inspection-station-toolbar">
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
          <div class="inspection-station-toolbar-actions">
            <NButton
              type="primary"
              secondary
              @click="searchStations"
            >
              搜索
            </NButton>
            <NButton
              secondary
              @click="resetStations"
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
          class="inspection-station-table"
          :columns="columns"
          :data="pageData.list"
          :loading="loading"
          :pagination="false"
          :row-key="(row) => row.uid || ''"
          :scroll-x="1500"
          size="small"
        />

        <footer class="inspection-station-footer">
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
        title="场站巡检信息"
        closable
      >
        <InspectionStationForm
          :uid="currentUid || undefined"
          @close="handleFormClose"
        />
      </NDrawerContent>
    </NDrawer>

    <NModal
      v-model:show="detailVisible"
      preset="card"
      class="inspection-station-detail-modal"
      title="场站巡检详情"
      :bordered="false"
    >
      <InspectionStationDetail :uid="currentUid" />
    </NModal>
  </div>
</template>

<style scoped>
.inspection-station-page {
  height: 100%;
  min-height: 0;
  padding: 12px;
  overflow: hidden;
  background: rgb(250, 250, 250);
  box-sizing: border-box;
}

.inspection-station-page--dark {
  background: rgb(23, 23, 23);
}

.inspection-station-content {
  display: flex;
  min-height: 0;
  height: 100%;
  overflow: hidden;
  flex-direction: column;
  border-radius: 8px;
  background: rgb(255, 255, 255);
  box-shadow: 0 8px 28px rgba(15, 23, 42, 0.06);
}

.inspection-station-header {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 14px 16px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.16);
}

.inspection-station-title {
  display: flex;
  align-items: center;
  gap: 12px;
}

.inspection-station-title-icon {
  box-sizing: border-box;
  width: 38px;
  height: 38px;
  padding: 8px;
  border-radius: 8px;
  background: rgba(16, 185, 129, 0.12);
  color: rgb(5, 150, 105);
}

.inspection-station-card {
  height: 100%;
  overflow: hidden;
}

.inspection-station-card :deep(.n-card__content),
.inspection-station-card :deep(.n-card-content) {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  min-height: 0;
  padding: 12px;
}

.inspection-station-toolbar {
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.1fr) max-content;
  gap: 12px;
  align-items: center;
}

.inspection-station-toolbar-actions {
  display: flex;
  gap: 8px;
  white-space: nowrap;
}

.inspection-station-table {
  min-height: 0;
  flex: 1 1 auto;
}

.inspection-station-footer {
  display: flex;
  justify-content: flex-end;
}

.inspection-station-actions,
.inspection-station-counts {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

:deep(.inspection-station-sort-button) {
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

.inspection-station-detail-modal {
  width: min(1180px, calc(100vw - 32px));
}

.inspection-station-page--dark .inspection-station-content {
  background: rgb(38, 38, 38);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.24);
}

@media (max-width: 1100px) {
  .inspection-station-toolbar {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .inspection-station-toolbar-actions {
    grid-column: 1 / -1;
    flex-wrap: wrap;
    white-space: normal;
  }
}

@media (max-width: 720px) {
  .inspection-station-toolbar {
    grid-template-columns: 1fr;
  }
}
</style>
