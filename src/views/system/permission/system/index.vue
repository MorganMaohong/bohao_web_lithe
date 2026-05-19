<script setup lang="tsx">
import {
  NButton,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NForm,
  NFormItem,
  NInput,
  NPagination,
  NPopconfirm,
  NPopover,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  NTree,
  NTreeSelect,
  useDialog,
  useMessage,
} from 'naive-ui'
import { computed, nextTick, onMounted, reactive, ref, useTemplateRef } from 'vue'

import {
  PermissionTypeDictionary,
  deleteSystemPermission,
  deleteSystemPermissionGroup,
  fetchSystemPermissionForm,
  fetchSystemPermissionGroupForm,
  fetchSystemPermissions,
  saveSystemPermission,
  saveSystemPermissionGroup,
  type PermissionForm,
  type PermissionGroupForm,
  type PermissionQuery,
  type PermissionQueryData,
  type PermissionVo,
} from '@/api/systemPermission'
import type { OptionVo } from '@/api/systemUser'
import { useComponentModifier } from '@/composables'

import type { DataTableColumns, FormInst, FormRules, PaginationProps } from 'naive-ui'

defineOptions({
  name: 'SystemPermissionSys',
})

type NormalizedOption = {
  children?: NormalizedOption[]
  label: string
  value: string
  [key: string]: unknown
}

const message = useMessage()
const dialog = useDialog()
const { getPopconfirmModifier } = useComponentModifier()

const permissionFormRef = useTemplateRef<FormInst>('permissionFormRef')
const groupFormRef = useTemplateRef<FormInst>('groupFormRef')

const tableLoading = ref(false)
const permissionFormLoading = ref(false)
const groupFormLoading = ref(false)
const submitting = ref(false)
const permissionDrawerVisible = ref(false)
const groupDrawerVisible = ref(false)
const rows = ref<PermissionVo[]>([])
const extraData = ref<PermissionQueryData>({})
const selectedGroupKeys = ref<Array<string | number>>([])
const dateRange = ref<[number, number] | null>(null)

const query = reactive<PermissionQuery>({
  currentPage: 1,
  pageSize: 20,
  groupUid: undefined,
  name: '',
  permissionTypeList: [],
})

const permissionForm = reactive<PermissionForm>(emptyPermissionForm())
const groupForm = reactive<PermissionGroupForm>(emptyGroupForm())

const pagination = reactive<PaginationProps>({
  page: 1,
  pageSize: 20,
  pageSizes: [10, 20, 50, 100],
  itemCount: 0,
  showQuickJumper: true,
  showQuickJumpDropdown: true,
  showSizePicker: true,
  prefix: ({ itemCount }) => (itemCount ? `共 ${itemCount} 条` : null),
  onUpdatePage: (page) => {
    pagination.page = page
    query.currentPage = page
    loadPermissions()
  },
  onUpdatePageSize: (pageSize) => {
    pagination.pageSize = pageSize
    pagination.page = 1
    query.pageSize = pageSize
    query.currentPage = 1
    loadPermissions()
  },
})

const permissionRules: FormRules = {
  name: [{ required: true, message: '请输入权限名称', trigger: ['input', 'blur'] }],
  code: [{ required: true, message: '请输入权限编码', trigger: ['input', 'blur'] }],
  permissionType: [{ required: true, message: '请选择权限类型', trigger: ['change'] }],
}

const groupRules: FormRules = {
  name: [{ required: true, message: '请输入分组名称', trigger: ['input', 'blur'] }],
}

const groupOptions = computed(() => normalizeOptions(extraData.value.groupOptions))
const permissionTypeOptions = computed(() => normalizeOptions(extraData.value.permissionTypeOptions))
const permissionDrawerTitle = computed(() => (permissionForm.uid ? '编辑权限' : '新增权限'))
const groupDrawerTitle = computed(() => (groupForm.uid ? '编辑分组' : '新增分组'))
const selectedGroup = computed(() => findOption(groupOptions.value, String(query.groupUid || '')))
const currentGroupName = computed(() => selectedGroup.value?.label || '全部分组')

const resourceOptions = computed(() => {
  if (permissionForm.permissionType === PermissionTypeDictionary.MENU) {
    return normalizeOptions(permissionForm.menuTreeOptions)
  }
  if (permissionForm.permissionType === PermissionTypeDictionary.API) {
    return normalizeOptions(permissionForm.apiTreeOptions)
  }
  if (permissionForm.permissionType === PermissionTypeDictionary.GATEWAY) {
    return normalizeOptions(permissionForm.gatewayOptions)
  }
  if (permissionForm.permissionType === PermissionTypeDictionary.PROJECT) {
    return normalizeOptions(permissionForm.projectOptions)
  }
  return []
})

