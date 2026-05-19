<script setup lang="ts">
import { useWindowSize } from '@vueuse/core'
import {
  NButton,
  NCard,
  NDataTable,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NSelect,
  NSpace,
  NTag,
  NTreeSelect,
  useMessage,
} from 'naive-ui'
import { computed, h, onMounted, reactive, ref } from 'vue'

import {
  fetchProjectCenterUserOverview,
  patchProjectCenterUserStatus,
  patchProjectCenterUserTodayWork,
  type ProjectCenterUserOverviewData,
  type ProjectCenterUserOverviewPatchForm,
  type ProjectCenterUserOverviewQuery,
  type ProjectCenterUserOverviewRow,
} from '@/api'
import type { DataTableColumns, TreeSelectOption } from 'naive-ui'

defineOptions({
  name: 'ProjectCenterPersonnelOverview',
})

const message = useMessage()
const { height: windowHeight } = useWindowSize()

const loading = ref(false)
const saving = ref(false)
const workModalVisible = ref(false)
const statusModalVisible = ref(false)

const query = reactive<ProjectCenterUserOverviewQuery>({
  deptUid: undefined,
  name: '',
})

const overviewData = reactive<ProjectCenterUserOverviewData>({
  data: [],
  deptTree: [],
  statusOptions: [],
})

const checkedRowKeys = ref<string[]>([])
const batchForm = reactive<ProjectCenterUserOverviewPatchForm>({
  status: '',
  todayWork: '',
  userUidList: [],
})

const statusOptions = computed(() => overviewData.statusOptions || [])
const deptTreeOptions = computed<TreeSelectOption[]>(() => (overviewData.deptTree || []) as TreeSelectOption[])
const selectedCount = computed(() => selectedUsers.value.length)
const tableMaxHeight = computed(() => Math.max(windowHeight.value - 300, 360))

const columns: DataTableColumns<ProjectCenterUserOverviewRow> = [
  {
    type: 'selection',
    multiple: true,
    width: 48,
  },
  {
    title: '姓名',
    key: 'name',
    tree: true,
    minWidth: 180,
    render: (row) => row.name || '-',
  },
  {
    title: '用户名',
    key: 'username',
    width: 160,
    render: (row) => row.username || '-',
  },
  {
    title: '性别',
    key: 'sexLabel',
    width: 90,
    render: (row) => row.sexLabel || '-',
  },
  {
    title: '部门',
    key: 'deptLabel',
    width: 180,
    render: (row) => row.deptLabel || '-',
  },
  {
    title: '职位',
    key: 'postLabel',
    width: 160,
    render: (row) => row.postLabel || '-',
  },
  {
    title: '状态',
    key: 'status',
    width: 180,
    render: (row) =>
      h(NSelect, {
        consistentMenuWidth: false,
        options: statusOptions.value,
        placeholder: '设置状态',
        value: row.status || null,
        onUpdateValue: (value) => updateSingleStatus(row, value),
      }),
  },
  {
    title: '工作安排',
    key: 'workContent',
    minWidth: 280,
    render: (row) =>
      h(NInput, {
        clearable: true,
        maxlength: 100,
        placeholder: '请输入工作安排',
        value: row.workContent || '',
        onUpdateValue: (value) => {
          row.workContent = value
        },
        onBlur: () => updateRowWorkByBlur(row),
      }),
  },
]

const selectedUsers = computed(() => {
  const rowMap = new Map(flattenRows(overviewData.data || []).map((item) => [String(item.uid || ''), item]))
  return checkedRowKeys.value
    .map((key) => rowMap.get(String(key)))
    .filter((item): item is ProjectCenterUserOverviewRow => Boolean(item?.uid))
})

function flattenRows(rows: ProjectCenterUserOverviewRow[] = [], result: ProjectCenterUserOverviewRow[] = []) {
  rows.forEach((row) => {
    result.push(row)
    if (row.children?.length) {
      flattenRows(row.children, result)
    }
  })
  return result
}

