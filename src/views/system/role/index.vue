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
  deleteSystemRole,
  deleteSystemRoleGroup,
  fetchSystemRoleForm,
  fetchSystemRoleGroupForm,
  fetchSystemRoles,
  saveSystemRole,
  saveSystemRoleGroup,
  type RoleForm,
  type RoleGroupForm,
  type RoleQuery,
  type RoleQueryData,
  type RoleVo,
} from '@/api/systemRole'
import type { OptionVo } from '@/api/systemUser'
import { useComponentModifier } from '@/composables'

import type { DataTableColumns, FormInst, FormRules, PaginationProps } from 'naive-ui'

defineOptions({
  name: 'SystemRole',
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

const roleFormRef = useTemplateRef<FormInst>('roleFormRef')
const groupFormRef = useTemplateRef<FormInst>('groupFormRef')

const tableLoading = ref(false)
const roleFormLoading = ref(false)
const groupFormLoading = ref(false)
const submitting = ref(false)
const roleDrawerVisible = ref(false)
const groupDrawerVisible = ref(false)
const rows = ref<RoleVo[]>([])
const extraData = ref<RoleQueryData>({})
const selectedGroupKeys = ref<Array<string | number>>([])
const dateRange = ref<[number, number] | null>(null)

const query = reactive<RoleQuery>({
  currentPage: 1,
  pageSize: 20,
  groupUid: undefined,
  name: '',
})

const roleForm = reactive<RoleForm>(emptyRoleForm())
const groupForm = reactive<RoleGroupForm>(emptyGroupForm())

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
    loadRoles()
  },
  onUpdatePageSize: (pageSize) => {
    pagination.pageSize = pageSize
    pagination.page = 1
    query.pageSize = pageSize
    query.currentPage = 1
    loadRoles()
  },
})

const roleRules: FormRules = {
  groupUid: [{ required: true, message: '请选择分组', trigger: ['change'] }],
  name: [{ required: true, message: '请输入角色名称', trigger: ['input', 'blur'] }],
  code: [{ required: true, message: '请输入角色编码', trigger: ['input', 'blur'] }],
}

const groupRules: FormRules = {
  name: [{ required: true, message: '请输入分组名称', trigger: ['input', 'blur'] }],
}

const groupOptions = computed(() => normalizeOptions(extraData.value.groupOptions))
const roleDrawerTitle = computed(() => (roleForm.uid ? '编辑角色' : '新增角色'))
const groupDrawerTitle = computed(() => (groupForm.uid ? '编辑分组' : '新增分组'))
const selectedGroup = computed(() => findOption(groupOptions.value, String(query.groupUid || '')))
const currentGroupName = computed(() => selectedGroup.value?.label || '全部分组')

