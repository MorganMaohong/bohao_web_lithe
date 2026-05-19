<script setup lang="ts">
import type { DataTableColumns } from 'naive-ui'
import { Icon } from '@iconify/vue'
import { NButton, NCard, NDataTable, NDrawer, NDrawerContent, NInput, NInputGroup, NModal, NPagination, NPopconfirm, NTag } from 'naive-ui'
import { computed, h, reactive, ref } from 'vue'

import {
  deleteFactoryAppearance,
  deleteFactoryAppearanceGroup,
  downloadFactoryAppearanceOutput,
  fetchFactoryAppearanceGroups,
  fetchFactoryAppearances,
  INSPECTION_PROJECT_CUSTOM,
  type FactoryAppearanceQuery,
  type FactoryAppearanceQueryData,
  type FactoryAppearanceVo,
  type FactoryGroupQuery,
  type FactoryGroupVo,
} from '@/api'
import type { PageVo } from '@/api/systemUser'
import { toRefsPreferencesStore } from '@/stores'

import FactoryAppearanceDetail from './components/FactoryAppearanceDetail.vue'
import FactoryAppearanceForm from './components/FactoryAppearanceForm.vue'
import FactoryGroupForm from './components/FactoryGroupForm.vue'
import { FACTORY_APPEARANCE_IMAGE_GROUPS } from './constants'

const { isDark } = toRefsPreferencesStore()

const groupQuery = reactive<FactoryGroupQuery>({
  currentPage: 1,
  pageSize: 50,
  name: '',
})
const appearanceQuery = reactive<FactoryAppearanceQuery>({
  currentPage: 1,
  pageSize: 50,
  groupUid: '',
  projectName: '',
})

const groupLoading = ref(false)
const appearanceLoading = ref(false)
const selectedGroup = ref<FactoryGroupVo | null>(null)
const groupFormVisible = ref(false)
const appearanceFormVisible = ref(false)
const detailVisible = ref(false)
const currentGroupUid = ref('')
const currentAppearanceUid = ref('')

const groupPageData = reactive<PageVo<FactoryGroupVo, Record<string, never>>>({
  count: 0,
  currentPage: 1,
  extraData: {},
  list: [],
  pageSize: 50,
})

const appearancePageData = reactive<PageVo<FactoryAppearanceVo, FactoryAppearanceQueryData>>({
  count: 0,
  currentPage: 1,
  extraData: {},
  list: [],
  pageSize: 50,
})

function stationName(row: FactoryAppearanceVo) {
  if (row.projectUid === INSPECTION_PROJECT_CUSTOM) return row.customProjectName || '-'
  return row.projectName || '-'
}

async function loadGroups() {
  groupLoading.value = true
  try {
    const data = await fetchFactoryAppearanceGroups(groupQuery)
    Object.assign(groupPageData, data)
    if (!selectedGroup.value && data.list.length) {
      selectGroup(data.list[0])
      return
    }
    if (selectedGroup.value) {
      const matched = data.list.find((item) => item.uid === selectedGroup.value?.uid)
      if (matched) {
        selectedGroup.value = matched
      } else if (data.list.length) {
        selectGroup(data.list[0])
        return
      } else {
        selectedGroup.value = null
        currentGroupUid.value = ''
      }
    }
    if (!data.list.length) {
      appearancePageData.list = []
      appearancePageData.count = 0
    }
  } finally {
    groupLoading.value = false
  }
}

async function loadAppearances() {
  if (!currentGroupUid.value) {
    appearancePageData.list = []
    appearancePageData.count = 0
    return
  }
  appearanceLoading.value = true
  try {
    appearanceQuery.groupUid = currentGroupUid.value
    const data = await fetchFactoryAppearances(appearanceQuery)
    Object.assign(appearancePageData, data)
  } finally {
    appearanceLoading.value = false
  }
}

function selectGroup(group: FactoryGroupVo) {
  selectedGroup.value = group
  currentGroupUid.value = group.uid || ''
  appearanceQuery.currentPage = 1
  loadAppearances()
}

function searchGroups() {
  groupQuery.currentPage = 1
  loadGroups()
}

function resetGroups() {
  groupQuery.currentPage = 1
  groupQuery.pageSize = 50
  groupQuery.name = ''
  loadGroups()
}

function searchAppearances() {
  appearanceQuery.currentPage = 1
  loadAppearances()
}