function syncWorkContentSnapshot(rows: ProjectCenterUserOverviewRow[] = []) {
  rows.forEach((row) => {
    row.__workContentSnapshot = row.workContent || ''
    if (row.children?.length) {
      syncWorkContentSnapshot(row.children)
    }
  })
}

function resetBatchForm() {
  batchForm.status = ''
  batchForm.todayWork = ''
  batchForm.userUidList = []
}

async function loadOverview() {
  loading.value = true
  try {
    const data = await fetchProjectCenterUserOverview(query)
    overviewData.data = data.data || []
    overviewData.deptTree = data.deptTree || []
    overviewData.statusOptions = data.statusOptions || []
    syncWorkContentSnapshot(overviewData.data)
    checkedRowKeys.value = []
  } finally {
    loading.value = false
  }
}

async function searchOverview() {
  await loadOverview()
}

async function resetOverview() {
  query.deptUid = undefined
  query.name = ''
  await loadOverview()
}

function requireSelection(actionLabel: string) {
  if (!selectedUsers.value.length) {
    message.warning(`请先选择用户，再${actionLabel}`)
    return false
  }
  return true
}

function openWorkModal() {
  if (!requireSelection('设置工作安排')) return
  resetBatchForm()
  workModalVisible.value = true
}

function openStatusModal() {
  if (!requireSelection('设置状态')) return
  resetBatchForm()
  statusModalVisible.value = true
}

async function submitBatchWork() {
  if (!batchForm.todayWork?.trim()) {
    message.warning('请输入工作安排')
    return
  }
  if (saving.value) return

  saving.value = true
  try {
    await patchProjectCenterUserTodayWork({
      status: '',
      todayWork: batchForm.todayWork.trim(),
      userUidList: selectedUsers.value.map((item) => String(item.uid)),
    })
    message.success('工作安排已更新')
    workModalVisible.value = false
    resetBatchForm()
    await loadOverview()
  } finally {
    saving.value = false
  }
}

async function submitBatchStatus() {
  if (!batchForm.status) {
    message.warning('请选择状态')
    return
  }
  if (saving.value) return

  saving.value = true
  try {
    await patchProjectCenterUserStatus({
      status: String(batchForm.status),
      todayWork: '',
      userUidList: selectedUsers.value.map((item) => String(item.uid)),
    })
    message.success('状态已更新')
    statusModalVisible.value = false
    resetBatchForm()
    await loadOverview()
  } finally {
    saving.value = false
  }
}

async function updateSingleStatus(row: ProjectCenterUserOverviewRow, value: string | null) {
  if (!row.uid || !value) return
  const previous = row.status
  row.status = value
  try {
    await patchProjectCenterUserStatus({
      status: value,
      todayWork: '',
      userUidList: [String(row.uid)],
    })
  } catch (error) {
    row.status = previous
    throw error
  }
}

async function updateRowWorkByBlur(row: ProjectCenterUserOverviewRow) {
  if (!row.uid) return
  const todayWork = row.workContent || ''
  if (todayWork === (row.__workContentSnapshot || '')) return

  await patchProjectCenterUserTodayWork({
    status: '',
    todayWork,
    userUidList: [String(row.uid)],
  })
  row.__workContentSnapshot = todayWork
}

onMounted(() => {
  loadOverview()
})
</script>

