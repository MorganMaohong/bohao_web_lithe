<script setup lang="tsx">
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NForm,
  NFormItem,
  NPopconfirm,
  NInput,
  NSpace,
  NSpin,
  NTag,
  NTreeSelect,
  useMessage,
} from 'naive-ui'
import { computed, nextTick, onMounted, reactive, ref, useTemplateRef } from 'vue'

import {
  deleteSystemPost,
  fetchSystemPostForm,
  fetchSystemPosts,
  saveSystemPost,
  updateSystemPostSort,
  type PostDataVo,
  type PostForm,
  type PostTreeQuery,
  type PostVo,
} from '@/api/systemOrg'
import type { OptionVo } from '@/api/systemUser'
import { useComponentModifier } from '@/composables'

import type { DataTableColumns, FormInst, FormRules } from 'naive-ui'

defineOptions({
  name: 'SystemPost',
})

type TreeOption = OptionVo & {
  children?: TreeOption[]
  label: string
  value: string
}

const message = useMessage()
const { getPopconfirmModifier } = useComponentModifier()
const formRef = useTemplateRef<FormInst>('formRef')

const data = ref<PostDataVo>({})
const rows = ref<PostVo[]>([])
const loading = ref(false)
const formLoading = ref(false)
const submitting = ref(false)
const drawerVisible = ref(false)
const dragUid = ref<string | null>(null)
const dragOverUid = ref<string | null>(null)
const expandedRowKeys = ref<string[]>([])
const query = reactive<PostTreeQuery>({
  deptUidList: [],
})
const form = reactive<PostForm>(emptyForm())

const treeRows = computed(() => buildTree(rows.value))
const deptOptions = computed(() => normalizeOptions(data.value.deptTree))
const drawerTitle = computed(() => (form.uid ? '编辑职位' : '新增职位'))

const rules: FormRules = {
  departmentUid: [{ required: true, message: '请选择部门', trigger: ['change'] }],
  name: [{ required: true, message: '请输入职位名称', trigger: ['input', 'blur'] }],
}

