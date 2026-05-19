<script setup lang="ts">
import { Icon } from '@iconify/vue'
import {
  NButton,
  NDropdown,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NSelect,
  NTreeSelect,
} from 'naive-ui'
import { computed, reactive, ref } from 'vue'

import { fetchGatewayForm, fetchGatewayGroupForm, saveGateway, saveGatewayGroup } from '@/api'
import type { GatewayForm, GatewayGroupForm } from '@/api'
import type { DropdownOption, FormInst, FormRules, TreeOption } from 'naive-ui'

defineOptions({
  name: 'GatewayTreeActions',
})

const props = withDefaults(defineProps<{
  showManage?: boolean
}>(), {
  showManage: false,
})

const emit = defineEmits<{
  manage: []
  saved: []
}>()

const gatewayModalVisible = ref(false)
const gatewayGroupModalVisible = ref(false)
const submitting = ref(false)
const gatewayFormRef = ref<FormInst | null>(null)
const gatewayGroupFormRef = ref<FormInst | null>(null)
const gatewayForm = reactive<GatewayForm>({
  groupOptions: [],
  permissionOptions: [],
  permissionUidList: [],
})
const gatewayGroupForm = reactive<GatewayGroupForm>({
  treeData: [],
})

const gatewayRules: FormRules = {
  groupUid: [{ required: true, message: '请选择分组', trigger: ['change'] }],
  name: [{ required: true, message: '请输入网关名称', trigger: ['input', 'blur'] }],
  sn: [{ required: true, message: '请输入网关 SN 码', trigger: ['input', 'blur'] }],
}

const gatewayGroupRules: FormRules = {
  name: [{ required: true, message: '请输入分组名称', trigger: ['input', 'blur'] }],
}

const gatewayModalTitle = computed(() => (gatewayForm.uid ? '编辑网关' : '新增网关'))
const gatewayGroupModalTitle = computed(() => (gatewayGroupForm.uid ? '编辑分组' : '新增分组'))
const operateOptions = computed<DropdownOption[]>(() => {
  const base: DropdownOption[] = [
    { label: '新增网关', key: 'addGateway' },
    { label: '新增分组', key: 'addGroup' },
  ]
  if (props.showManage) {
    base.push({ label: '网关管理', key: 'manage' })
  }
  return base
})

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

async function openGatewayModal(uid = '') {
  gatewayModalVisible.value = true
  assignObject(gatewayForm as Record<string, unknown>, { groupOptions: [], permissionOptions: [], permissionUidList: [] })
  const data = await fetchGatewayForm(uid)
  assignObject(gatewayForm as Record<string, unknown>, {
    groupOptions: [],
    permissionOptions: [],
    permissionUidList: [],
    ...data,
  })
}

async function openGatewayGroupModal(uid = '') {
  gatewayGroupModalVisible.value = true
  assignObject(gatewayGroupForm as Record<string, unknown>, { treeData: [] })
  const data = await fetchGatewayGroupForm(uid)
  assignObject(gatewayGroupForm as Record<string, unknown>, {
    treeData: [],
    ...data,
  })
}

function handleOperateSelect(key: string) {
  if (key === 'addGateway') openGatewayModal()
  if (key === 'addGroup') openGatewayGroupModal()
  if (key === 'manage') emit('manage')
}

async function submitGateway() {
  await gatewayFormRef.value?.validate()
  submitting.value = true
  try {
    await saveGateway(gatewayForm)
    gatewayModalVisible.value = false
    emit('saved')
  } finally {
    submitting.value = false
  }
}

async function submitGatewayGroup() {
  await gatewayGroupFormRef.value?.validate()
  submitting.value = true
  try {
    await saveGatewayGroup(gatewayGroupForm)
    gatewayGroupModalVisible.value = false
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
      title="网关操作"
    >
      <template #icon>
        <Icon icon="ph:dots-three-outline" />
      </template>
    </NButton>
  </NDropdown>

  <NModal
    v-model:show="gatewayGroupModalVisible"
    preset="card"
    class="max-w-[640px]"
    :title="gatewayGroupModalTitle"
    :mask-closable="false"
  >
    <NForm
      ref="gatewayGroupFormRef"
      :model="gatewayGroupForm"
      :rules="gatewayGroupRules"
      label-placement="top"
    >
      <NFormItem
        path="parentUid"
        label="上级分组"
      >
        <NTreeSelect
          v-model:value="gatewayGroupForm.parentUid"
          :options="normalizeTreeOptions(gatewayGroupForm.treeData)"
          key-field="value"
          label-field="label"
          clearable
          default-expand-all
        />
      </NFormItem>
      <NFormItem
        path="name"
        label="分组名称"
      >
        <NInput
          v-model:value="gatewayGroupForm.name"
          clearable
          placeholder="请输入分组名称"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <div class="flex justify-end gap-2">
        <NButton @click="gatewayGroupModalVisible = false">
          取消
        </NButton>
        <NButton
          type="primary"
          :loading="submitting"
          @click="submitGatewayGroup"
        >
          确定
        </NButton>
      </div>
    </template>
  </NModal>

  <NModal
    v-model:show="gatewayModalVisible"
    preset="card"
    class="max-w-[720px]"
    :title="gatewayModalTitle"
    :mask-closable="false"
  >
    <NForm
      ref="gatewayFormRef"
      :model="gatewayForm"
      :rules="gatewayRules"
      label-placement="top"
    >
      <NFormItem
        label="分组"
        path="groupUid"
      >
        <NTreeSelect
          v-model:value="gatewayForm.groupUid"
          :options="normalizeTreeOptions(gatewayForm.groupOptions)"
          key-field="value"
          label-field="label"
          clearable
          default-expand-all
        />
      </NFormItem>
      <NFormItem
        label="名称"
        path="name"
      >
        <NInput
          v-model:value="gatewayForm.name"
          clearable
          placeholder="请输入网关名称"
        />
      </NFormItem>
      <NFormItem
        label="SN码"
        path="sn"
      >
        <NInput
          v-model:value="gatewayForm.sn"
          clearable
          placeholder="请输入网关 SN 码"
        />
      </NFormItem>
      <NFormItem label="权限分组">
        <NSelect
          v-model:value="gatewayForm.permissionUidList"
          multiple
          clearable
          :options="gatewayForm.permissionOptions"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <div class="flex justify-end gap-2">
        <NButton @click="gatewayModalVisible = false">
          取消
        </NButton>
        <NButton
          type="primary"
          :loading="submitting"
          @click="submitGateway"
        >
          确定
        </NButton>
      </div>
    </template>
  </NModal>
</template>