<template>
  <div class="personnel-overview-page">
    <NCard
      :bordered="false"
      class="personnel-overview-card"
    >
      <div class="personnel-overview-card-content">
        <div class="personnel-overview-header">
          <div>
            <h2 class="personnel-overview-title">人员概括</h2>
            <p class="personnel-overview-subtitle">按部门查看项目中心成员状态与今日工作安排。</p>
          </div>
          <NSpace>
            <NTag
              size="medium"
              type="info"
              :bordered="false"
            >
              已选 {{ selectedCount }} 人
            </NTag>
            <NButton
              type="primary"
              @click="openWorkModal"
            >
              批量工作安排
            </NButton>
            <NButton
              secondary
              type="info"
              @click="openStatusModal"
            >
              批量设置状态
            </NButton>
          </NSpace>
        </div>

        <div class="personnel-overview-toolbar">
          <NForm
            inline
            label-placement="left"
          >
            <NFormItem label="部门">
              <NTreeSelect
                v-model:value="query.deptUid"
                :options="deptTreeOptions"
                clearable
                default-expand-all
                key-field="value"
                label-field="label"
                placeholder="选择部门"
                value-field="value"
                class="personnel-overview-filter"
              />
            </NFormItem>
            <NFormItem label="姓名">
              <NInput
                v-model:value="query.name"
                clearable
                placeholder="搜索姓名"
                class="personnel-overview-filter"
                @keyup.enter="searchOverview"
              />
            </NFormItem>
            <NFormItem>
              <NSpace>
                <NButton
                  secondary
                  type="primary"
                  @click="searchOverview"
                >
                  搜索
                </NButton>
                <NButton @click="resetOverview">
                  重置
                </NButton>
              </NSpace>
            </NFormItem>
          </NForm>
        </div>

        <div class="personnel-overview-table-wrap">
          <NDataTable
            class="personnel-overview-table"
            :bordered="false"
            :cascade="false"
            :checked-row-keys="checkedRowKeys"
            :children-key="'children'"
            :columns="columns"
            :data="overviewData.data || []"
            :loading="loading"
            :max-height="tableMaxHeight"
            :pagination="false"
            :row-key="(row: ProjectCenterUserOverviewRow) => row.uid || row.username || row.name || Math.random()"
            :scroll-x="1280"
            :single-line="false"
            default-expand-all
            remote
            @update:checked-row-keys="(keys: Array<string | number>) => (checkedRowKeys = keys.map((key) => String(key)))"
          />
        </div>
      </div>
    </NCard>

    <NModal
      v-model:show="workModalVisible"
      preset="card"
      class="personnel-overview-modal"
      title="批量工作安排"
      :mask-closable="false"
    >
      <NForm label-placement="top">
        <NFormItem label="工作安排">
          <NInput
            v-model:value="batchForm.todayWork"
            type="textarea"
            :maxlength="100"
            show-count
            placeholder="请输入本次要同步的工作安排"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="personnel-overview-modal-footer">
          <NButton @click="workModalVisible = false">取消</NButton>
          <NButton
            type="primary"
            :loading="saving"
            @click="submitBatchWork"
          >
            确定
          </NButton>
        </div>
      </template>
    </NModal>

    <NModal
      v-model:show="statusModalVisible"
      preset="card"
      class="personnel-overview-modal"
      title="批量设置状态"
      :mask-closable="false"
    >
      <NForm label-placement="top">
        <NFormItem label="状态">
          <NSelect
            v-model:value="batchForm.status"
            :options="statusOptions"
            placeholder="请选择状态"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="personnel-overview-modal-footer">
          <NButton @click="statusModalVisible = false">取消</NButton>
          <NButton
            type="primary"
            :loading="saving"
            @click="submitBatchStatus"
          >
            确定
          </NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.personnel-overview-page {
  box-sizing: border-box;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  padding: 12px;
}

.personnel-overview-card {
  height: 100%;
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}

.personnel-overview-card-content {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
}

.personnel-overview-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.personnel-overview-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
}

.personnel-overview-subtitle {
  margin: 6px 0 0;
  color: rgb(var(--n-text-color-3));
  font-size: 13px;
}

.personnel-overview-toolbar {
  flex-shrink: 0;
}

.personnel-overview-filter {
  width: 240px;
}

.personnel-overview-table-wrap {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.personnel-overview-table {
  height: auto;
}

.personnel-overview-modal {
  width: min(720px, 92vw);
}

.personnel-overview-modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

@media (max-width: 960px) {
  .personnel-overview-header {
    flex-direction: column;
    align-items: stretch;
  }

  .personnel-overview-filter {
    width: min(320px, 100%);
  }
}
</style>
