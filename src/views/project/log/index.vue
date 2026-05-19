<script setup lang="ts">
import type { DataTableColumns } from 'naive-ui'
import { Icon } from '@iconify/vue'
import {
  NButton,
  NButtonGroup,
  NCard,
  NDataTable,
  NDatePicker,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NModal,
  NPagination,
  useMessage,
} from 'naive-ui'
import { computed, h, reactive, ref, watch } from 'vue'

import ProjectSideTreePanel from '@/components/business/ProjectSideTreePanel.vue'
import { deleteProjectLogs, fetchProjectLogs } from '@/api'
import type { ProjectLogQuery, ProjectLogVo } from '@/api'
import { toRefsPreferencesStore, toRefsProjectStore, useProjectStore } from '@/stores'

const message = useMessage()
const { isDark } = toRefsPreferencesStore()
const projectStore = useProjectStore()
const { selectedProjectUid, selectedProjectName, selectedProjectIsGroup } = toRefsProjectStore()

const selectedIsGroup = computed({
  get: () => selectedProjectIsGroup.value,
  set: (value: boolean) => {
    projectStore.selectProject(selectedProjectUid.value, selectedProjectName.value, value)
  },
})
const hasProject = computed(() => Boolean(selectedProjectUid.value) && !selectedIsGroup.value)

const loading = ref(false)
const deleteVisible = ref(false)
const selectedRowKeys = ref<string[]>([])
const searchDate = ref<[number, number] | null>(null)

const query = reactive<ProjectLogQuery>({
  currentPage: 1,
  pageSize: 50,
  desc: true,
  key: '',
})

const logPage = reactive({
  count: 0,
  currentPage: 1,
  pageSize: 50,
  list: [] as ProjectLogVo[],
})

const logColumns = computed<DataTableColumns<ProjectLogVo>>(() => [
  { type: 'selection', width: 48, fixed: 'left' },
  {
    title: () =>
      h('button', { class: 'log-sort-button', onClick: updateDesc }, [
        h('span', '操作时间'),
        h(Icon, { icon: query.desc ? 'ph:caret-down-fill' : 'ph:caret-up-fill' }),
      ]),
    key: 'createTime',
    minWidth: 180,
    ellipsis: { tooltip: true },
  },
  { title: '用户账号', key: 'username', minWidth: 120, ellipsis: { tooltip: true } },
  { title: '用户姓名', key: 'userRealName', minWidth: 120, ellipsis: { tooltip: true } },
  { title: '描述信息', key: 'description', minWidth: 420, ellipsis: { tooltip: true } },
  { title: 'IP', key: 'ip', minWidth: 140, ellipsis: { tooltip: true } },
  { title: '请求结果', key: 'result', minWidth: 120, fixed: 'right', ellipsis: { tooltip: true } },
])

async function loadLogs() {
  if (!hasProject.value) {
    logPage.count = 0
    logPage.list = []
    return
  }
  loading.value = true
  selectedRowKeys.value = []
  try {
    const data = await fetchProjectLogs({
      ...query,
      projectUid: selectedProjectUid.value,
    })
    logPage.count = data.count || 0
    logPage.currentPage = data.currentPage || query.currentPage
    logPage.pageSize = data.pageSize || query.pageSize
    logPage.list = data.list || []
  } finally {
    loading.value = false
  }
}

function queryAction() {
  query.createStartTime = searchDate.value?.[0] || null
  query.createEndTime = searchDate.value?.[1] || null
  query.currentPage = 1
  loadLogs()
}

function resetAction() {
  searchDate.value = null
  query.key = ''
  query.createStartTime = null
  query.createEndTime = null
  query.desc = true
  query.currentPage = 1
  query.pageSize = 50
  loadLogs()
}

function updateDesc() {
  query.desc = !query.desc
  loadLogs()
}

function handlePageChange(page: number) {
  query.currentPage = page
  loadLogs()
}

function handlePageSizeChange(pageSize: number) {
  query.pageSize = pageSize
  query.currentPage = 1
  loadLogs()
}

async function confirmDelete() {
  if (!selectedRowKeys.value.length) {
    message.error('请选择删除记录')
    return
  }
  await deleteProjectLogs(selectedRowKeys.value)
  deleteVisible.value = false
  await loadLogs()
}

watch(
  () => [selectedProjectUid.value, selectedIsGroup.value],
  () => {
    resetAction()
  },
  { immediate: true },
)

</script>

