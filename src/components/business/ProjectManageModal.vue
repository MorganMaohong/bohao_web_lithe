<script setup lang="ts">
import { Icon } from '@iconify/vue'
import { NButton, NDataTable, NForm, NFormItem, NInput, NInputNumber, NModal, NPopconfirm, NSelect, NTreeSelect } from 'naive-ui'
import { computed, h, reactive, ref } from 'vue'

import { deleteProject, deleteProjectGroup, fetchProjectForm, fetchProjectGroupForm, saveProject, saveProjectGroup } from '@/api'
import { toRefsProjectStore, useProjectStore } from '@/stores'

import type { ProjectForm, ProjectGroupForm, ProjectTreeOption } from '@/api'
import type { DataTableColumns, FormInst, FormRules, TreeOption } from 'naive-ui'

defineOptions({
  name: 'ProjectManageModal',
})

const show = defineModel<boolean>('show', { default: false })

const props = defineProps<{
  treeData: ProjectTreeOption[]
}>()

const emit = defineEmits<{
  refresh: []
}>()

const projectStore = useProjectStore()
const { selectedProjectUid } = toRefsProjectStore()
const submitting = ref(false)
const projectModalVisible = ref(false)
const projectGroupModalVisible = ref(false)
const projectFormRef = ref<FormInst | null>(null)
const projectGroupFormRef = ref<FormInst | null>(null)
const projectForm = reactive<ProjectForm>({})
const projectGroupForm = reactive<ProjectGroupForm>({})

const flatData = computed(() => props.treeData)
const projectModalTitle = computed(() => (projectForm.uid ? '项目信息' : '新增项目'))
const projectGroupModalTitle = computed(() => (projectGroupForm.uid ? '项目组信息' : '新增分组'))

const projectRules: FormRules = {
  groupUid: [{ required: true, message: '请选择分组', trigger: ['change'] }],
  name: [{ required: true, message: '请输入项目名称', trigger: ['input', 'blur'] }],
}

const projectGroupRules: FormRules = {
  name: [{ required: true, message: '请输入分组名称', trigger: ['input', 'blur'] }],
}

const columns: DataTableColumns<ProjectTreeOption> = [
  {
    key: 'label',
    title: '名称',
    minWidth: 240,
    render: (row) =>
      h('div', { class: 'flex min-w-0 items-center gap-2' }, [
        h(Icon, {
          icon: row.group ? 'ph:folder-open' : 'ph:buildings',
          class: row.group ? 'text-base text-primary' : 'text-base text-neutral-500',
        }),
        h('span', { class: 'truncate font-medium text-neutral-900 dark:text-neutral-100' }, row.label || '-'),
      ]),
  },
  {
    key: 'createTime',
    title: '创建时间',
    width: 180,
    ellipsis: { tooltip: true },
    render: (row) => row.createTime || '-',
  },
  {
    key: 'updateTime',
    title: '更新时间',
    width: 180,
    ellipsis: { tooltip: true },
    render: (row) => row.updateTime || '-',
  },
  {
    key: 'actions',
    title: '操作',
    width: 160,
    fixed: 'right',
    align: 'right',
    render: (row) =>
      h('div', { class: 'flex justify-end gap-2' }, [
        h(
          NButton,
          {
            size: 'small',
            secondary: true,
            type: 'primary',
            onClick: () => (row.group ? openProjectGroupModal(String(row.value || '')) : openProjectModal(String(row.value || ''))),
          },
          { default: () => '编辑' },
        ),
        h(
          NPopconfirm,
          {
            onPositiveClick: () => (row.group ? removeProjectGroup(String(row.value || '')) : removeProject(String(row.value || ''))),
          },
          {
            trigger: () =>
              h(
                NButton,
                { size: 'small', secondary: true, type: 'error', loading: submitting.value },
                { default: () => '删除' },
              ),
            default: () => (row.group ? '确定删除该分组吗？' : '确定删除该项目吗？'),
          },
        ),
      ]),
  },
]

function assignObject<T extends Record<string, unknown>>(target: T, source: Record<string, unknown>) {
  Object.keys(target).forEach((key) => delete target[key])
  Object.assign(target, source)
}

function normalizeTreeOptions(options?: TreeOption[]): TreeOption[] {
  return (options || []).map((item) => {
    const children = normalizeTreeOptions(item.children as TreeOption[] | undefined)
    return {
      ...item,
      key: item.key ?? item.value ?? '',
      label: item.label || '-',
      ...(children.length ? { children } : {}),
    }
  })
}

async function openProjectModal(uid = '') {
  projectModalVisible.value = true
  assignObject(projectForm as Record<string, unknown>, {})
  const data = await fetchProjectForm(uid)
  assignObject(projectForm as Record<string, unknown>, data as Record<string, unknown>)
}

async function openProjectGroupModal(uid = '') {
  projectGroupModalVisible.value = true
  assignObject(projectGroupForm as Record<string, unknown>, {})
  const data = await fetchProjectGroupForm(uid)
  assignObject(projectGroupForm as Record<string, unknown>, data as Record<string, unknown>)
}