const resourceTitle = computed(() => {
  if (permissionForm.permissionType === PermissionTypeDictionary.MENU) return '菜单权限'
  if (permissionForm.permissionType === PermissionTypeDictionary.API) return '接口权限'
  if (permissionForm.permissionType === PermissionTypeDictionary.GATEWAY) return '网关权限'
  if (permissionForm.permissionType === PermissionTypeDictionary.PROJECT) return '项目权限'
  return '权限资源'
})

const selectedResourceSummary = computed(() => {
  const selected = new Set(permissionForm.selectUidList || [])
  return flattenOptions(resourceOptions.value).filter((option) => selected.has(option.value))
})
const advancedFilterCount = computed(() => (dateRange.value ? 1 : 0))

const columns: DataTableColumns<PermissionVo> = [
  {
    key: 'name',
    title: '权限',
    width: 240,
    fixed: 'left',
    render: (row) => (
      <div class='min-w-0'>
        <div class='flex items-center gap-2'>
          <span class='truncate font-medium text-neutral-900 dark:text-neutral-100'>{row.name || '-'}</span>
          <NTag
            bordered={false}
            size='small'
            type={permissionTagType(row.permissionType)}
          >
            {row.permissionTypeName || findOption(permissionTypeOptions.value, row.permissionType || '')?.label || '-'}
          </NTag>
        </div>
        <div class='truncate text-xs text-neutral-500'>{row.description || '暂无描述'}</div>
      </div>
    ),
  },
  {
    key: 'code',
    title: '编码',
    width: 200,
    ellipsis: {
      tooltip: true,
    },
  },
  {
    key: 'groupUid',
    title: '分组',
    width: 160,
    render: (row) => findOption(groupOptions.value, row.groupUid || '')?.label || '默认分组',
  },
  {
    key: 'createTime',
    title: '创建时间',
    width: 180,
    ellipsis: {
      tooltip: true,
    },
  },
  {
    key: 'updateTime',
    title: '修改时间',
    width: 180,
    ellipsis: {
      tooltip: true,
    },
  },
  {
    key: 'actions',
    title: '操作',
    width: 170,
    fixed: 'right',
    align: 'right',
    render: (row) => (
      <div class='flex justify-end gap-2'>
        <NButton
          size='small'
          secondary
          type='primary'
          onClick={() => openPermissionDrawer(row.uid || '')}
        >
          编辑
        </NButton>
        <NPopconfirm
          {...getPopconfirmModifier({
            positiveButtonProps: {
              ghost: false,
              type: 'error',
              size: 'small',
            },
          })}
          onPositiveClick={() => handleDeletePermission(row)}
        >
          {{
            default: () => `确定删除 ${row.name || row.code || '该权限'} 吗？`,
            trigger: () => (
              <NButton
                size='small'
                secondary
                type='error'
              >
                删除
              </NButton>
            ),
          }}
        </NPopconfirm>
      </div>
    ),
  },
]

function emptyPermissionForm(): PermissionForm {
  return {
    apiOptions: [],
    apiTreeOptions: [],
    code: '',
    description: '',
    gatewayOptions: [],
    groupOptions: [],
    groupUid: '',
    menuOptions: [],
    menuTreeOptions: [],
    name: '',
    permissionType: '',
    permTypeOptions: [],
    projectOptions: [],
    selectUidList: [],
    stationOptions: [],
  }
}

function emptyGroupForm(): PermissionGroupForm {
  return {
    groupOptions: [],
    name: '',
    parentUid: '',
  }
}

function normalizeOptions(
  options?: OptionVo[],
  seen = new Map<string, NormalizedOption>(),
): NormalizedOption[] {
  const normalized: NormalizedOption[] = []

  ;(options || []).forEach((item, index) => {
    const value = item.value || ''
    const label = item.label || value || '-'
    const key = value || `${label}-${index}`
    const children = item.children ? normalizeOptions(item.children, seen) : undefined
    const existing = seen.get(key)

    if (existing) {
      if (children?.length) {
        const childKeys = new Set((existing.children || []).map((child) => child.value || child.label))
        existing.children = [
          ...(existing.children || []),
          ...children.filter((child) => {
            const childKey = child.value || child.label
            if (childKeys.has(childKey)) return false
            childKeys.add(childKey)
            return true
          }),
        ]
      }
      return
    }

    const option = {
      ...item,
      label,
      value,
      children,
    }

    seen.set(key, option)
    normalized.push(option)
  })

  return normalized
}

