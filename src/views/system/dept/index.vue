<script setup lang="tsx">
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NForm,
  NFormItem,
  NInput,
  NPopconfirm,
  NSpace,
  NSpin,
  NTag,
  NTreeSelect,
  useMessage,
} from 'naive-ui'
import { computed, nextTick, onMounted, reactive, ref, useTemplateRef } from 'vue'

import {
  deleteSystemDept,
  fetchSystemDeptForm,
  fetchSystemDepartments,
  saveSystemDept,
  updateSystemDeptSort,
  type DeptForm,
  type DeptVo,
} from '@/api/systemOrg'
import type { OptionVo } from '@/api/systemUser'
import { useComponentModifier } from '@/composables'

import type { DataTableColumns, FormInst, FormRules } from 'naive-ui'

defineOptions({
  name: 'SystemDept',
})

type TreeOption = OptionVo & {
  children?: TreeOption[]
  label: string
  value: string
}

const message = useMessage()
const { getPopconfirmModifier } = useComponentModifier()
const formRef = useTemplateRef<FormInst>('formRef')

const rows = ref<DeptVo[]>([])
const loading = ref(false)
const formLoading = ref(false)
const submitting = ref(false)
const drawerVisible = ref(false)
const dragUid = ref<string | null>(null)
const dragOverUid = ref<string | null>(null)
const expandedRowKeys = ref<string[]>([])
const form = reactive<DeptForm>(emptyForm())

const treeRows = computed(() => buildTree(rows.value))
const deptTreeOptions = computed(() => toTreeOptions(treeRows.value))
const drawerTitle = computed(() => (form.uid ? '编辑部门' : '新增部门'))

const rules: FormRules = {
  name: [{ required: true, message: '请输入部门名称', trigger: ['input', 'blur'] }],
}

const columns: DataTableColumns<DeptVo> = [
  {
    key: 'name',
    title: '部门名称',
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
            default: () => `确定删除 ${row.name || '该部门'} 吗？`,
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

function emptyForm(): DeptForm {
  return {
    deptTree: [],
    name: '',
    parentUid: '',
  }
}

function assignForm(data: DeptForm) {
  Object.keys(form).forEach((key) => delete form[key as keyof DeptForm])
  Object.assign(form, emptyForm(), data)
}

function buildTree(list: DeptVo[]) {
  const map = new Map<string, DeptVo & { children?: DeptVo[] }>()
  const roots: DeptVo[] = []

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

  const sortBySort = (items: DeptVo[]) => {
    items.sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0))
    items.forEach((item) => item.children?.length && sortBySort(item.children))
  }

  sortBySort(roots)
  return roots
}

function toTreeOptions(list: DeptVo[]): TreeOption[] {
  return list.map((item) => ({
    label: item.name || item.uid || '-',
    value: item.uid || '',
    children: item.children?.length ? toTreeOptions(item.children) : undefined,
  }))
}

function flattenKeys(list: DeptVo[]): string[] {
  return list.flatMap((item) => [
    ...(item.uid ? [item.uid] : []),
    ...(item.children?.length ? flattenKeys(item.children) : []),
  ])
}

async function loadDepartments() {
  loading.value = true
  try {
    rows.value = await fetchSystemDepartments()
    expandedRowKeys.value = flattenKeys(treeRows.value)
  } finally {
    loading.value = false
  }
}

async function openDrawer(uid?: string, copy = false) {
  drawerVisible.value = true
  formLoading.value = true
  assignForm({ ...emptyForm(), deptTree: deptTreeOptions.value })
  await nextTick()
  formRef.value?.restoreValidation()

  try {
    const data = await fetchSystemDeptForm(uid)
    if (copy) {
      data.id = null
      data.uid = ''
    }
    data.deptTree = data.deptTree?.length ? data.deptTree : deptTreeOptions.value
    assignForm(data)
  } finally {
    formLoading.value = false
  }
}

async function submit() {
  await formRef.value?.validate()
  submitting.value = true
  try {
    await saveSystemDept(form)
    message.success(form.uid ? '部门已更新' : '部门已新增')
    drawerVisible.value = false
    await loadDepartments()
  } finally {
    submitting.value = false
  }
}

async function handleDelete(row: DeptVo) {
  if (!row.uid) return
  await deleteSystemDept(row.uid)
  message.success('部门已删除')
  await loadDepartments()
}

async function handleDrop(target: DeptVo) {
  const source = rows.value.find((item) => item.uid === dragUid.value)
  dragOverUid.value = null
  dragUid.value = null

  if (!source?.uid || !target.uid || source.uid === target.uid) return
  if ((source.parentUid || '') !== (target.parentUid || '')) {
    message.warning('仅支持同一上级部门内排序')
    return
  }

  await updateSystemDeptSort({
    newSort: target.sort,
    newUid: target.uid,
    oldSort: source.sort,
    oldUid: source.uid,
  })
  message.success('部门排序已更新')
  await loadDepartments()
}

function rowProps(row: DeptVo) {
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
  loadDepartments()
})
</script>

<template>
  <div class="flex h-full min-h-0 flex-col bg-naive-card">
    <div class="shrink-0 border-b border-naive-border px-4 py-3">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <h1 class="text-lg leading-6 font-semibold text-neutral-900 dark:text-neutral-100">部门管理</h1>
          <p class="mt-1 text-sm text-neutral-500">维护组织部门结构，拖动同级部门可调整排序</p>
        </div>
        <NButton
          type="primary"
          @click="openDrawer()"
        >
          <template #icon>
            <span class="iconify ph--plus" />
          </template>
          新增部门
        </NButton>
      </div>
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
        :scroll-x="920"
      />
    </div>

    <div class="flex shrink-0 items-center justify-between border-t border-naive-border px-4 py-3">
      <div class="text-sm text-neutral-500">同一上级部门下拖动排序，跨级拖动会被拦截</div>
      <NTag
        :bordered="false"
        type="info"
      >
        {{ rows.length }} 个部门
      </NTag>
    </div>

    <NDrawer
      v-model:show="drawerVisible"
      :width="520"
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
            <NFormItem label="上级部门">
              <NTreeSelect
                v-model:value="form.parentUid"
                :options="form.deptTree"
                clearable
                filterable
                key-field="value"
                placeholder="不选择则创建为顶级部门"
              />
            </NFormItem>
            <NFormItem
              label="名称"
              path="name"
            >
              <NInput
                v-model:value="form.name"
                clearable
                placeholder="请输入部门名称"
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
