<script setup lang="ts">
import type { DataTableColumns } from 'naive-ui'
import { Icon } from '@iconify/vue'
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NFormItem,
  NInput,
  NModal,
  NPagination,
  NPopover,
  NSelect,
  NTag,
  useDialog,
  useMessage,
} from 'naive-ui'
import { computed, h, reactive, ref } from 'vue'

import {
  confirmWarnRecord,
  deleteWarnRecords,
  fetchWarnRecords,
  SeverityTypeDictionary,
  WarnConfirmRuleDictionary,
} from '@/api'
import type { WarnRecordForm, WarnRecordQuery, WarnRecordVo, WarnQueryData } from '@/api'
import type { PageVo } from '@/api/systemUser'
import { toRefsPreferencesStore } from '@/stores'

const props = defineProps<{
  confirm: boolean
}>()

const { isDark } = toRefsPreferencesStore()
const dialog = useDialog()
const message = useMessage()

const query = reactive<WarnRecordQuery>({
  confirm: String(props.confirm),
  confirmStrategyType: undefined,
  currentPage: 1,
  desc: true,
  endTime: undefined,
  gatewayUidList: [],
  name: '',
  pageSize: 50,
  projectUidList: [],
  recover: undefined,
  severityType: undefined,
  startTime: undefined,
})

const loading = ref(false)
const dateRange = ref<[number, number] | null>(null)
const selectedRowKeys = ref<Array<string | number>>([])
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
const pageDescription = computed(() => (props.confirm ? '已确认或已恢复报警记录检索' : '实时报警事件监控与确认'))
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
  loading.value = true
  try {
    query.confirm = String(props.confirm)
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
  query.confirm = String(props.confirm)
  query.confirmStrategyType = undefined
  query.currentPage = 1
  query.desc = true
  query.endTime = undefined
  query.gatewayUidList = []
  query.name = ''
  query.pageSize = 50
  query.projectUidList = []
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

loadRecords()
</script>

<template>
  <div
    class="warn-record-page"
    :class="{ 'warn-record-page--dark': isDark }"
  >
    <main class="warn-record-content">
      <header class="warn-record-header">
        <div class="warn-record-title">
          <Icon
            icon="ph:warning-circle"
            class="warn-record-title-icon"
          />
          <div>
            <div class="text-base font-medium">{{ pageTitle }}</div>
            <div class="text-xs text-neutral-400">{{ pageDescription }}</div>
          </div>
        </div>
      </header>

      <NCard
        :bordered="false"
        class="warn-record-card"
      >
        <div class="warn-record-toolbar">
          <NInput
            v-model:value="query.name"
            clearable
            placeholder="请输入报警详情"
            @keyup.enter="searchRecords"
          />
          <NSelect
            v-model:value="query.projectUidList"
            multiple
            filterable
            clearable
            max-tag-count="responsive"
            placeholder="请选择项目"
            :options="pageData.extraData.projectOptions || []"
          />
          <NSelect
            v-model:value="query.gatewayUidList"
            multiple
            filterable
            clearable
            max-tag-count="responsive"
            placeholder="请选择网关"
            :options="pageData.extraData.gatewayOptions || []"
          />
          <NDatePicker
            :value="dateRange"
            clearable
            type="datetimerange"
            start-placeholder="开始时间"
            end-placeholder="结束时间"
            @update:value="updateDateRange"
          />
          <div class="warn-record-toolbar-actions">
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
              <div class="warn-record-more-filter">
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
                <div class="warn-record-more-actions">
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
          class="warn-record-table"
          :columns="columns"
          :data="pageData.list"
          :loading="loading"
          :pagination="false"
          :row-key="(row) => row.uid || ''"
          :scroll-x="1800"
          size="small"
        />

        <footer class="warn-record-footer">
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
.warn-record-page {
  height: 100%;
  min-height: 0;
  padding: 12px;
  overflow: hidden;
  background: rgb(250, 250, 250);
  box-sizing: border-box;
}

.warn-record-page--dark {
  background: rgb(23, 23, 23);
}

.warn-record-content {
  display: flex;
  min-height: 0;
  height: 100%;
  overflow: hidden;
  flex-direction: column;
  border-radius: 8px;
  background: rgb(255, 255, 255);
  box-shadow: 0 8px 28px rgba(15, 23, 42, 0.06);
}

.warn-record-header {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 16px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.16);
}

.warn-record-title {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 12px;
}

.warn-record-title-icon {
  box-sizing: border-box;
  width: 38px;
  height: 38px;
  padding: 8px;
  border-radius: 8px;
  background: rgba(239, 68, 68, 0.1);
  color: rgb(220, 38, 38);
}

.warn-record-card {
  height: 100%;
  overflow: hidden;
}

.warn-record-card :deep(.n-card__content),
.warn-record-card :deep(.n-card-content) {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  min-height: 0;
  padding: 12px;
}

.warn-record-toolbar {
  flex: 0 0 auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.1fr) max-content;
  gap: 12px;
  align-items: center;
}

.warn-record-toolbar-actions {
  display: flex;
  flex-wrap: nowrap;
  justify-content: flex-end;
  gap: 8px;
  white-space: nowrap;
}

.warn-record-more-filter {
  width: 360px;
  padding: 4px;
}

.warn-record-more-filter :deep(.n-form-item:last-of-type) {
  margin-bottom: 0;
}

.warn-record-more-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.warn-record-table {
  min-height: 0;
  flex: 1 1 auto;
}

.warn-record-footer {
  flex: 0 0 auto;
  display: flex;
  justify-content: flex-end;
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

.warn-record-page--dark .warn-record-content {
  background: rgb(38, 38, 38);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.24);
}

@media (max-width: 1200px) {
  .warn-record-toolbar {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .warn-record-toolbar-actions {
    grid-column: 1 / -1;
    justify-content: flex-start;
    flex-wrap: wrap;
    white-space: normal;
  }
}

@media (max-width: 720px) {
  .warn-record-toolbar {
    grid-template-columns: 1fr;
  }
}
</style>