function flattenOptions(options: NormalizedOption[]): NormalizedOption[] {
  return options.flatMap((option) => [option, ...(option.children ? flattenOptions(option.children) : [])])
}

function findOption(options: NormalizedOption[], value: string): NormalizedOption | undefined {
  for (const option of options) {
    if (option.value === value) return option
    const child = option.children ? findOption(option.children, value) : undefined
    if (child) return child
  }
}

function permissionTagType(permissionType?: string) {
  if (permissionType === PermissionTypeDictionary.MENU) return 'primary'
  if (permissionType === PermissionTypeDictionary.API) return 'info'
  if (permissionType === PermissionTypeDictionary.GATEWAY) return 'warning'
  if (permissionType === PermissionTypeDictionary.PROJECT) return 'success'
  return 'default'
}

function assignPermissionForm(data: PermissionForm) {
  Object.keys(permissionForm).forEach((key) => delete permissionForm[key as keyof PermissionForm])
  Object.assign(permissionForm, emptyPermissionForm(), data)
}

function assignGroupForm(data: PermissionGroupForm) {
  Object.keys(groupForm).forEach((key) => delete groupForm[key as keyof PermissionGroupForm])
  Object.assign(groupForm, emptyGroupForm(), data)
}

function updateDateQuery() {
  query.createStartTime = dateRange.value?.[0]
  query.createEndTime = dateRange.value?.[1]
}

function addParentUids(selectedUids: string[], options: OptionVo[]) {
  const parentMap = new Map<string, string>()

  function walk(list: OptionVo[], parentUid = '') {
    list.forEach((item) => {
      const value = item.value || ''
      if (value) parentMap.set(value, parentUid)
      if (item.children?.length) walk(item.children, value)
    })
  }

  walk(options)

  const fullUidSet = new Set(selectedUids)
  selectedUids.forEach((uid) => {
    let parent = parentMap.get(uid)
    while (parent) {
      fullUidSet.add(parent)
      parent = parentMap.get(parent)
    }
  })

  return Array.from(fullUidSet)
}

async function loadPermissions() {
  tableLoading.value = true
  updateDateQuery()
  try {
    const data = await fetchSystemPermissions(query)
    rows.value = data.list || []
    extraData.value = data.extraData || {}
    pagination.page = data.currentPage || query.currentPage
    pagination.pageSize = data.pageSize || query.pageSize
    pagination.itemCount = data.count || 0
  } finally {
    tableLoading.value = false
  }
}

function search() {
  query.currentPage = 1
  pagination.page = 1
  loadPermissions()
}

function resetSearch() {
  query.currentPage = 1
  query.pageSize = pagination.pageSize || 20
  query.name = ''
  query.groupUid = undefined
  query.permissionTypeList = []
  query.createStartTime = undefined
  query.createEndTime = undefined
  selectedGroupKeys.value = []
  dateRange.value = null
  search()
}

function selectGroup(keys: Array<string | number>) {
  selectedGroupKeys.value = keys
  query.groupUid = keys[0] ? String(keys[0]) : undefined
  search()
}

async function openPermissionDrawer(uid?: string) {
  permissionDrawerVisible.value = true
  permissionFormLoading.value = true
  assignPermissionForm({
    ...emptyPermissionForm(),
    groupUid: query.groupUid || '',
    groupOptions: groupOptions.value,
    permTypeOptions: permissionTypeOptions.value,
  })
  await nextTick()
  permissionFormRef.value?.restoreValidation()

  try {
    const data = await fetchSystemPermissionForm(uid)
    data.groupUid ||= query.groupUid || ''
    data.groupOptions = data.groupOptions?.length ? data.groupOptions : groupOptions.value
    data.permTypeOptions = data.permTypeOptions?.length ? data.permTypeOptions : permissionTypeOptions.value
    assignPermissionForm(data)
  } finally {
    permissionFormLoading.value = false
  }
}

async function openGroupDrawer(uid?: string) {
  groupDrawerVisible.value = true
  groupFormLoading.value = true
  assignGroupForm({
    ...emptyGroupForm(),
    parentUid: uid ? '' : query.groupUid || '',
    groupOptions: groupOptions.value,
  })
  await nextTick()
  groupFormRef.value?.restoreValidation()

  try {
    const data = await fetchSystemPermissionGroupForm(uid)
    data.groupOptions = data.groupOptions?.length ? data.groupOptions : groupOptions.value
    assignGroupForm(data)
  } finally {
    groupFormLoading.value = false
  }
}