async function submitProject() {
  await projectFormRef.value?.validate()
  submitting.value = true
  try {
    await saveProject(projectForm)
    projectModalVisible.value = false
    emit('refresh')
  } finally {
    submitting.value = false
  }
}

async function submitProjectGroup() {
  await projectGroupFormRef.value?.validate()
  submitting.value = true
  try {
    await saveProjectGroup(projectGroupForm)
    projectGroupModalVisible.value = false
    emit('refresh')
  } finally {
    submitting.value = false
  }
}

async function removeProject(uid: string) {
  if (!uid) return
  submitting.value = true
  try {
    await deleteProject(uid)
    if (uid === selectedProjectUid.value) {
      projectStore.selectProject('', '', false)
    }
    emit('refresh')
  } finally {
    submitting.value = false
  }
}

async function removeProjectGroup(uid: string) {
  if (!uid) return
  submitting.value = true
  try {
    await deleteProjectGroup(uid)
    emit('refresh')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <NModal
    v-model:show="show"
    preset="card"
    class="max-w-[1180px]"
    title="项目管理"
    :mask-closable="false"
  >
    <NDataTable
      :columns="columns"
      :data="flatData"
      :row-key="(row) => row.value || ''"
      :max-height="560"
      default-expand-all
      :bordered="false"
    />
  </NModal>

  <NModal
    v-model:show="projectGroupModalVisible"
    preset="card"
    class="max-w-[640px]"
    :title="projectGroupModalTitle"
    :mask-closable="false"
  >
    <NForm
      ref="projectGroupFormRef"
      :model="projectGroupForm"
      :rules="projectGroupRules"
      label-placement="top"
    >
      <NFormItem
        label="上级分组"
        path="parentUid"
      >
        <NTreeSelect
          v-model:value="projectGroupForm.parentUid"
          :options="normalizeTreeOptions(projectGroupForm.treeOptions)"
          key-field="value"
          label-field="label"
          clearable
          default-expand-all
        />
      </NFormItem>
      <NFormItem
        label="分组名称"
        path="name"
      >
        <NInput
          v-model:value="projectGroupForm.name"
          clearable
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <div class="flex justify-end gap-2">
        <NButton @click="projectGroupModalVisible = false">取消</NButton>
        <NButton
          type="primary"
          :loading="submitting"
          @click="submitProjectGroup"
        >
          确定
        </NButton>
      </div>
    </template>
  </NModal>

  <NModal
    v-model:show="projectModalVisible"
    preset="card"
    class="max-w-[720px]"
    :title="projectModalTitle"
    :mask-closable="false"
  >
    <NForm
      ref="projectFormRef"
      :model="projectForm"
      :rules="projectRules"
      label-placement="top"
    >
      <NFormItem
        label="所属分组"
        path="groupUid"
      >
        <NTreeSelect
          v-model:value="projectForm.groupUid"
          :options="normalizeTreeOptions(projectForm.groupTreeOptions)"
          key-field="value"
          label-field="label"
          clearable
          default-expand-all
        />
      </NFormItem>
      <NFormItem
        label="项目名称"
        path="name"
      >
        <NInput
          v-model:value="projectForm.name"
          clearable
        />
      </NFormItem>
      <div class="grid gap-3 md:grid-cols-2">
        <NFormItem label="设计方量">
          <NInputNumber
            v-model:value="projectForm.designCapacity"
            class="w-full"
            :min="0"
          />
        </NFormItem>
        <NFormItem label="处理工艺">
          <NInput
            v-model:value="projectForm.treatmentProcess"
            clearable
          />
        </NFormItem>
        <NFormItem label="建设日期">
          <NInput
            v-model:value="projectForm.constructionDate"
            clearable
          />
        </NFormItem>
        <NFormItem label="投运日期">
          <NInput
            v-model:value="projectForm.operationDate"
            clearable
          />
        </NFormItem>
        <NFormItem label="经度">
          <NInput
            v-model:value="projectForm.longitude"
            clearable
          />
        </NFormItem>
        <NFormItem label="纬度">
          <NInput
            v-model:value="projectForm.latitude"
            clearable
          />
        </NFormItem>
      </div>
      <NFormItem label="项目地址">
        <NInput
          v-model:value="projectForm.address"
          clearable
        />
      </NFormItem>
      <NFormItem label="备注">
        <NInput
          v-model:value="projectForm.remark"
          clearable
          type="textarea"
        />
      </NFormItem>
      <NFormItem label="权限分组">
        <NSelect
          v-model:value="projectForm.permissionUidList"
          multiple
          clearable
          :options="projectForm.permissionOptions"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <div class="flex justify-end gap-2">
        <NButton @click="projectModalVisible = false">取消</NButton>
        <NButton
          type="primary"
          :loading="submitting"
          @click="submitProject"
        >
          确定
        </NButton>
      </div>
    </template>
  </NModal>
</template>