function resetAppearances() {
  appearanceQuery.currentPage = 1
  appearanceQuery.pageSize = 50
  appearanceQuery.projectName = ''
  loadAppearances()
}

function openCreateGroup() {
  currentGroupUid.value = ''
  groupFormVisible.value = true
}

function openEditGroup(uid?: string | null) {
  currentGroupUid.value = uid || ''
  groupFormVisible.value = true
}

function openCreateAppearance() {
  if (!selectedGroup.value?.uid) return
  currentAppearanceUid.value = ''
  appearanceFormVisible.value = true
}

function openEditAppearance(uid?: string | null) {
  currentAppearanceUid.value = uid || ''
  appearanceFormVisible.value = true
}

function openDetail(uid?: string | null) {
  currentAppearanceUid.value = uid || ''
  detailVisible.value = true
}

async function removeGroup(uid?: string | null) {
  if (!uid) return
  await deleteFactoryAppearanceGroup(uid)
  loadGroups()
}

async function removeAppearance(uid?: string | null) {
  if (!uid) return
  await deleteFactoryAppearance(uid)
  loadAppearances()
}

function handleGroupFormClose() {
  groupFormVisible.value = false
  loadGroups()
}

function handleAppearanceFormClose() {
  appearanceFormVisible.value = false
  loadAppearances()
}

function handleGroupPageChange(page: number) {
  groupQuery.currentPage = page
  loadGroups()
}

function handleGroupPageSizeChange(pageSize: number) {
  groupQuery.pageSize = pageSize
  groupQuery.currentPage = 1
  loadGroups()
}

function handleAppearancePageChange(page: number) {
  appearanceQuery.currentPage = page
  loadAppearances()
}

function handleAppearancePageSizeChange(pageSize: number) {
  appearanceQuery.pageSize = pageSize
  appearanceQuery.currentPage = 1
  loadAppearances()
}

function imageSummary(row: FactoryAppearanceVo) {
  const total = FACTORY_APPEARANCE_IMAGE_GROUPS.reduce((count, group) => count + (((row as Record<string, unknown>)[group.field] as string[] | undefined)?.length || 0), 0)
  return h(NTag, { bordered: false, type: total ? 'success' : 'default', size: 'small' }, () => `${total} 张`)
}

function groupRowProps(row: FactoryGroupVo) {
  const active = row.uid && row.uid === selectedGroup.value?.uid
  return {
    class: active ? 'factory-appearance-row--active' : '',
    style: 'cursor: pointer;',
    onClick: () => selectGroup(row),
  }
}

async function exportCurrentGroup() {
  if (!selectedGroup.value?.uid) return
  const blob = await downloadFactoryAppearanceOutput(selectedGroup.value.uid)
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = `${selectedGroup.value.name || '厂容厂貌'}.xlsx`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(objectUrl)
}

const groupColumns = computed<DataTableColumns<FactoryGroupVo>>(() => [
  { title: '名称', key: 'name', minWidth: 160, ellipsis: { tooltip: true } },
  { title: '日期', key: 'monthName', minWidth: 110 },
  { title: '创建人', key: 'createName', minWidth: 100, ellipsis: { tooltip: true } },
  { title: '创建时间', key: 'createTime', minWidth: 160, ellipsis: { tooltip: true } },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    render: (row) =>
      h('div', { class: 'factory-appearance-actions' }, [
        h(NButton, { text: true, onClick: () => openEditGroup(row.uid) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeGroup(row.uid) },
          {
            trigger: () => h(NButton, { text: true, type: 'error' }, () => '删除'),
            default: () => '确定删除这个分组吗？',
          },
        ),
      ]),
  },
])

const appearanceColumns = computed<DataTableColumns<FactoryAppearanceVo>>(() => [
  {
    title: '厂站名称',
    key: 'projectName',
    minWidth: 220,
    ellipsis: { tooltip: true },
    render: (row) => stationName(row),
  },
  { title: '处理规模', key: 'scale', minWidth: 120, ellipsis: { tooltip: true } },
  { title: '处理工艺', key: 'technology', minWidth: 120, ellipsis: { tooltip: true } },
  { title: '创建人', key: 'createName', minWidth: 110, ellipsis: { tooltip: true } },
  { title: '照片总数', key: 'images', width: 100, render: (row) => imageSummary(row) },
  { title: '创建时间', key: 'createTime', minWidth: 160, ellipsis: { tooltip: true } },
  {
    title: '操作',
    key: 'actions',
    width: 160,
    fixed: 'right',
    render: (row) =>
      h('div', { class: 'factory-appearance-actions' }, [
        h(NButton, { text: true, type: 'primary', onClick: () => openDetail(row.uid) }, () => '详情'),
        h(NButton, { text: true, onClick: () => openEditAppearance(row.uid) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeAppearance(row.uid) },
          {
            trigger: () => h(NButton, { text: true, type: 'error' }, () => '删除'),
            default: () => '确定删除这条厂貌记录吗？',
          },
        ),
      ]),
  },
])

