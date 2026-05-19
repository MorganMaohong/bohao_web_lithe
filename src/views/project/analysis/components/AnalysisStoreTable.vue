<script setup lang="ts">
import type { DataTableColumns } from 'naive-ui'
import { NButton, NCard, NCheckbox, NDataTable, NEmpty, NInput, NPagination, NSpace, NTag, useMessage } from 'naive-ui'
import { computed, h, onMounted, reactive, watch } from 'vue'

import { fetchVariableStores, updateVariableStore, type VarStoreForm, type VarStoreVo } from '@/api'
import type { PageVo } from '@/api/systemUser'

const props = defineProps<{
  projectUid: string
  selectedIsGroup: boolean
  storeType: string
}>()

const message = useMessage()

const loading = reactive({ table: false, savingUid: '' })
const query = reactive({
  currentPage: 1,
  gatewayUid: '',
  name: '',
  pageSize: 10,
  projectUid: '',
  storeType: '',
})

const pageData = reactive<PageVo<VarStoreVo>>({
  count: 0,
  currentPage: 1,
  extraData: {},
  list: [],
  pageSize: 10,
})

const hasProject = computed(() => Boolean(props.projectUid) && !props.selectedIsGroup)

async function loadData() {
  if (!hasProject.value) {
    pageData.list = []
    pageData.count = 0
    return
  }

  loading.table = true

  try {
    query.projectUid = props.projectUid
    query.storeType = props.storeType
    const data = await fetchVariableStores(query)
    Object.assign(pageData, data)
  } catch {
    pageData.list = []
    pageData.count = 0
  } finally {
    loading.table = false
  }
}

async function updateRow(row: VarStoreVo) {
  if (!row.uid) return

  loading.savingUid = row.uid

  try {
    await updateVariableStore(row as VarStoreForm)
    message.success('已更新')
  } finally {
    loading.savingUid = ''
  }
}

function searchData() {
  query.currentPage = 1
  loadData()
}

function resetData() {
  query.currentPage = 1
  query.pageSize = 10
  query.name = ''
  loadData()
}

function handlePageChange(page: number) {
  query.currentPage = page
  loadData()
}

function handlePageSizeChange(pageSize: number) {
  query.pageSize = pageSize
  query.currentPage = 1
  loadData()
}

function renderSwitchCell(row: VarStoreVo, key: keyof Pick<VarStoreVo, 'start' | 'end' | 'min' | 'max' | 'avg' | 'diff'>, label: string) {
  return h(
    'div',
    { class: 'analysis-store-check' },
    h(NCheckbox, {
      checked: Boolean(row[key]),
      label,
      disabled: loading.savingUid === row.uid,
      'onUpdate:checked': async (value: boolean) => {
        row[key] = value
        await updateRow(row)
      },
    }),
  )
}

const columns: DataTableColumns<VarStoreVo> = [
  { title: '变量名称', key: 'varName', minWidth: 220, ellipsis: { tooltip: true } },
  { title: '网关名称', key: 'gatewayName', minWidth: 180, ellipsis: { tooltip: true } },
  {
    title: '开始值',
    key: 'start',
    width: 110,
    align: 'center',
    render: (row) => renderSwitchCell(row, 'start', '开始'),
  },
  {
    title: '结束值',
    key: 'end',
    width: 110,
    align: 'center',
    render: (row) => renderSwitchCell(row, 'end', '结束'),
  },
  {
    title: '最小值',
    key: 'min',
    width: 110,
    align: 'center',
    render: (row) => renderSwitchCell(row, 'min', '最小'),
  },
  {
    title: '最大值',
    key: 'max',
    width: 110,
    align: 'center',
    render: (row) => renderSwitchCell(row, 'max', '最大'),
  },
  {
    title: '平均值',
    key: 'avg',
    width: 110,
    align: 'center',
    render: (row) => renderSwitchCell(row, 'avg', '平均'),
  },
  {
    title: '差值',
    key: 'diff',
    width: 110,
    align: 'center',
    render: (row) => renderSwitchCell(row, 'diff', '差值'),
  },
]

watch(
  () => [props.projectUid, props.selectedIsGroup, props.storeType],
  () => {
    query.currentPage = 1
    query.pageSize = 10
    query.name = ''
    loadData()
  },
)

onMounted(() => {
  loadData()
})
</script>

<template>
  <div class="analysis-store">
    <NEmpty
      v-if="!props.projectUid"
      class="mt-16"
      description="请选择项目"
    />
    <NEmpty
      v-else-if="props.selectedIsGroup"
      class="mt-16"
      description="请选择具体项目查看存储数据"
    />
    <NCard
      v-else
      :bordered="false"
      class="analysis-store-card"
    >
      <div class="analysis-store-toolbar">
        <NInput
          v-model:value="query.name"
          clearable
          placeholder="请输入变量名称"
          @keyup.enter="searchData"
        />
        <NSpace>
          <NButton
            type="primary"
            secondary
            @click="searchData"
          >
            搜索
          </NButton>
          <NButton
            secondary
            @click="resetData"
          >
            重置
          </NButton>
        </NSpace>
      </div>

      <div class="analysis-store-tip">
        <NTag
          size="small"
          type="info"
          round
        >
          勾选后立即生效
        </NTag>
      </div>

      <NDataTable
        flex-height
        class="analysis-store-table"
        :columns="columns"
        :data="pageData.list"
        :loading="loading.table"
        :pagination="false"
        :row-key="(row) => row.uid || ''"
        :scroll-x="980"
        size="small"
      />

      <footer class="analysis-store-footer">
        <NPagination
          v-model:page="query.currentPage"
          v-model:page-size="query.pageSize"
          show-size-picker
          :page-sizes="[10, 20, 50, 100]"
          :item-count="pageData.count"
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </footer>
    </NCard>
  </div>
</template>

<style scoped>
.analysis-store {
  height: 100%;
  min-height: 0;
}

.analysis-store-card {
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  border-radius: 8px;
}

.analysis-store-toolbar {
  display: grid;
  grid-template-columns: minmax(0, 320px) auto;
  gap: 12px;
  align-items: center;
  margin-bottom: 12px;
}

.analysis-store-tip {
  margin-bottom: 12px;
}

.analysis-store-table {
  flex: 1 1 auto;
  min-height: 0;
}

.analysis-store-footer {
  display: flex;
  justify-content: flex-end;
  padding-top: 16px;
}

.analysis-store-check {
  display: flex;
  justify-content: center;
}

@media (max-width: 900px) {
  .analysis-store-toolbar {
    grid-template-columns: 1fr;
  }
}
</style>