function handlePermissionTypeChange() {
  permissionForm.selectUidList = []
}

function updateCheckedResources(keys: Array<string | number>) {
  permissionForm.selectUidList = keys.map(String)
}

async function submitPermission() {
  await permissionFormRef.value?.validate()
  submitting.value = true
  try {
    if (permissionForm.permissionType === PermissionTypeDictionary.MENU) {
      permissionForm.selectUidList = addParentUids(
        permissionForm.selectUidList || [],
        permissionForm.menuTreeOptions || [],
      )
    }
    await saveSystemPermission(permissionForm)
    message.success(permissionForm.uid ? '权限已更新' : '权限已新增')
    permissionDrawerVisible.value = false
    await loadPermissions()
  } finally {
    submitting.value = false
  }
}

async function submitGroup() {
  await groupFormRef.value?.validate()
  submitting.value = true
  try {
    await saveSystemPermissionGroup(groupForm)
    message.success(groupForm.uid ? '分组已更新' : '分组已新增')
    groupDrawerVisible.value = false
    await loadPermissions()
  } finally {
    submitting.value = false
  }
}

async function handleDeletePermission(row: PermissionVo) {
  if (!row.uid) return
  await deleteSystemPermission(row.uid)
  message.success('权限已删除')
  await loadPermissions()
}

function handleDeleteGroup() {
  if (!query.groupUid) return
  dialog.warning({
    title: '删除分组',
    content: `确定删除 ${currentGroupName.value} 吗？分组下存在权限时可能无法删除。`,
    positiveText: '确定',
    negativeText: '取消',
    async onPositiveClick() {
      await deleteSystemPermissionGroup(query.groupUid || '')
      message.success('分组已删除')
      query.groupUid = undefined
      selectedGroupKeys.value = []
      await loadPermissions()
    },
  })
}

function normalizeCode(value: string) {
  permissionForm.code = value.replace(/[^a-zA-Z0-9_-]/g, '')
}

onMounted(() => {
  loadPermissions()
})
</script>

