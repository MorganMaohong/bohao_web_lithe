<script setup lang="ts">
import { Icon } from '@iconify/vue'
import {
  NButton,
  NDropdown,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NSelect,
  NTreeSelect,
} from 'naive-ui'
import { computed, reactive, ref } from 'vue'

import { fetchProjectForm, fetchProjectGroupForm, saveProject, saveProjectGroup } from '@/api'
import type { ProjectForm, ProjectGroupForm } from '@/api'
import type { DropdownOption, FormInst, FormRules, TreeOption } from 'naive-ui'

defineOptions({
  name: 'ProjectTreeActions',
})

const emit = defineEmits<{
  manage: []
  saved: []
}>()

const projectModalVisible = ref(false)
const projectGroupModalVisible = ref(false)
const submitting = ref(false)
const projectFormRef = ref<FormInst | null>(null)
const projectGroupFormRef = ref<FormInst | null>(null)
const projectForm = reactive<ProjectForm>({})
const projectGroupForm = reactive<ProjectGroupForm>({})

const projectModalTitle = computed(() => (projectForm.uid ? '项目信息' : '新增项目'))
const projectGroupModalTitle = computed(() => (projectGroupForm.uid ? '项目组信息' : '新增分组'))
const operateOptions: DropdownOption[] = [
  { label: '新增项目', key: 'addProject' },
  { label: '新增分组', key: 'addGroup' },
  { label: '项目管理', key: 'manage' },
]

const projectRules: FormRules = {
  groupUid: [{ required: true, message: '请选择分组', trigger: ['change'] }],
  name: [{ required: true, message: '请输入项目名称', trigger: ['input', 'blur'] }],
}

const projectGroupRules: FormRules = {
  name: [{ required: true, message: '请输入分组名称', trigger: ['input', 'blur'] }],
}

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

function handleOperateSelect(key: string) {
  if (key === 'addProject') openProjectModal()
  if (key === 'addGroup') openProjectGroupModal()
  if (key === 'manage') emit('manage')
}

async function submitProject() {
  await projectFormRef.value?.validate()
  submitting.value = true
  try {
    await saveProject(projectForm)
    projectModalVisible.value = false
    emit('saved')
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
    emit('saved')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <NDropdown
    trigger="click"
    :options="operateOptions"
    @select="handleOperateSelect"
  >
    <NButton
      secondary
      type="primary"
      title="项目操作"
    >
      <template #icon>
        <Icon icon="ph:dots-three-outline" />
      </template>
    </NButton>
  </NDropdown>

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
          placeholder="请输入分组名称"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <div class="flex justify-end gap-2">
        <NButton @click="projectGroupModalVisible = false">
          取消
        </NButton>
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
          placeholder="请输入项目名称"
        />
      </NFormItem>
      <div class="grid gap-3 md:grid-cols-2">
        <NFormItem label="设计方量">
          <NInputNumber
            v-model:value="projectForm.designCapacity"
            class="w-full"
            :min="0"
            placeholder="m³/d"
          />
        </NFormItem>
        <NFormItem label="处理工艺">
          <NInput
            v-model:value="projectForm.treatmentProcess"
            clearable
            placeholder="如 A/O、A2/O、MBR"
          />
        </NFormItem>
        <NFormItem label="建设日期">
          <NInput
            v-model:value="projectForm.constructionDate"
            clearable
            placeholder="yyyy-MM-dd HH:mm:ss"
          />
        </NFormItem>
        <NFormItem label="投运日期">
          <NInput
            v-model:value="projectForm.operationDate"
            clearable
            placeholder="yyyy-MM-dd HH:mm:ss"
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
          placeholder="请输入项目地址"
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
        <NButton @click="projectModalVisible = false">
          取消
        </NButton>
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