const columns: DataTableColumns<RoleVo> = [
  {
    key: 'name',
    title: '角色',
    width: 220,
    fixed: 'left',
    render: (row) => (
      <div class='min-w-0'>
        <div class='flex items-center gap-2'>
          <span class='truncate font-medium text-neutral-900 dark:text-neutral-100'>{row.name || '-'}</span>
          {row.type && (
            <NTag
              bordered={false}
              size='small'
              type='info'
            >
              {row.type}
            </NTag>
          )}
        </div>
        <div class='truncate text-xs text-neutral-500'>{row.description || '暂无描述'}</div>
      </div>
    ),
  },
  {
    key: 'code',
    title: '编码',
    width: 180,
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
          onClick={() => openRoleDrawer(row.uid || '')}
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
          onPositiveClick={() => handleDeleteRole(row)}
        >
          {{
            default: () => `确定删除 ${row.name || row.code || '该角色'} 吗？`,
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

function emptyRoleForm(): RoleForm {
  return {
    code: '',
    description: '',
    groupOptions: [],
    groupUid: '',
    name: '',
    permOptions: [],
    permUidList: [],
    type: '',
    typeOptions: [],
  }
}

function emptyGroupForm(): RoleGroupForm {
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

function findOption(options: NormalizedOption[], value: string): NormalizedOption | undefined {
  for (const option of options) {
    if (option.value === value) return option
    const child = option.children ? findOption(option.children, value) : undefined
    if (child) return child
  }
}

function assignRoleForm(data: RoleForm) {
  Object.keys(roleForm).forEach((key) => delete roleForm[key as keyof RoleForm])
  Object.assign(roleForm, emptyRoleForm(), data)
}

function assignGroupForm(data: RoleGroupForm) {
  Object.keys(groupForm).forEach((key) => delete groupForm[key as keyof RoleGroupForm])
  Object.assign(groupForm, emptyGroupForm(), data)
}

function updateDateQuery() {
  query.createStartTime = dateRange.value?.[0]
  query.createEndTime = dateRange.value?.[1]
}

async function loadRoles() {
  tableLoading.value = true
  updateDateQuery()
  try {
    const data = await fetchSystemRoles(query)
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
  loadRoles()
}

function resetSearch() {
  query.currentPage = 1
  query.pageSize = pagination.pageSize || 20
  query.name = ''
  query.groupUid = undefined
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

async function openRoleDrawer(uid?: string) {
  roleDrawerVisible.value = true
  roleFormLoading.value = true
  assignRoleForm({
    ...emptyRoleForm(),
    groupUid: query.groupUid || '',
    groupOptions: groupOptions.value,
  })
  await nextTick()
  roleFormRef.value?.restoreValidation()

  try {
    const data = await fetchSystemRoleForm(uid)
    data.groupUid ||= query.groupUid || ''
    data.groupOptions = data.groupOptions?.length ? data.groupOptions : groupOptions.value
    assignRoleForm(data)
  } finally {
    roleFormLoading.value = false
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
    const data = await fetchSystemRoleGroupForm(uid)
    data.groupOptions = data.groupOptions?.length ? data.groupOptions : groupOptions.value
    assignGroupForm(data)
  } finally {
    groupFormLoading.value = false
  }
}

async function submitRole() {
  await roleFormRef.value?.validate()
  submitting.value = true
  try {
    await saveSystemRole(roleForm)
    message.success(roleForm.uid ? '角色已更新' : '角色已新增')
    roleDrawerVisible.value = false
    await loadRoles()
  } finally {
    submitting.value = false
  }
}

async function submitGroup() {
  await groupFormRef.value?.validate()
  submitting.value = true
  try {
    await saveSystemRoleGroup(groupForm)
    message.success(groupForm.uid ? '分组已更新' : '分组已新增')
    groupDrawerVisible.value = false
    await loadRoles()
  } finally {
    submitting.value = false
  }
}

async function handleDeleteRole(row: RoleVo) {
  if (!row.uid) return
  await deleteSystemRole(row.uid)
  message.success('角色已删除')
  await loadRoles()
}

function handleDeleteGroup() {
  if (!query.groupUid) return
  dialog.warning({
    title: '删除分组',
    content: `确定删除 ${currentGroupName.value} 吗？分组下存在角色时可能无法删除。`,
    positiveText: '确定',
    negativeText: '取消',
    async onPositiveClick() {
      await deleteSystemRoleGroup(query.groupUid || '')
      message.success('分组已删除')
      query.groupUid = undefined
      selectedGroupKeys.value = []
      await loadRoles()
    },
  })
}

function normalizeCode(value: string) {
  roleForm.code = value.replace(/[^a-zA-Z0-9_-]/g, '')
}

onMounted(() => {
  loadRoles()
})
</script>

<template>
  <div class="flex h-full min-h-0 flex-col bg-naive-card">
    <div class="shrink-0 border-b border-naive-border px-4 py-3">
      <div class="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <h1 class="text-lg leading-6 font-semibold text-neutral-900 dark:text-neutral-100">角色管理</h1>
          <p class="mt-1 text-sm text-neutral-500">维护系统角色、角色分组和功能权限范围</p>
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
            @click="openRoleDrawer()"
          >
            <template #icon>
              <span class="iconify ph--plus" />
            </template>
            新增角色
          </NButton>
        </div>
      </div>

      <NForm
        inline
        label-placement="left"
        :show-feedback="false"
      >
        <NFormItem label="角色名称">
          <NInput
            v-model:value="query.name"
            clearable
            placeholder="输入名称"
            @keyup.enter="search"
          />
        </NFormItem>
        <NFormItem label="创建日期">
          <NDatePicker
            v-model:value="dateRange"
            type="datetimerange"
            clearable
            start-placeholder="开始时间"
            end-placeholder="结束时间"
          />
        </NFormItem>
        <NFormItem>
          <NSpace>
            <NButton
              type="primary"
              secondary
              @click="search"
            >
              <template #icon>
                <span class="iconify ph--magnifying-glass" />
              </template>
              查询
            </NButton>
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
        </NFormItem>
      </NForm>
    </div>

    <div class="grid min-h-0 flex-1 grid-cols-[280px_minmax(0,1fr)] max-lg:grid-cols-1">
      <aside class="min-h-0 border-r border-naive-border p-4 max-lg:border-r-0 max-lg:border-b">
        <div class="mb-3 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <div class="text-sm font-medium text-neutral-900 dark:text-neutral-100">角色分组</div>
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
            {{ pagination.itemCount || 0 }} 个角色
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
            :scroll-x="910"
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
      v-model:show="roleDrawerVisible"
      :width="620"
      placement="right"
      :trap-focus="false"
    >
      <NDrawerContent
        :title="roleDrawerTitle"
        closable
      >
        <NSpin :show="roleFormLoading">
          <NForm
            ref="roleFormRef"
            :model="roleForm"
            :rules="roleRules"
            label-placement="top"
          >
            <NFormItem
              label="分组"
              path="groupUid"
            >
              <NTreeSelect
                v-model:value="roleForm.groupUid"
                :options="normalizeOptions(roleForm.groupOptions)"
                clearable
                filterable
                key-field="value"
                label-field="label"
                children-field="children"
                placeholder="请选择角色分组"
              />
            </NFormItem>

            <div class="grid grid-cols-1 gap-x-4 md:grid-cols-2">
              <NFormItem
                label="名称"
                path="name"
              >
                <NInput
                  v-model:value="roleForm.name"
                  clearable
                  placeholder="请输入角色名称"
                />
              </NFormItem>
              <NFormItem
                label="编码"
                path="code"
              >
                <NInput
                  v-model:value="roleForm.code"
                  clearable
                  placeholder="请输入角色编码"
                  @input="normalizeCode"
                />
              </NFormItem>
            </div>

            <NFormItem label="权限配置">
              <NSelect
                v-model:value="roleForm.permUidList"
                :options="normalizeOptions(roleForm.permOptions)"
                clearable
                filterable
                multiple
                placeholder="请选择权限"
              />
            </NFormItem>

            <NFormItem label="描述">
              <NInput
                v-model:value="roleForm.description"
                type="textarea"
                clearable
                :autosize="{ minRows: 4, maxRows: 7 }"
                maxlength="100"
                show-count
                placeholder="描述角色职责或适用范围"
              />
            </NFormItem>
          </NForm>
        </NSpin>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="roleDrawerVisible = false">取消</NButton>
            <NButton
              type="primary"
              :loading="submitting"
              @click="submitRole"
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
