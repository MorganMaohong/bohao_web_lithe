<script setup lang="ts">
import type { DataTableColumns } from 'naive-ui'
import { Icon } from '@iconify/vue'
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NEmpty,
  NFormItem,
  NInput,
  NModal,
  NPagination,
  NPopover,
  NSelect,
  NSpin,
  NTag,
  useDialog,
  useMessage,
} from 'naive-ui'
import { computed, h, reactive, ref, watch } from 'vue'

import ProjectSideTreePanel from '@/components/business/ProjectSideTreePanel.vue'
import {
  confirmWarnRecord,
  deleteWarnRecords,
  fetchWarnRecords,
  SeverityTypeDictionary,
  WarnConfirmRuleDictionary,
} from '@/api'
import type { WarnRecordForm, WarnRecordQuery, WarnRecordVo, WarnQueryData } from '@/api'
import type { PageVo } from '@/api/systemUser'
import { toRefsPreferencesStore, toRefsProjectStore, useProjectStore } from '@/stores'

const props = defineProps<{
  confirm: boolean
}>()

const { isDark } = toRefsPreferencesStore()
const projectStore = useProjectStore()
const { selectedProjectUid, selectedProjectName, selectedProjectIsGroup } = toRefsProjectStore()
const dialog = useDialog()
const message = useMessage()

const query = reactive<WarnRecordQuery>({
  currentPage: 1,
  desc: true,
  name: '',
  pageSize: 50,
})

const loading = ref(false)
const selectedIsGroup = computed({
  get: () => selectedProjectIsGroup.value,
  set: (value: boolean) => {
    projectStore.selectProject(selectedProjectUid.value, selectedProjectName.value, value)
  },
})
const selectedRowKeys = ref<Array<string | number>>([])
const dateRange = ref<[number, number] | null>(null)
const confirmModalVisible = ref(false)
const recordForm = reactive<WarnRecordForm>({})

const pageData = reactive<PageVo<WarnRecordVo, WarnQueryData>>({
  count: 0,
  currentPage: 1,
  extraData: {},
  list: [],
  pageSize: 50,
})

const pageTitle = computed(() => (props.confirm ? '历史报警' : '活跃报警'))
const advancedFilterCount = computed(() => {
  let count = 0
  if (query.recover) count += 1
  if (query.severityType) count += 1
  if (query.confirmStrategyType) count += 1
  return count
})

function severityType(row: WarnRecordVo) {
  if (row.severityType === SeverityTypeDictionary.IMPORTANT) return 'warning'
  if (row.severityType === SeverityTypeDictionary.EXPRESS) return 'error'
  return 'info'
}

function recoverType(row: WarnRecordVo) {
  return row.recover ? 'success' : 'error'
}

function updateDateRange(value: [number, number] | null) {
  dateRange.value = value
  query.startTime = value?.[0]
  query.endTime = value?.[1]
}

async function loadRecords() {
  if (!selectedProjectUid.value) {
    pageData.list = []
    pageData.count = 0
    return
  }
  loading.value = true
  try {
    query.confirm = String(props.confirm)
    query.projectUid = selectedProjectUid.value
    const data = await fetchWarnRecords(query)
    Object.assign(pageData, data)
    selectedRowKeys.value = []
  } catch {
    pageData.list = []
    pageData.count = 0
  } finally {
    loading.value = false
  }
}

function searchRecords() {
  query.currentPage = 1
  loadRecords()
}

function resetRecords() {
  query.currentPage = 1
  query.pageSize = 50
  query.confirmStrategyType = undefined
  query.desc = true
  query.endTime = undefined
  query.name = ''
  query.recover = undefined
  query.severityType = undefined
  query.startTime = undefined
  dateRange.value = null
  loadRecords()
}

function clearAdvancedFilters() {
  query.confirmStrategyType = undefined
  query.recover = undefined
  query.severityType = undefined
  searchRecords()
}

function toggleSort() {
  query.desc = !query.desc
  query.currentPage = 1
  loadRecords()
}

function handlePageChange(page: number) {
  query.currentPage = page
  loadRecords()
}

function handlePageSizeChange(pageSize: number) {
  query.pageSize = pageSize
  query.currentPage = 1
  loadRecords()
}

function openConfirm(uid?: string | null) {
  if (!uid) return
  recordForm.uid = uid
  recordForm.confirmMessage = ''
  confirmModalVisible.value = true
}

async function submitConfirm() {
  await confirmWarnRecord(recordForm)
  confirmModalVisible.value = false
  loadRecords()
}

function deleteSelected() {
  if (!selectedRowKeys.value.length) {
    message.error('请选择要删除的记录')
    return
  }
  dialog.warning({
    title: '批量删除',
    content: '确定批量删除选中的报警记录吗？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      await deleteWarnRecords(selectedRowKeys.value.map(String))
      loadRecords()
    },
  })
}