loadGroups()
</script>

<template>
  <div
    class="factory-appearance-page"
    :class="{ 'factory-appearance-page--dark': isDark }"
  >
    <main class="factory-appearance-content">
      <header class="factory-appearance-header">
        <div class="factory-appearance-title">
          <Icon
            icon="ph:buildings"
            class="factory-appearance-title-icon"
          />
          <div>
            <div class="text-base font-medium">厂容厂貌</div>
            <div class="text-xs text-neutral-400">分组归档厂站厂貌照片，沉淀现场形象与设施状态记录</div>
          </div>
        </div>
      </header>

      <div class="factory-appearance-body">
        <section class="factory-appearance-panel factory-appearance-panel--groups">
          <NCard
            :bordered="false"
            class="factory-appearance-card"
          >
            <div class="factory-appearance-toolbar">
              <NInput
                v-model:value="groupQuery.name"
                clearable
                placeholder="搜索分组名称"
              />
              <div class="factory-appearance-toolbar-actions">
                <NButton
                  type="primary"
                  secondary
                  @click="searchGroups"
                >
                  搜索
                </NButton>
                <NButton
                  secondary
                  @click="resetGroups"
                >
                  重置
                </NButton>
                <NButton
                  type="primary"
                  @click="openCreateGroup"
                >
                  新增分组
                </NButton>
              </div>
            </div>

            <NDataTable
              flex-height
              class="factory-appearance-table"
              :columns="groupColumns"
              :data="groupPageData.list"
              :loading="groupLoading"
              :pagination="false"
              :row-key="(row) => row.uid || ''"
              :row-props="groupRowProps"
              size="small"
            />

            <footer class="factory-appearance-footer">
              <NPagination
                v-model:page="groupQuery.currentPage"
                v-model:page-size="groupQuery.pageSize"
                show-size-picker
                :page-sizes="[20, 50, 100]"
                :item-count="groupPageData.count"
                @update:page="handleGroupPageChange"
                @update:page-size="handleGroupPageSizeChange"
              />
            </footer>
          </NCard>
        </section>

        <section class="factory-appearance-panel factory-appearance-panel--records">
          <NCard
            :bordered="false"
            class="factory-appearance-card"
          >
            <div class="factory-appearance-records-head">
              <div>
                <div class="factory-appearance-records-title">{{ selectedGroup?.name || '未选择分组' }}</div>
                <div class="text-xs text-neutral-400">{{ selectedGroup?.monthName || '请选择左侧分组后查看厂貌记录' }}</div>
              </div>
              <div class="factory-appearance-toolbar-actions">
                <NButton
                  secondary
                  :disabled="!selectedGroup?.uid"
                  @click="exportCurrentGroup"
                >
                  全部导出
                </NButton>
                <NButton
                  type="primary"
                  :disabled="!selectedGroup?.uid"
                  @click="openCreateAppearance"
                >
                  新增厂貌
                </NButton>
              </div>
            </div>

            <div class="factory-appearance-toolbar factory-appearance-toolbar--records">
              <NInputGroup>
                <NInput
                  v-model:value="appearanceQuery.projectName"
                  clearable
                  placeholder="搜索项目名称"
                  @keyup.enter="searchAppearances"
                />
                <NButton
                  type="primary"
                  secondary
                  @click="searchAppearances"
                >
                  搜索
                </NButton>
              </NInputGroup>
              <div class="factory-appearance-toolbar-actions">
                <NButton
                  secondary
                  @click="resetAppearances"
                >
                  重置
                </NButton>
              </div>
            </div>

            <NDataTable
              flex-height
              class="factory-appearance-table"
              :columns="appearanceColumns"
              :data="appearancePageData.list"
              :loading="appearanceLoading"
              :pagination="false"
              :row-key="(row) => row.uid || ''"
              :scroll-x="1100"
              size="small"
            />

            <footer class="factory-appearance-footer">
              <NPagination
                v-model:page="appearanceQuery.currentPage"
                v-model:page-size="appearanceQuery.pageSize"
                show-size-picker
                :page-sizes="[20, 50, 100]"
                :item-count="appearancePageData.count"
                @update:page="handleAppearancePageChange"
                @update:page-size="handleAppearancePageSizeChange"
              />
            </footer>
          </NCard>
        </section>
      </div>
    </main>

    <NModal
      v-model:show="groupFormVisible"
      preset="card"
      class="factory-appearance-group-modal"
      title="分组信息"
      :bordered="false"
    >
      <FactoryGroupForm
        :uid="currentGroupUid || undefined"
        @close="handleGroupFormClose"
      />
    </NModal>

    <NDrawer
      v-model:show="appearanceFormVisible"
      placement="right"
      :default-width="1080"
      resizable
    >
      <NDrawerContent
        title="厂容厂貌信息"
        closable
      >
        <FactoryAppearanceForm
          :group-uid="selectedGroup?.uid || ''"
          :uid="currentAppearanceUid || undefined"
          @close="handleAppearanceFormClose"
        />
      </NDrawerContent>
    </NDrawer>

    <NModal
      v-model:show="detailVisible"
      preset="card"
      class="factory-appearance-detail-modal"
      title="厂容厂貌详情"
      :bordered="false"
    >
      <FactoryAppearanceDetail :uid="currentAppearanceUid" />
    </NModal>
  </div>
