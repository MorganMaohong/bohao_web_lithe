<script setup lang="tsx">
import {
  NAvatar,
  NButton,
  NDataTable,
  NDatePicker,
  NDivider,
  NDrawer,
  NDrawerContent,
  NDropdown,
  NEmpty,
  NForm,
  NFormItem,
  NImage,
  NInput,
  NPagination,
  NPopconfirm,
  NPopover,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  NTransfer,
  NTreeSelect,
  NUpload,
  useDialog,
  useMessage,
} from 'naive-ui'
import { computed, h, nextTick, onMounted, reactive, ref, useTemplateRef } from 'vue'

import {
  deleteSystemUser,
  fetchPostTreeByDept,
  fetchSystemUserForm,
  fetchSystemUserPermForm,
  fetchSystemUsers,
  removeSystemUserMpAuth,
  resetSystemUserPassword,
  saveSystemUser,
  updateSystemUserPerm,
  uploadSystemFile,
  type OptionVo,
  type UserForm,
  type UserPermForm,
  type UserQuery,
  type UserQueryData,
  type UserVo,
} from '@/api/systemUser'
import { useComponentModifier } from '@/composables'

import type {
  DataTableColumns,
  FormInst,
  FormRules,
  PaginationProps,
  UploadFileInfo,
} from 'naive-ui'

defineOptions({
  name: 'SystemUser',
})

const message = useMessage()
const dialog = useDialog()
const { getPopconfirmModifier } = useComponentModifier()

const queryFormRef = useTemplateRef<InstanceType<typeof NForm>>('queryFormRef')
const userFormRef = useTemplateRef<FormInst>('userFormRef')

const tableLoading = ref(false)
const formLoading = ref(false)
const permLoading = ref(false)
const submitting = ref(false)
const avatarUploading = ref(false)
const userDrawerVisible = ref(false)
const permDrawerVisible = ref(false)
const activeUser = ref<UserVo | null>(null)
const dateRange = ref<[number, number] | null>(null)
const rows = ref<UserVo[]>([])
const extraData = ref<UserQueryData>({})

const query = reactive<UserQuery>({
  currentPage: 1,
  pageSize: 20,
  username: '',
  name: '',
  sex: undefined,
  roleUid: undefined,
  departmentUidList: [],
  postUidList: [],
})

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
    loadUsers()
  },
  onUpdatePageSize: (pageSize) => {
    pagination.pageSize = pageSize
    pagination.page = 1
    query.pageSize = pageSize
    query.currentPage = 1
    loadUsers()
  },
})

function emptyUserForm(): UserForm {
  return {
    departmentUid: '',
    email: '',
    enabled: true,
    headImage: '',
    jobName: '',
    name: '',
    password: '',
    phone: '',
    postUid: '',
    sex: undefined,
    username: '',
    deptOptions: [],
    postOptions: [],
    sexOptions: [],
  }
}

function emptyPermForm(): UserPermForm {
  return {
    gatewayOptions: [],
    gatewayUidList: [],
    permissionOptions: [],
    permissionUidList: [],
    projectOptions: [],
    projectUidList: [],
    roleOptions: [],
    roleUidList: [],
  }
}

const userForm = reactive<UserForm>(emptyUserForm())
const permForm = reactive<UserPermForm>(emptyPermForm())

const userRules: FormRules = {
  username: [{ required: true, message: '请输入用户名', trigger: ['input', 'blur'] }],
  name: [{ required: true, message: '请输入姓名', trigger: ['input', 'blur'] }],
  password: [
    {
      validator: () => Boolean(userForm.uid || userForm.password),
      message: '请输入初始密码',
      trigger: ['input', 'blur'],
    },
  ],
  departmentUid: [{ required: true, message: '请选择部门', trigger: ['change'] }],
  postUid: [{ required: true, message: '请选择职位', trigger: ['change'] }],
}

const sexOptions = computed(() => normalizeOptions(extraData.value.sexOptions))
const roleOptions = computed(() => normalizeOptions(extraData.value.roleOptions))
const deptOptions = computed(() => normalizeOptions(extraData.value.deptOptions))
const postOptions = computed(() => normalizeOptions(extraData.value.postOptions))

const drawerTitle = computed(() => (userForm.uid ? '编辑用户' : '新增用户'))
const permUser = computed(() => activeUser.value || permForm)
const advancedFilterCount = computed(() => {
  let count = 0
  if (query.roleUid) count += 1
  if (dateRange.value) count += 1
  return count
})