const columns = computed<DataTableColumns<WarnRecordVo>>(() => [
  { type: 'selection', width: 48, fixed: 'left' },
  {
    title: '报警名称',
    key: 'name',
    minWidth: 200,
    ellipsis: { tooltip: true },
    render: (row) => h(NTag, { bordered: false, type: severityType(row) }, () => row.name || '-'),
  },
  {
    title: () =>
      h('button', { class: 'warn-sort-button', type: 'button', onClick: toggleSort }, [
        h('span', null, '报警时间'),
        h(Icon, { icon: query.desc ? 'ph:caret-down' : 'ph:caret-up' }),
      ]),
    key: 'createTime',
    minWidth: 180,
    ellipsis: { tooltip: true },
  },
  { title: '项目名称', key: 'projectName', minWidth: 180, ellipsis: { tooltip: true } },
  { title: '网关名称', key: 'gatewayName', minWidth: 160, ellipsis: { tooltip: true } },
  {
    title: '恢复类型',
    key: 'recoverName',
    minWidth: 130,
    render: (row) => h(NTag, { bordered: false, type: recoverType(row) }, () => row.recoverName || '-'),
  },
  {
    title: '严重级别',
    key: 'severityName',
    minWidth: 130,
    render: (row) => h(NTag, { bordered: false, type: severityType(row) }, () => row.severityName || '-'),
  },
  { title: '确认规则', key: 'confirmStrategyName', minWidth: 140, ellipsis: { tooltip: true } },
  { title: '记录规则', key: 'recordStrategyName', minWidth: 140, ellipsis: { tooltip: true } },
  { title: '记录值', key: 'recordValue', minWidth: 120, ellipsis: { tooltip: true } },
  { title: '恢复时间', key: 'recoverTime', minWidth: 180, ellipsis: { tooltip: true } },
  { title: '确认时间', key: 'confirmTime', minWidth: 180, ellipsis: { tooltip: true } },
  ...(props.confirm
    ? []
    : [
        {
          title: '操作',
          key: 'actions',
          width: 110,
          fixed: 'right' as const,
          render: (row: WarnRecordVo) =>
            row.confirmStrategyType === WarnConfirmRuleDictionary.BEFORE_AUTO_CONFIRM
              ? null
              : h(NButton, { text: true, type: 'primary', onClick: () => openConfirm(row.uid) }, () => '确认'),
        },
      ]),
])

watch(
  () => selectedProjectUid.value,
  () => {
    query.currentPage = 1
    loadRecords()
  },
)

</script>