<template>
  <div class="flex h-full min-h-0 flex-col bg-naive-card">
    <div class="shrink-0 border-b border-naive-border px-4 py-3">
      <div class="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <h1 class="text-lg leading-6 font-semibold text-neutral-900 dark:text-neutral-100">系统权限</h1>
          <p class="mt-1 text-sm text-neutral-500">维护菜单、接口、项目和网关等系统权限资源</p>
        </div>
        <div class="flex gap-2">
          <NButton
            secondary
            @click="openGroupDrawer()"
          >
            <template #icon>
              <span class="iconify ph--folder-plus" />
            </template>
            新增分组
          </NButton>
          <NButton
            type="primary"
            @click="openPermissionDrawer()"
          >
            <template #icon>
              <span class="iconify ph--plus" />
            </template>
            新增权限
          </NButton>
        </div>
      </div>

      <NForm
        label-placement="left"
        :show-feedback="false"
      >
        <div class="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_320px_auto]">
          <NFormItem label="权限名称">
            <NInput
              v-model:value="query.name"
              clearable
              placeholder="输入名称"
              @keyup.enter="search"
            />
          </NFormItem>
          <NFormItem label="权限类型">
            <NSelect
              v-model:value="query.permissionTypeList"
              :options="permissionTypeOptions"
              clearable
              filterable
              multiple
              :max-tag-count="2"
              placeholder="全部类型"
            />
          </NFormItem>
          <NSpace
            align="center"
            justify="end"
          >
            <NButton
              type="primary"
              secondary
              :loading="tableLoading"
              @click="search"
            >
              <template #icon>
                <span class="iconify ph--magnifying-glass" />
              </template>
              查询
            </NButton>
            <NPopover
              trigger="click"
              placement="bottom-end"
            >
              <template #trigger>
                <NButton secondary>
                  <template #icon>
                    <span class="iconify ph--sliders-horizontal" />
                  </template>
                  高级筛选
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
              <div class="w-[360px] space-y-3 p-1">
                <NFormItem label="创建时间">
                  <NDatePicker
                    v-model:value="dateRange"
                    type="datetimerange"
                    clearable
                    class="w-full"
                    start-placeholder="开始时间"
                    end-placeholder="结束时间"
                  />
                </NFormItem>
                <div class="flex justify-end gap-2">
                  <NButton
                    size="small"
                    secondary
                    @click="
                      () => {
                        dateRange = null
                        search()
                      }
                    "
                  >
                    清空
                  </NButton>
                  <NButton
                    size="small"
                    type="primary"
                    @click="search"
                  >
                    应用
                  </NButton>
                </div>
              </div>
            </NPopover>
            <NButton
              secondary
              @click="resetSearch"
            >
              <template #icon>
                <span class="iconify ph--arrow-counter-clockwise" />
              </template>
              重置
            </NButton>
          </NSpace>
        </div>
      </NForm>
    </div>

    <div class="grid min-h-0 flex-1 grid-cols-[280px_minmax(0,1fr)] max-lg:grid-cols-1">
      <aside class="min-h-0 border-r border-naive-border p-4 max-lg:border-r-0 max-lg:border-b">
        <div class="mb-3 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <div class="text-sm font-medium text-neutral-900 dark:text-neutral-100">权限分组</div>
            <div class="mt-0.5 truncate text-xs text-neutral-500">{{ currentGroupName }}</div>
          </div>
          <NSpace
            :size="4"
            class="shrink-0"
          >
            <NButton
              size="tiny"
              quaternary
              title="编辑当前分组"
              :disabled="!query.groupUid"
              @click="openGroupDrawer(query.groupUid)"
            >
              <template #icon>
                <span class="iconify ph--pencil-simple-line" />
              </template>
            </NButton>
            <NButton
              size="tiny"
              quaternary
              type="error"
              title="删除当前分组"
              :disabled="!query.groupUid"
              @click="handleDeleteGroup"
            >
              <template #icon>
                <span class="iconify ph--trash" />
              </template>
            </NButton>
          </NSpace>
        </div>

        <NButton
          class="mb-2 w-full justify-start"
          :type="!query.groupUid ? 'primary' : 'default'"
          :secondary="Boolean(query.groupUid)"
          @click="selectGroup([])"
        >
          全部分组
        </NButton>

        <NSpin :show="tableLoading && !groupOptions.length">
          <NTree
            v-if="groupOptions.length"
            block-line
            key-field="value"
            label-field="label"
            children-field="children"
            :data="groupOptions"
            :selected-keys="selectedGroupKeys"
            @update:selected-keys="selectGroup"
          />
          <NEmpty
            v-else
            size="small"
            description="暂无分组"
          />
        </NSpin>
      </aside>

      <main class="flex min-w-0 flex-col">
        <div class="flex shrink-0 items-center justify-between border-b border-naive-border px-4 py-3">
          <div class="text-sm text-neutral-500">
            当前筛选
            <span class="font-medium text-neutral-900 dark:text-neutral-100">{{ currentGroupName }}</span>
          </div>
          <NTag
            :bordered="false"
            type="info"
          >
            {{ pagination.itemCount || 0 }} 个权限
          </NTag>
        </div>

        <div class="min-h-0 flex-1">
          <NDataTable
            remote
            flex-height
            striped
            class="h-full"
            :columns="columns"
            :data="rows"
            :loading="tableLoading"
            :pagination="false"
            :row-key="(row) => row.uid || row.code || row.name || ''"
            :scroll-x="950"
          />
        </div>

        <div class="flex shrink-0 justify-end border-t border-naive-border px-4 py-3">
          <NPagination
            v-model:page="pagination.page"
            v-model:page-size="pagination.pageSize"
            :page-sizes="pagination.pageSizes"
            :show-size-picker="pagination.showSizePicker"
            :show-quick-jumper="pagination.showQuickJumper"
            :show-quick-jump-dropdown="pagination.showQuickJumpDropdown"
            :prefix="pagination.prefix"
            :item-count="pagination.itemCount"
            @update:page="pagination.onUpdatePage"
            @update:page-size="pagination.onUpdatePageSize"
          />
        </div>
      </main>
    </div>

    <NDrawer
      v-model:show="permissionDrawerVisible"
      :width="760"
      placement="right"
      :trap-focus="false"
    >
      <NDrawerContent
        :title="permissionDrawerTitle"
        closable
      >
        <NSpin :show="permissionFormLoading">
          <NForm
            ref="permissionFormRef"
            :model="permissionForm"
            :rules="permissionRules"
            label-placement="top"
          >
            <NFormItem label="分组">
              <NTreeSelect
                v-model:value="permissionForm.groupUid"
                :options="normalizeOptions(permissionForm.groupOptions)"
                clearable
                filterable
                key-field="value"
                label-field="label"
                children-field="children"
                placeholder="默认分组"
              />
            </NFormItem>

            <div class="grid grid-cols-1 gap-x-4 md:grid-cols-2">
              <NFormItem
                label="名称"
                path="name"
              >
                <NInput
                  v-model:value="permissionForm.name"
                  clearable
                  placeholder="请输入权限名称"
                />
              </NFormItem>
              <NFormItem
                label="编码"
                path="code"
              >
                <NInput
                  v-model:value="permissionForm.code"
                  clearable
                  placeholder="请输入权限编码"
                  @input="normalizeCode"
                />
              </NFormItem>
              <NFormItem
                label="权限类型"
                path="permissionType"
              >
                <NSelect
                  v-model:value="permissionForm.permissionType"
                  :options="normalizeOptions(permissionForm.permTypeOptions)"
                  clearable
                  placeholder="请选择权限类型"
                  @update:value="handlePermissionTypeChange"
                />
              </NFormItem>
              <NFormItem label="描述">
                <NInput
                  v-model:value="permissionForm.description"
                  clearable
                  placeholder="描述权限用途"
                />
              </NFormItem>
            </div>

            <NFormItem
              v-if="permissionForm.permissionType"
              :label="resourceTitle"
            >
              <div class="grid w-full grid-cols-[minmax(0,1fr)_240px] gap-4 max-md:grid-cols-1">
                <div class="h-[360px] overflow-hidden rounded border border-naive-border">
                  <NSpin :show="permissionFormLoading">
                    <NTree
                      v-if="resourceOptions.length"
                      class="h-full overflow-auto p-2"
                      block-line
                      checkable
                      :selectable="false"
                      key-field="value"
                      label-field="label"
                      children-field="children"
                      :cascade="permissionForm.permissionType !== PermissionTypeDictionary.MENU"
                      :data="resourceOptions"
                      :checked-keys="permissionForm.selectUidList"
                      @update:checked-keys="updateCheckedResources"
                    />
                    <NEmpty
                      v-else
                      class="py-16"
                      description="暂无可选资源"
                    />
                  </NSpin>
                </div>
                <div class="min-h-0 rounded border border-naive-border p-3">
                  <div class="mb-2 text-sm font-medium text-neutral-900 dark:text-neutral-100">
                    已选资源 {{ selectedResourceSummary.length }}
                  </div>
                  <div class="flex max-h-[312px] flex-wrap gap-2 overflow-auto">
                    <NTag
                      v-for="item in selectedResourceSummary"
                      :key="item.value"
                      closable
                      :bordered="false"
                      @close="
                        permissionForm.selectUidList = permissionForm.selectUidList?.filter(
                          (value) => value !== item.value,
                        )
                      "
                    >
                      {{ item.label }}
                    </NTag>
                    <NEmpty
                      v-if="!selectedResourceSummary.length"
                      size="small"
                      description="暂未选择"
                    />
                  </div>
                </div>
              </div>
            </NFormItem>
          </NForm>
        </NSpin>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="permissionDrawerVisible = false">取消</NButton>
            <NButton
              type="primary"
              :loading="submitting"
              @click="submitPermission"
            >
              保存
            </NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

    <NDrawer
      v-model:show="groupDrawerVisible"
      :width="520"
      placement="right"
      :trap-focus="false"
    >
      <NDrawerContent
        :title="groupDrawerTitle"
        closable
      >
        <NSpin :show="groupFormLoading">
          <NForm
            ref="groupFormRef"
            :model="groupForm"
            :rules="groupRules"
            label-placement="top"
          >
            <NFormItem
              label="上级分组"
              path="parentUid"
            >
              <NTreeSelect
                v-model:value="groupForm.parentUid"
                :options="normalizeOptions(groupForm.groupOptions)"
                clearable
                filterable
                key-field="value"
                label-field="label"
                children-field="children"
                placeholder="不选择则创建为顶级分组"
              />
            </NFormItem>
            <NFormItem
              label="名称"
              path="name"
            >
              <NInput
                v-model:value="groupForm.name"
                clearable
                placeholder="请输入分组名称"
              />
            </NFormItem>
          </NForm>
        </NSpin>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="groupDrawerVisible = false">取消</NButton>
            <NButton
              type="primary"
              :loading="submitting"
              @click="submitGroup"
            >
              保存
            </NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>