type NormalizedOption = {
  children?: NormalizedOption[]
  label: string
  value: string
  [key: string]: unknown
}

function normalizeOptions(options?: OptionVo[]): NormalizedOption[] {
  return (options || []).map((item) => ({
    ...item,
    label: item.label || item.value || '-',
    value: item.value || '',
    children: item.children ? normalizeOptions(item.children) : undefined,
  }))
}

function selectedSummary(options?: OptionVo[], selected?: string[]) {
  const map = new Map((options || []).map((item) => [item.value, item.label || item.value || '-']))
  return (selected || []).map((value) => ({
    label: map.get(value) || value,
    value,
  }))
}

function searchableHeader(label: string, active: boolean, content: () => ReturnType<typeof h>) {
  return (
    <div class='flex items-center gap-1'>
      <span>{label}</span>
      <NPopover
        trigger='click'
        placement='bottom-start'
      >
        {{
          default: content,
          trigger: () => (
            <NButton
              quaternary
              circle
              size='tiny'
              type={active ? 'primary' : 'default'}
              onClick={(event) => event.stopPropagation()}
            >
              {{
                icon: () => <span class='iconify ph--funnel-simple' />,
              }}
            </NButton>
          ),
        }}
      </NPopover>
    </div>
  )
}

const permissionStats = computed(() => [
  {
    label: '角色',
    value: permForm.roleUidList?.length || 0,
    options: permForm.roleOptions,
    selected: permForm.roleUidList,
    type: 'info' as const,
  },
  {
    label: '权限',
    value: permForm.permissionUidList?.length || 0,
    options: permForm.permissionOptions,
    selected: permForm.permissionUidList,
    type: 'primary' as const,
  },
  {
    label: '项目',
    value: permForm.projectUidList?.length || 0,
    options: permForm.projectOptions,
    selected: permForm.projectUidList,
    type: 'warning' as const,
  },
  {
    label: '网关',
    value: permForm.gatewayUidList?.length || 0,
    options: permForm.gatewayOptions,
    selected: permForm.gatewayUidList,
    type: 'success' as const,
  },
])

const columns: DataTableColumns<UserVo> = [
  {
    key: 'username',
    title: '账号',
    width: 220,
    fixed: 'left',
    render: (row) => (
      <div class='flex min-w-0 items-center gap-3'>
        {row.headImage ? (
          <NImage
            src={row.headImage}
            previewDisabled
            objectFit='cover'
            class='size-9 shrink-0 overflow-hidden rounded-full'
            imgProps={{ class: 'size-9 rounded-full object-cover' }}
          />
        ) : (
          <NAvatar
            round
            size={36}
            class='shrink-0'
          >
            {(row.name || row.username || '-').slice(0, 1)}
          </NAvatar>
        )}
        <div class='flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1'>
          <span class='min-w-0 truncate font-medium text-neutral-900 dark:text-neutral-100'>
            {row.username || '-'}
          </span>
          {row.wpuid && (
            <NTag
              bordered={false}
              size='small'
              type='success'
            >
              已认证
            </NTag>
          )}
        </div>
      </div>
    ),
  },
  {
    key: 'name',
    title: '姓名',
    width: 140,
    ellipsis: {
      tooltip: true,
    },
  },
  {
    key: 'sexLabel',
    title: () =>
      searchableHeader('性别', Boolean(query.sex), () => (
          <div class='w-48'>
            <NSelect
              value={query.sex}
              options={sexOptions.value}
              clearable
              placeholder='全部性别'
              onUpdateValue={(value) => {
                query.sex = value || undefined
                search()
              }}
            />
          </div>
      )),
    width: 96,
    render: (row) => row.sexLabel || '-',
  },
  {
    key: 'deptLabel',
    title: () =>
      searchableHeader('部门', Boolean(query.departmentUidList?.length), () => (
          <div class='w-72'>
            <NTreeSelect
              value={query.departmentUidList}
              options={deptOptions.value}
              multiple
              cascade
              checkable
              clearable
              filterable
              defaultExpandAll
              keyField='value'
              placeholder='全部部门'
              onUpdateValue={(value) => {
                query.departmentUidList = (value || []) as string[]
                search()
              }}
            />
          </div>
      )),
    minWidth: 150,
    ellipsis: {
      tooltip: true,
    },
    render: (row) => row.deptLabel || '-',
  },
  {
    key: 'postLabel',
    title: () =>
      searchableHeader('职位', Boolean(query.postUidList?.length), () => (
          <div class='w-72'>
            <NTreeSelect
              value={query.postUidList}
              options={postOptions.value}
              multiple
              cascade
              checkable
              clearable
              filterable
              defaultExpandAll
              keyField='value'
              placeholder='全部职位'
              onUpdateValue={(value) => {
                query.postUidList = (value || []) as string[]
                search()
              }}
            />
          </div>
      )),
    minWidth: 150,
    ellipsis: {
      tooltip: true,
    },
    render: (row) => row.postLabel || '-',
  },
  {
    key: 'jobName',
    title: '岗位',
    minWidth: 150,
    ellipsis: {
      tooltip: true,
    },
    render: (row) => row.jobName || '-',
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
    width: 190,
    align: 'right',
    fixed: 'right',
    render: (row) => <RowActions row={row} />,
  },
]