</template>

<style scoped>
.factory-appearance-page {
  height: 100%;
  min-height: 0;
  padding: 12px;
  overflow: hidden;
  background: rgb(250, 250, 250);
  box-sizing: border-box;
}

.factory-appearance-page--dark {
  background: rgb(23, 23, 23);
}

.factory-appearance-content {
  display: flex;
  min-height: 0;
  height: 100%;
  flex-direction: column;
  overflow: hidden;
  border-radius: 8px;
  background: rgb(255, 255, 255);
  box-shadow: 0 8px 28px rgba(15, 23, 42, 0.06);
}

.factory-appearance-header {
  flex: 0 0 auto;
  padding: 14px 16px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.16);
}

.factory-appearance-title {
  display: flex;
  align-items: center;
  gap: 12px;
}

.factory-appearance-title-icon {
  box-sizing: border-box;
  width: 38px;
  height: 38px;
  padding: 8px;
  border-radius: 8px;
  background: rgba(14, 165, 233, 0.12);
  color: rgb(2, 132, 199);
}

.factory-appearance-body {
  display: grid;
  grid-template-columns: 420px minmax(0, 1fr);
  gap: 12px;
  min-height: 0;
  height: 100%;
  padding: 12px;
}

.factory-appearance-panel {
  min-height: 0;
}

.factory-appearance-card {
  height: 100%;
}

.factory-appearance-card :deep(.n-card__content),
.factory-appearance-card :deep(.n-card-content) {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  min-height: 0;
  padding: 12px;
}

.factory-appearance-toolbar {
  display: grid;
  grid-template-columns: minmax(0, 1fr) max-content;
  gap: 12px;
  align-items: center;
}

.factory-appearance-toolbar--records {
  grid-template-columns: minmax(0, 1fr) max-content;
}

.factory-appearance-toolbar-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.factory-appearance-records-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.factory-appearance-records-title {
  font-size: 16px;
  font-weight: 600;
}

.factory-appearance-table {
  min-height: 0;
  flex: 1 1 auto;
}

.factory-appearance-footer {
  display: flex;
  justify-content: flex-end;
}

.factory-appearance-actions {
  display: flex;
  gap: 8px;
}

.factory-appearance-group-modal {
  width: min(860px, calc(100vw - 32px));
}

.factory-appearance-detail-modal {
  width: min(1180px, calc(100vw - 32px));
}

.factory-appearance-page--dark .factory-appearance-content {
  background: rgb(38, 38, 38);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.24);
}

:deep(.factory-appearance-row--active td) {
  background: rgba(59, 130, 246, 0.08);
}

@media (max-width: 1200px) {
  .factory-appearance-body {
    grid-template-columns: 1fr;
  }
}
</style>