const columns: DataTableColumns<PostVo> = [
  {
    key: 'name',
    title: '职位名称',
    minWidth: 260,
    render: (row) => (
      <div
        class='flex min-w-0 items-center gap-2'
        style={{ marginLeft: '24px' }}
      >
        <span class='iconify ph--dots-six cursor-grab text-base text-neutral-400' />
        <span class='truncate font-medium text-neutral-900 dark:text-neutral-100'>{row.name || '-'}</span>
      </div>
    ),
  },
  {
    key: 'deptName',
    title: '部门',
    width: 180,
    ellipsis: {
      tooltip: true,
    },
  },
  {
    key: 'sort',
    title: '排序',
    width: 90,
    align: 'center',
    render: (row) => row.sort ?? '-',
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
    width: 210,
    fixed: 'right',
    align: 'right',
    render: (row) => (
      <div class='flex justify-end gap-2'>
        <NButton
          size='small'
          secondary
          type='primary'
          onClick={() => openDrawer(row.uid || '', true)}
        >
          复制
        </NButton>
        <NButton
          size='small'
          secondary
          type='primary'
          onClick={() => openDrawer(row.uid || '')}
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
          onPositiveClick={() => handleDelete(row)}
        >
          {{
            default: () => `确定删除 ${row.name || '该职位'} 吗？`,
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

function emptyForm(): PostForm {
  return {
    departmentUid: '',
    deptOptions: [],
    name: '',
    parentUid: '',
    postOptions: [],
  }
}

function assignForm(nextForm: PostForm) {
  Object.keys(form).forEach((key) => delete form[key as keyof PostForm])
  Object.assign(form, emptyForm(), nextForm)
}

function normalizeOptions(options?: OptionVo[]): TreeOption[] {
  return (options || []).map((item) => ({
    ...item,
    label: item.label || item.value || '-',
    value: item.value || '',
    children: item.children ? normalizeOptions(item.children) : undefined,
  }))
}

function buildTree(list: PostVo[]) {
  const map = new Map<string, PostVo & { children?: PostVo[] }>()
  const roots: PostVo[] = []

  list.forEach((item) => {
    if (!item.uid) return
    map.set(item.uid, { ...item, children: [] })
  })

  map.forEach((item) => {
    const parent = item.parentUid ? map.get(item.parentUid) : undefined
    if (parent) {
      parent.children ||= []
      parent.children.push(item)
    } else {
      roots.push(item)
    }
  })

  const sortBySort = (items: PostVo[]) => {
    items.sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0))
    items.forEach((item) => item.children?.length && sortBySort(item.children))
  }

  sortBySort(roots)
  return roots
}

function flattenKeys(list: PostVo[]): string[] {
  return list.flatMap((item) => [
    ...(item.uid ? [item.uid] : []),
    ...(item.children?.length ? flattenKeys(item.children) : []),
  ])
}

async function loadPosts() {
  loading.value = true
  try {
    const nextData = await fetchSystemPosts(query)
    data.value = nextData || {}
    rows.value = nextData.voList || nextData.list || []
    expandedRowKeys.value = flattenKeys(treeRows.value)
  } finally {
    loading.value = false
  }
}

function search() {
  loadPosts()
}

function resetSearch() {
  query.deptUidList = []
  loadPosts()
}

async function openDrawer(uid?: string, copy = false) {
  drawerVisible.value = true
  formLoading.value = true
  assignForm({ ...emptyForm(), deptOptions: deptOptions.value })
  await nextTick()
  formRef.value?.restoreValidation()

  try {
    const nextForm = await fetchSystemPostForm(uid)
    if (copy) {
      nextForm.id = null
      nextForm.uid = ''
    }
    nextForm.deptOptions = nextForm.deptOptions?.length ? nextForm.deptOptions : deptOptions.value
    assignForm(nextForm)
  } finally {
    formLoading.value = false
  }
}

async function submit() {
  await formRef.value?.validate()
  submitting.value = true
  try {
    await saveSystemPost(form)
    message.success(form.uid ? '职位已更新' : '职位已新增')
    drawerVisible.value = false
    await loadPosts()
  } finally {
    submitting.value = false
  }
}

async function handleDelete(row: PostVo) {
  if (!row.uid) return
  await deleteSystemPost(row.uid)
  message.success('职位已删除')
  await loadPosts()
}

async function handleDrop(target: PostVo) {
  const source = rows.value.find((item) => item.uid === dragUid.value)
  dragOverUid.value = null
  dragUid.value = null

  if (!source?.uid || !target.uid || source.uid === target.uid) return
  if ((source.parentUid || '') !== (target.parentUid || '')) {
    message.warning('仅支持同一上级职位内排序')
    return
  }

  await updateSystemPostSort({
    newSort: target.sort,
    newUid: target.uid,
    oldSort: source.sort,
    oldUid: source.uid,
  })
  message.success('职位排序已更新')
  await loadPosts()
}

function rowProps(row: PostVo) {
  return {
    class: dragOverUid.value === row.uid ? 'bg-primary/8' : '',
    draggable: true,
    onDragstart: (event: DragEvent) => {
      dragUid.value = row.uid || null
      event.dataTransfer?.setData('text/plain', row.uid || '')
      if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
    },
    onDragover: (event: DragEvent) => {
      event.preventDefault()
      dragOverUid.value = row.uid || null
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
    },
    onDragleave: () => {
      if (dragOverUid.value === row.uid) dragOverUid.value = null
    },
    onDrop: (event: DragEvent) => {
      event.preventDefault()
      handleDrop(row)
    },
  }
}

onMounted(() => {
  loadPosts()
})
</script>

<template>
  <div class="flex h-full min-h-0 flex-col bg-naive-card">
    <div class="shrink-0 border-b border-naive-border px-4 py-3">
      <div class="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <h1 class="text-lg leading-6 font-semibold text-neutral-900 dark:text-neutral-100">职位管理</h1>
          <p class="mt-1 text-sm text-neutral-500">维护部门下职位层级，拖动同级职位可调整排序</p>
        </div>
        <NButton
          type="primary"
          @click="openDrawer()"
        >
          <template #icon>
            <span class="iconify ph--plus" />
          </template>
          新增职位
        </NButton>
      </div>

      <NForm
        label-placement="left"
        :show-feedback="false"
      >
        <div
          class="flex flex-wrap gap-3"
          style="align-items: flex-start"
        >
          <NFormItem
            label="部门"
            class="min-w-[320px] flex-1"
          >
            <NTreeSelect
              v-model:value="query.deptUidList"
              :options="deptOptions"
              clearable
              filterable
              multiple
              cascade
              checkable
              default-expand-all
              key-field="value"
              :max-tag-count="4"
              placeholder="全部部门"
            />
          </NFormItem>
          <NSpace
            align="center"
            justify="end"
            class="shrink-0"
          >
            <NButton
              type="primary"
              secondary
              :loading="loading"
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
        </div>
      </NForm>
    </div>

    <div class="min-h-0 flex-1 px-4 py-3">
      <NDataTable
        remote
        flex-height
        striped
        default-expand-all
        v-model:expanded-row-keys="expandedRowKeys"
        class="h-full"
        children-key="children"
        :columns="columns"
        :data="treeRows"
        :loading="loading"
        :pagination="false"
        :row-key="(row) => row.uid || row.name || ''"
        :row-props="rowProps"
        :scroll-x="1080"
      />
    </div>

    <div class="flex shrink-0 items-center justify-between border-t border-naive-border px-4 py-3">
      <div class="text-sm text-neutral-500">同一上级职位下拖动排序，跨级拖动会被拦截</div>
      <NTag
        :bordered="false"
        type="info"
      >
        {{ rows.length }} 个职位
      </NTag>
    </div>

    <NDrawer
      v-model:show="drawerVisible"
      :width="560"
      placement="right"
      :trap-focus="false"
    >
      <NDrawerContent
        :title="drawerTitle"
        closable
      >
        <NSpin :show="formLoading">
          <NForm
            ref="formRef"
            :model="form"
            :rules="rules"
            label-placement="top"
          >
            <NFormItem
              label="所属部门"
              path="departmentUid"
            >
              <NTreeSelect
                v-model:value="form.departmentUid"
                :options="form.deptOptions"
                clearable
                filterable
                key-field="value"
                placeholder="请选择部门"
              />
            </NFormItem>
            <NFormItem label="上级职位">
              <NTreeSelect
                v-model:value="form.parentUid"
                :options="form.postOptions"
                clearable
                filterable
                key-field="value"
                placeholder="不选择则创建为顶级职位"
              />
            </NFormItem>
            <NFormItem
              label="名称"
              path="name"
            >
              <NInput
                v-model:value="form.name"
                clearable
                placeholder="请输入职位名称"
              />
            </NFormItem>
          </NForm>
        </NSpin>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="drawerVisible = false">取消</NButton>
            <NButton
              type="primary"
              :loading="submitting"
              @click="submit"
            >
              保存
            </NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>