function RowActions({ row }: { row: UserVo }) {
  const moreOptions = [
    { label: '复制新增', key: 'copy' },
    { label: '权限配置', key: 'permission' },
    { label: '重置密码', key: 'resetPassword' },
    ...(row.wpuid ? [{ label: '取消认证', key: 'removeAuth' }] : []),
  ]

  return (
    <div class='flex justify-end gap-2'>
      <NButton
        size='small'
        secondary
        type='primary'
        onClick={() => openUserDrawer(row.uid || '', false, row)}
      >
        编辑
      </NButton>
      <NDropdown
        trigger='click'
        options={moreOptions}
        onSelect={(key) => handleMoreAction(String(key), row)}
      >
        <NButton
          size='small'
          secondary
        >
          更多
        </NButton>
      </NDropdown>
      <NPopconfirm
        {...getPopconfirmModifier({
          positiveButtonProps: {
            ghost: false,
            type: 'error',
            size: 'small',
          },
        })}
        onPositiveClick={() => handleDelete(row)}
      >
        {{
          default: () => `确定删除 ${row.name || row.username || '该用户'} 吗？`,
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
  )
}

async function loadUsers() {
  tableLoading.value = true
  try {
    const payload: UserQuery = {
      ...query,
      currentPage: pagination.page || 1,
      pageSize: pagination.pageSize || 20,
    }

    if (dateRange.value) {
      payload.createStartTime = dateRange.value[0]
      payload.createEndTime = dateRange.value[1]
    } else {
      delete payload.createStartTime
      delete payload.createEndTime
    }

    const data = await fetchSystemUsers(payload)
    rows.value = data.list || []
    extraData.value = data.extraData || {}
    pagination.page = data.currentPage || payload.currentPage
    pagination.pageSize = data.pageSize || payload.pageSize
    pagination.itemCount = data.count || 0
  } finally {
    tableLoading.value = false
  }
}

function search() {
  pagination.page = 1
  query.currentPage = 1
  loadUsers()
}

function resetSearch() {
  query.username = ''
  query.name = ''
  query.sex = undefined
  query.roleUid = undefined
  query.departmentUidList = []
  query.postUidList = []
  dateRange.value = null
  search()
}

function assignUserForm(data: UserForm) {
  Object.keys(userForm).forEach((key) => delete userForm[key as keyof UserForm])
  Object.assign(userForm, emptyUserForm(), data)
}

function validateAvatarFile(file: File) {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml']
  const maxSize = 10 * 1024 * 1024

  if (!allowedTypes.includes(file.type)) {
    message.error('仅支持 JPG、PNG、GIF、WebP、SVG 图片')
    return false
  }

  if (file.size > maxSize) {
    message.error('图片大小不能超过 10MB')
    return false
  }

  return true
}

async function uploadAvatar(options: { file: UploadFileInfo; fileList: UploadFileInfo[] }) {
  const rawFile = options.file.file
  if (!rawFile || !validateAvatarFile(rawFile)) return false

  avatarUploading.value = true
  try {
    userForm.headImage = await uploadSystemFile(rawFile)
  } finally {
    avatarUploading.value = false
  }

  return false
}

async function openUserDrawer(uid?: string, copy = false, row?: UserVo) {
  userDrawerVisible.value = true
  formLoading.value = true
  assignUserForm({ ...emptyUserForm(), headImage: row?.headImage || '' })
  await nextTick()
  userFormRef.value?.restoreValidation()

  try {
    const data = await fetchSystemUserForm(uid)
    data.headImage ||= row?.headImage || ''
    if (copy) {
      data.uid = null
      data.id = null
      data.username = data.username ? `${data.username}_copy` : ''
      data.password = ''
    }
    assignUserForm(data)
  } finally {
    formLoading.value = false
  }
}

async function handleDeptChange(value: string | null) {
  userForm.postUid = ''
  if (!value) {
    userForm.postOptions = []
    return
  }
  userForm.postOptions = await fetchPostTreeByDept(value)
}

function submitUser() {
  userFormRef.value?.validate(async (errors) => {
    if (errors) return
    submitting.value = true
    try {
      await saveSystemUser(userForm)
      userDrawerVisible.value = false
      await loadUsers()
    } finally {
      submitting.value = false
    }
  })
}

async function handleDelete(row: UserVo) {
  if (!row.uid) return
  await deleteSystemUser(row.uid)
  await loadUsers()
}

async function handleMoreAction(key: string, row: UserVo) {
  if (!row.uid) return

  if (key === 'copy') {
    openUserDrawer(row.uid, true)
    return
  }

  if (key === 'permission') {
    openPermDrawer(row)
    return
  }

  if (key === 'resetPassword') {
    resetPassword(row.uid)
    return
  }

  if (key === 'removeAuth') {
    dialog.warning({
      title: '取消公众号认证',
      content: `确定取消 ${row.name || row.username || '该用户'} 的公众号认证吗？`,
      positiveText: '确定',
      negativeText: '取消',
      async onPositiveClick() {
        await removeSystemUserMpAuth(row.uid || '')
        await loadUsers()
      },
    })
  }
}

function assignPermForm(data: UserPermForm) {
  Object.keys(permForm).forEach((key) => delete permForm[key as keyof UserPermForm])
  Object.assign(permForm, emptyPermForm(), data)
}

async function openPermDrawer(row: UserVo) {
  activeUser.value = row
  permDrawerVisible.value = true
  permLoading.value = true
  assignPermForm({
    ...emptyPermForm(),
    uid: row.uid,
  })
  try {
    const data = await fetchSystemUserPermForm(row.uid || '')
    assignPermForm(data)
  } finally {
    permLoading.value = false
  }
}

async function submitPerm() {
  submitting.value = true
  try {
    await updateSystemUserPerm(permForm)
    permDrawerVisible.value = false
  } finally {
    submitting.value = false
  }
}

async function resetPassword(uid: string) {
  const result = await resetSystemUserPassword(uid)
  const temporaryPassword = result.temporaryPassword || ''

  dialog.success({
    title: '密码已重置',
    content: () =>
      h('div', { class: 'space-y-2 text-sm' }, [
        h('div', null, `用户：${result.name || result.username || '-'}`),
        h('div', null, `账号：${result.username || '-'}`),
        h('div', { class: 'font-semibold text-amber-600' }, `临时密码：${temporaryPassword || '-'}`),
        h('div', { class: 'text-xs text-neutral-500' }, '该密码只会显示一次，请及时复制并告知用户。'),
      ]),
    positiveText: '复制密码',
    negativeText: '关闭',
    async onPositiveClick() {
      if (!temporaryPassword) return false
      await navigator.clipboard.writeText(temporaryPassword)
      message.success('已复制临时密码')
      return false
    },
  })
}

onMounted(loadUsers)
</script>

<template>
  <div class="flex h-full min-h-0 flex-col bg-naive-card">
    <div class="shrink-0 border-b border-naive-border px-4 py-3">
      <div class="mb-3 flex items-center justify-between gap-3">
        <div class="min-w-0">
          <h1 class="text-lg font-semibold text-neutral-900 dark:text-neutral-50">用户管理</h1>
          <p class="mt-1 text-xs text-neutral-500">维护系统用户、组织归属和访问权限</p>
        </div>
        <NButton
          type="primary"
          @click="openUserDrawer()"
        >
          <template #icon>
            <span class="iconify ph--plus" />
          </template>
          新增用户
        </NButton>
      </div>

      <NForm
        ref="queryFormRef"
        :model="query"
        label-placement="left"
        :show-feedback="false"
      >
        <div class="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
          <NFormItem label="用户名">
            <NInput
              v-model:value="query.username"
              clearable
              placeholder="输入账号"
              @keyup.enter="search"
            />
          </NFormItem>
          <NFormItem label="姓名">
            <NInput
              v-model:value="query.name"
              clearable
              placeholder="输入姓名"
              @keyup.enter="search"
            />
          </NFormItem>
          <NSpace
            align="center"
            justify="end"
          >
            <NButton
              secondary
              type="primary"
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
                <NFormItem label="角色">
                  <NSelect
                    v-model:value="query.roleUid"
                    :options="roleOptions"
                    clearable
                    filterable
                    placeholder="全部角色"
                  />
                </NFormItem>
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
                        query.roleUid = undefined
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

    <div class="min-h-0 flex-1 px-4 py-3">
      <NDataTable
        remote
        flex-height
        :columns="columns"
        :data="rows"
        :loading="tableLoading"
        :bordered="false"
        :single-line="false"
        :row-key="(row) => row.uid || row.username || ''"
        class="h-full"
        :scroll-x="1320"
      />
    </div>

    <div class="flex shrink-0 justify-end border-t border-naive-border px-4 py-3">
      <NPagination
        v-bind="pagination"
        :page="pagination.page"
        :page-size="pagination.pageSize"
        :item-count="pagination.itemCount"
      />
    </div>

    <NDrawer
      v-model:show="userDrawerVisible"
      :width="620"
      placement="right"
      :trap-focus="false"
    >
      <NDrawerContent
        :title="drawerTitle"
        closable
      >
        <NSpin :show="formLoading">
          <NForm
            ref="userFormRef"
            :model="userForm"
            :rules="userRules"
            label-placement="top"
          >
            <div class="mb-2 flex items-center gap-4">
              <NUpload
                :show-file-list="false"
                accept="image/*"
                :disabled="avatarUploading"
                @before-upload="uploadAvatar"
              >
                <button
                  type="button"
                  class="group relative size-20 overflow-hidden rounded-full border border-naive-border bg-neutral-100 transition hover:border-primary dark:bg-neutral-800"
                >
                  <NAvatar
                    v-if="!userForm.headImage"
                    round
                    :size="80"
                  >
                    {{ (userForm.name || userForm.username || '-').slice(0, 1) }}
                  </NAvatar>
                  <img
                    v-else
                    :key="userForm.headImage"
                    :src="userForm.headImage"
                    class="size-20 rounded-full object-cover"
                    alt=""
                  />
                  <span class="absolute inset-0 flex items-center justify-center bg-black/45 text-xs text-white opacity-0 transition group-hover:opacity-100">
                    {{ avatarUploading ? '上传中' : '更换头像' }}
                  </span>
                </button>
              </NUpload>
              <div class="min-w-0">
                <div class="text-sm font-medium text-neutral-900 dark:text-neutral-100">用户头像</div>
                <div class="mt-1 text-xs text-neutral-500">点击头像上传图片，支持 JPG、PNG、GIF、WebP、SVG</div>
                <NButton
                  v-if="userForm.headImage"
                  class="mt-2"
                  size="tiny"
                  secondary
                  @click="userForm.headImage = ''"
                >
                  移除头像
                </NButton>
              </div>
            </div>

            <div class="grid grid-cols-1 gap-x-4 md:grid-cols-2">
              <NFormItem
                label="用户名"
                path="username"
              >
                <NInput
                  v-model:value="userForm.username"
                  clearable
                />
              </NFormItem>
              <NFormItem
                label="姓名"
                path="name"
              >
                <NInput
                  v-model:value="userForm.name"
                  clearable
                />
              </NFormItem>
              <NFormItem label="手机号">
                <NInput
                  v-model:value="userForm.phone"
                  clearable
                />
              </NFormItem>
              <NFormItem label="性别">
                <NSelect
                  v-model:value="userForm.sex"
                  :options="normalizeOptions(userForm.sexOptions)"
                  clearable
                />
              </NFormItem>
              <NFormItem
                label="部门"
                path="departmentUid"
              >
                <NTreeSelect
                  v-model:value="userForm.departmentUid"
                  :options="normalizeOptions(userForm.deptOptions)"
                  clearable
                  filterable
                  default-expand-all
                  key-field="value"
                  @update:value="handleDeptChange"
                />
              </NFormItem>
              <NFormItem
                label="职位"
                path="postUid"
              >
                <NTreeSelect
                  v-model:value="userForm.postUid"
                  :options="normalizeOptions(userForm.postOptions)"
                  clearable
                  filterable
                  default-expand-all
                  key-field="value"
                />
              </NFormItem>
              <NFormItem label="岗位">
                <NInput
                  v-model:value="userForm.jobName"
                  clearable
                />
              </NFormItem>
              <NFormItem
                v-if="!userForm.uid"
                label="初始密码"
                path="password"
              >
                <NInput
                  v-model:value="userForm.password"
                  type="password"
                  show-password-on="click"
                  clearable
                />
              </NFormItem>
            </div>
          </NForm>
        </NSpin>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="userDrawerVisible = false">取消</NButton>
            <NButton
              type="primary"
              :loading="submitting"
              @click="submitUser"
            >
              保存
            </NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

    <NDrawer
      v-model:show="permDrawerVisible"
      :width="960"
      placement="right"
      :trap-focus="false"
    >
      <NDrawerContent
        title="权限配置"
        closable
      >
        <NSpin :show="permLoading">
          <div class="space-y-4">
            <div class="rounded border border-naive-border p-4">
              <div class="flex items-start gap-4">
                <NAvatar
                  round
                  :size="56"
                  :src="permUser.headImage"
                >
                  {{ (permUser.name || permUser.username || '-').slice(0, 1) }}
                </NAvatar>
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="text-base font-semibold text-neutral-900 dark:text-neutral-50">
                      {{ permUser.name || '-' }}
                    </span>
                    <NTag
                      v-if="permUser.superAdmin"
                      size="small"
                      type="error"
                      :bordered="false"
                    >
                      超级管理员
                    </NTag>
                    <NTag
                      v-if="permUser.wpuid"
                      size="small"
                      type="success"
                      :bordered="false"
                    >
                      已认证
                    </NTag>
                  </div>
                  <div class="mt-1 text-sm text-neutral-500">账号：{{ permUser.username || '-' }}</div>
                  <div class="mt-3 grid grid-cols-1 gap-2 text-sm text-neutral-600 dark:text-neutral-400 md:grid-cols-2">
                    <div>部门：{{ activeUser?.deptLabel || '-' }}</div>
                    <div>职位：{{ activeUser?.postLabel || '-' }}</div>
                    <div>岗位：{{ permUser.jobName || '-' }}</div>
                    <div>手机号：{{ permUser.phone || '-' }}</div>
                  </div>
                </div>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-3 md:grid-cols-4">
              <div
                v-for="item in permissionStats"
                :key="item.label"
                class="rounded border border-naive-border p-4"
              >
                <div class="text-xs text-neutral-500">{{ item.label }}</div>
                <div class="mt-3 text-2xl font-semibold text-neutral-900 dark:text-neutral-100">
                  {{ item.value }}
                </div>
              </div>
            </div>

            <div class="grid grid-cols-1 gap-3 xl:grid-cols-2">
              <div
                v-for="item in permissionStats"
                :key="`${item.label}-summary`"
                class="rounded border border-naive-border p-4"
              >
                <div class="mb-3 flex items-center justify-between text-sm font-medium">
                  <span>{{ item.label }}</span>
                  <span class="text-neutral-500">{{ item.value }}</span>
                </div>
                <div
                  v-if="selectedSummary(item.options, item.selected).length"
                  class="flex max-h-28 flex-wrap gap-2 overflow-auto"
                >
                  <NTag
                    v-for="option in selectedSummary(item.options, item.selected)"
                    :key="option.value"
                    :type="item.type"
                    :bordered="false"
                  >
                    {{ option.label }}
                  </NTag>
                </div>
                <NEmpty
                  v-else
                  size="small"
                  description="暂无配置"
                />
              </div>
            </div>

            <NDivider />

            <div class="space-y-5">
              <div>
                <div class="mb-2 text-sm font-medium">角色</div>
                <NTransfer
                  v-model:value="permForm.roleUidList"
                  :options="normalizeOptions(permForm.roleOptions)"
                  source-filterable
                  target-filterable
                />
              </div>
              <div>
                <div class="mb-2 text-sm font-medium">权限</div>
                <NTransfer
                  v-model:value="permForm.permissionUidList"
                  :options="normalizeOptions(permForm.permissionOptions)"
                  source-filterable
                  target-filterable
                />
              </div>
              <div>
                <div class="mb-2 text-sm font-medium">项目权限</div>
                <NTransfer
                  v-model:value="permForm.projectUidList"
                  :options="normalizeOptions(permForm.projectOptions)"
                  source-filterable
                  target-filterable
                />
              </div>
              <div>
                <div class="mb-2 text-sm font-medium">网关权限</div>
                <NTransfer
                  v-model:value="permForm.gatewayUidList"
                  :options="normalizeOptions(permForm.gatewayOptions)"
                  source-filterable
                  target-filterable
                />
              </div>
            </div>
          </div>
        </NSpin>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="permDrawerVisible = false">取消</NButton>
            <NButton
              type="primary"
              :loading="submitting"
              @click="submitPerm"
            >
              保存权限
            </NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

  </div>
</template>