<template>
  <div
    class="project-log-page"
    :class="{ 'project-log-page--dark': isDark }"
  >
    <ProjectSideTreePanel :dark="isDark" />

    <main class="log-content">
      <header class="log-header">
        <div class="log-title">
          <Icon
            icon="ph:file-text"
            class="log-title-icon"
          />
          <div>
            <div class="text-base font-medium">项目日志</div>
            <div class="text-xs text-neutral-400">{{ selectedProjectName || '请选择项目' }}</div>
          </div>
        </div>
      </header>

      <NEmpty
        v-if="!selectedProjectUid"
        class="mt-16"
        description="请选择项目"
      />
      <NEmpty
        v-else-if="selectedIsGroup"
        class="mt-16"
        description="请选择具体项目查看日志"
      />

      <NCard
        v-else
        :bordered="false"
        class="log-card"
      >
        <NForm
          :model="query"
          label-placement="left"
          class="log-query-form"
        >
          <NGrid
            :cols="3"
            :x-gap="12"
            :y-gap="12"
          >
            <NGi>
              <NFormItem label="操作日期">
                <NDatePicker
                  v-model:value="searchDate"
                  type="datetimerange"
                  clearable
                  class="w-full"
                  start-placeholder="开始时间"
                  end-placeholder="结束时间"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="描述信息">
                <NInput
                  v-model:value="query.key"
                  clearable
                  @keyup.enter="queryAction"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem>
                <NButtonGroup>
                  <NButton
                    type="primary"
                    secondary
                    @click="queryAction"
                  >
                    搜索
                  </NButton>
                  <NButton
                    secondary
                    @click="resetAction"
                  >
                    重置
                  </NButton>
                </NButtonGroup>
              </NFormItem>
            </NGi>
          </NGrid>
        </NForm>

        <div class="log-actions">
          <NButton
            type="error"
            secondary
            @click="deleteVisible = true"
          >
            批量删除
          </NButton>
        </div>

        <div class="log-table-wrap">
          <NDataTable
            v-model:checked-row-keys="selectedRowKeys"
            remote
            flex-height
            class="log-table"
            :columns="logColumns"
            :data="logPage.list"
            :loading="loading"
            :row-key="(row) => row.uid || ''"
            :pagination="false"
            :scroll-x="1180"
            size="small"
          />
        </div>

        <footer class="log-footer">
          <NPagination
            v-model:page="query.currentPage"
            v-model:page-size="query.pageSize"
            show-size-picker
            :item-count="logPage.count"
            :page-sizes="[20, 50, 100]"
            @update:page="handlePageChange"
            @update:page-size="handlePageSizeChange"
          />
        </footer>
      </NCard>
    </main>

    <NModal
      v-model:show="deleteVisible"
      preset="dialog"
      type="error"
      title="警告"
      content="确定删除选中的日志吗？"
      positive-text="确定"
      negative-text="取消"
      @positive-click="confirmDelete"
    />
  </div>
</template>

<style scoped>
.project-log-page {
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

.project-log-page--dark {
  background: rgb(23, 23, 23);
}

.log-content {
  min-height: 0;
  border-radius: 8px;
  background: rgb(255, 255, 255);
  box-shadow: 0 8px 28px rgba(15, 23, 42, 0.06);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.tree-prefix-icon {
  display: inline-block;
  width: 16px;
  height: 16px;
  color: rgb(2, 132, 199);
}

.log-header {
  flex: 0 0 auto;
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: center;
  padding: 16px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.16);
}

.log-title {
  display: flex;
  gap: 12px;
  align-items: center;
}

.log-title-icon {
  box-sizing: border-box;
  width: 38px;
  height: 38px;
  padding: 8px;
  border-radius: 8px;
  background: rgba(59, 130, 246, 0.12);
  color: rgb(37, 99, 235);
}

.log-card {
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
}

.log-card :deep(.n-card__content),
.log-card :deep(.n-card-content) {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  min-height: 0;
  padding: 12px;
}

.log-query-form {
  flex: 0 0 auto;
}

.log-actions {
  display: flex;
  justify-content: flex-end;
}

.log-table-wrap {
  min-height: 0;
  flex: 1 1 auto;
}

.log-table {
  height: 100%;
}

.log-footer {
  display: flex;
  justify-content: flex-end;
}

.log-sort-button {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 0;
  background: transparent;
  padding: 0;
  cursor: pointer;
  font: inherit;
  color: inherit;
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

.project-log-page--dark .log-content {
  background: rgb(38, 38, 38);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.26);
}

.project-log-page--dark .log-header {
  border-bottom-color: rgba(82, 82, 91, 0.8);
}

@media (max-width: 1100px) {
  .project-log-page {
    grid-template-columns: 1fr;
  }
}
</style>
