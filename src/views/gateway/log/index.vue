<script setup lang="ts">
import type { DataTableColumns, TreeOption } from 'naive-ui'
import { Icon } from '@iconify/vue'
import {
  NButton,
  NButtonGroup,
  NCard,
  NDataTable,
  NDatePicker,
  NEmpty,
  NFlex,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NModal,
  NPagination,
  useMessage,
} from 'naive-ui'
import { computed, h, onMounted, reactive, ref, watch } from 'vue'

import GatewayManageModal from '@/components/business/GatewayManageModal.vue'
import GatewayTreeActions from '@/components/business/GatewayTreeActions.vue'
import SideTreePanel from '@/components/business/SideTreePanel.vue'
import { deleteGatewayLogs, fetchGatewayLogs, fetchGateways } from '@/api'
import type { GatewayLogQuery, GatewayLogVo, GatewayTreeOptionVo } from '@/api'
import { toRefsPreferencesStore } from '@/stores'
import { toRefsGatewayStore, useGatewayStore } from '@/stores/gateway'

const message = useMessage()
const { isDark } = toRefsPreferencesStore()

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
const hasGateway = computed(() => !!selectedGatewayUid.value)

const loading = ref(false)
const deleteVisible = ref(false)
const selectedRowKeys = ref<string[]>([])
const searchDate = ref<[number, number] | null>(null)

const query = reactive<GatewayLogQuery>({
  currentPage: 1,
  pageSize: 50,
  desc: true,
  key: '',
})

const logPage = reactive({
  count: 0,
  currentPage: 1,
  pageSize: 50,
  list: [] as GatewayLogVo[],
})

const logColumns = computed<DataTableColumns<GatewayLogVo>>(() => [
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
  { title: '请求结果', key: 'result', minWidth: 120, fixed: 'right', ellipsis: { tooltip: true } },
])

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

async function loadLogs() {
  if (!selectedGatewayUid.value) return
  loading.value = true
  selectedRowKeys.value = []
  try {
    const data = await fetchGatewayLogs({
      ...query,
      gatewayUid: selectedGatewayUid.value,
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
  await deleteGatewayLogs(selectedRowKeys.value)
  deleteVisible.value = false
  await loadLogs()
}

watch(selectedGatewayUid, () => {
  resetAction()
}, { immediate: true })

onMounted(() => {
  loadTree()
})
</script>

<template>
  <div
    class="gateway-log-page"
    :class="{ 'gateway-log-page--dark': isDark }"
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

    <main class="log-content">
      <header class="log-header">
        <div class="log-title">
          <Icon
            icon="ph:article"
            class="log-title-icon"
          />
          <div>
            <div class="text-base font-medium">网关日志</div>
            <div class="text-xs text-neutral-400">{{ currentGatewaySn || '请选择网关' }}</div>
          </div>
        </div>
      </header>

      <NEmpty
        v-if="!hasGateway"
        class="mt-16"
        description="暂无网关，请先选择网关"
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
            :scroll-x="1050"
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

    <GatewayManageModal
      v-model:show="manageModalVisible"
      :tree-data="treeData"
      @refresh="loadTree()"
    />
  </div>
</template>

<style scoped>
.gateway-log-page {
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

.gateway-log-page--dark {
  background: rgb(23, 23, 23);
}

.log-content {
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

.log-content {
  display: flex;
  flex-direction: column;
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
  background: rgba(14, 165, 233, 0.12);
  color: rgb(2, 132, 199);
}

.log-card {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}

.log-card :deep(.n-card__content),
.log-card :deep(.n-card-content) {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.log-query-form {
  flex: 0 0 auto;
}

.log-actions {
  flex: 0 0 auto;
  padding: 0 0 10px;
}

.log-table-wrap {
  min-height: 0;
  flex: 1 1 auto;
}

.log-table {
  height: 100%;
}

.log-footer {
  flex: 0 0 auto;
  display: flex;
  justify-content: flex-end;
  padding-top: 10px;
}

:deep(.log-sort-button) {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
  font: inherit;
}

.gateway-log-page--dark .log-content {
  background: rgb(38, 38, 38);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.24);
}

@media (max-width: 760px) {
  .gateway-log-page {
    grid-template-columns: 1fr;
    overflow: auto;
  }
}
</style>