<template>
  <div
    class="project-warn-page"
    :class="{ 'project-warn-page--dark': isDark }"
  >
    <ProjectSideTreePanel :dark="isDark" />

    <main class="project-warn-content">
      <header class="project-warn-header">
        <div class="project-warn-title">
          <Icon
            icon="ph:warning-circle"
            class="project-warn-title-icon"
          />
          <div>
            <div class="text-base font-medium">{{ pageTitle }}</div>
            <div class="text-xs text-neutral-400">{{ selectedProjectName || '请选择项目' }}</div>
          </div>
        </div>
      </header>

      <NEmpty
        v-if="!selectedProjectUid"
        class="mt-16"
        description="请选择项目或项目分组"
      />

      <NSpin
        v-else
        :show="loading"
        class="project-warn-spin"
        content-class="project-warn-spin-content"
      >
        <NCard
          :bordered="false"
          class="project-warn-card"
        >
          <div class="project-warn-toolbar">
            <NInput
              v-model:value="query.name"
              clearable
              placeholder="请输入报警详情"
              @keyup.enter="searchRecords"
            />
            <NDatePicker
              :value="dateRange"
              clearable
              type="datetimerange"
              start-placeholder="开始时间"
              end-placeholder="结束时间"
              @update:value="updateDateRange"
            />
            <div class="project-warn-toolbar-actions">
              <NButton
                type="primary"
                secondary
                @click="searchRecords"
              >
                搜索
              </NButton>
              <NPopover
                trigger="click"
                placement="bottom-end"
              >
                <template #trigger>
                  <NButton secondary>
                    更多
                    <NTag
                      v-if="advancedFilterCount"
                      size="small"
                      type="primary"
                      :bordered="false"
                      class="ml-1"
                    >
                      {{ advancedFilterCount }}
                    </NTag>
                  </NButton>
                </template>
                <div class="project-warn-more-filter">
                  <NFormItem label="恢复类型">
                    <NSelect
                      v-model:value="query.recover"
                      clearable
                      placeholder="全部恢复类型"
                      :options="pageData.extraData.recoverOptions || []"
                    />
                  </NFormItem>
                  <NFormItem label="严重级别">
                    <NSelect
                      v-model:value="query.severityType"
                      clearable
                      placeholder="全部严重级别"
                      :options="pageData.extraData.severityTypeOptions || []"
                    />
                  </NFormItem>
                  <NFormItem label="确认规则">
                    <NSelect
                      v-model:value="query.confirmStrategyType"
                      clearable
                      placeholder="全部确认规则"
                      :options="pageData.extraData.cstOptions || []"
                    />
                  </NFormItem>
                  <div class="project-warn-more-actions">
                    <NButton
                      size="small"
                      secondary
                      @click="clearAdvancedFilters"
                    >
                      清空
                    </NButton>
                    <NButton
                      size="small"
                      type="primary"
                      @click="searchRecords"
                    >
                      应用
                    </NButton>
                  </div>
                </div>
              </NPopover>
              <NButton
                secondary
                @click="resetRecords"
              >
                重置
              </NButton>
              <NButton
                type="error"
                secondary
                @click="deleteSelected"
              >
                批量删除
              </NButton>
            </div>
          </div>

          <NDataTable
            v-model:checked-row-keys="selectedRowKeys"
            flex-height
            class="project-warn-table"
            :columns="columns"
            :data="pageData.list"
            :loading="loading"
            :pagination="false"
            :row-key="(row) => row.uid || ''"
            :scroll-x="1700"
            size="small"
          />

          <footer class="project-warn-footer">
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

    <NModal
      v-model:show="confirmModalVisible"
      preset="card"
      title="确认方案"
      class="warn-confirm-modal"
      :bordered="false"
      :mask-closable="false"
    >
      <NInput
        v-model:value="recordForm.confirmMessage"
        type="textarea"
        placeholder="请输入确认信息"
      />
      <template #footer>
        <div class="modal-footer">
          <NButton
            type="primary"
            @click="submitConfirm"
          >
            确定
          </NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.project-warn-page {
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

.project-warn-page--dark {
  background: rgb(23, 23, 23);
}

.project-warn-content {
  display: flex;
  min-height: 0;
  overflow: hidden;
  flex-direction: column;
  border-radius: 8px;
  background: rgb(255, 255, 255);
  box-shadow: 0 8px 28px rgba(15, 23, 42, 0.06);
}

.project-warn-header {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 16px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.16);
}

.project-warn-title {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 12px;
}

.project-warn-title-icon {
  box-sizing: border-box;
  width: 38px;
  height: 38px;
  padding: 8px;
  border-radius: 8px;
  background: rgba(239, 68, 68, 0.1);
  color: rgb(220, 38, 38);
}

.project-warn-spin,
.project-warn-spin :deep(.n-spin-container),
.project-warn-spin :deep(.n-spin-content),
.project-warn-spin :deep(.project-warn-spin-content) {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
}

.project-warn-card {
  height: 100%;
  overflow: hidden;
}

.project-warn-card :deep(.n-card__content),
.project-warn-card :deep(.n-card-content) {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  min-height: 0;
  padding: 12px;
}

.project-warn-toolbar {
  flex: 0 0 auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr) max-content;
  gap: 12px;
  align-items: center;
}

.project-warn-toolbar-actions {
  display: flex;
  flex-wrap: nowrap;
  justify-content: flex-end;
  gap: 8px;
  white-space: nowrap;
}

.project-warn-more-filter {
  width: 360px;
  padding: 4px;
}

.project-warn-more-filter :deep(.n-form-item:last-of-type) {
  margin-bottom: 0;
}

.project-warn-more-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.project-warn-table {
  min-height: 0;
  flex: 1 1 auto;
}

.project-warn-footer {
  flex: 0 0 auto;
  display: flex;
  justify-content: flex-end;
}

.tree-prefix-icon {
  display: inline-block;
  width: 16px;
  height: 16px;
}

:deep(.project-status-dot) {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 999px;
  vertical-align: middle;
}

:deep(.project-status-dot.online) {
  background: #10b981;
  box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.16);
}

:deep(.project-status-dot.offline) {
  background: #a3a3a3;
  box-shadow: 0 0 0 3px rgba(115, 115, 115, 0.14);
}

:deep(.warn-sort-button) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  border: 0;
  padding: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
  font: inherit;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
}

.warn-confirm-modal {
  width: min(600px, calc(100vw - 32px));
}

.project-warn-page--dark .project-warn-content {
  background: rgb(38, 38, 38);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.24);
}

@media (max-width: 720px) {
  .project-warn-toolbar {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 760px) {
  .project-warn-page {
    grid-template-columns: 1fr;
    overflow: auto;
  }
}
</style>
