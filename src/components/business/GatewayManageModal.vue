<script setup lang="ts">
import { Icon } from '@iconify/vue'
import {
  NButton,
  NDataTable,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NTreeSelect,
} from 'naive-ui'
import { computed, h, reactive, ref } from 'vue'

import {
  deleteGateway,
  deleteGatewayGroup,
  fetchGatewayForm,
  fetchGatewayGroupForm,
  saveGateway,
  saveGatewayGroup,
} from '@/api'
import { toRefsGatewayStore, useGatewayStore } from '@/stores/gateway'

import type { GatewayForm, GatewayGroupForm, GatewayTreeOptionVo } from '@/api'
import type { DataTableColumns, FormInst, FormRules, TreeOption } from 'naive-ui'

defineOptions({
  name: 'GatewayManageModal',
})

const show = defineModel<boolean>('show', { default: false })

const props = defineProps<{
  treeData: GatewayTreeOptionVo[]
}>()

const emit = defineEmits<{
  refresh: []
}>()

const gatewayStore = useGatewayStore()
const { selectedGatewayUid } = toRefsGatewayStore()
const submitting = ref(false)
const gatewayModalVisible = ref(false)
const gatewayGroupModalVisible = ref(false)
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

const gatewayModalTitle = computed(() => (gatewayForm.uid ? '编辑网关' : '新增网关'))
const gatewayGroupModalTitle = computed(() => (gatewayGroupForm.uid ? '编辑分组' : '新增分组'))

const gatewayRules: FormRules = {
  groupUid: [{ required: true, message: '请选择分组', trigger: ['change'] }],
  name: [{ required: true, message: '请输入网关名称', trigger: ['input', 'blur'] }],
  sn: [{ required: true, message: '请输入网关 SN 码', trigger: ['input', 'blur'] }],
}

const gatewayGroupRules: FormRules = {
  name: [{ required: true, message: '请输入分组名称', trigger: ['input', 'blur'] }],
}

const manageColumns: DataTableColumns<GatewayTreeOptionVo> = [
  {
    key: 'label',
    title: '名称',
    minWidth: 220,
    render: (row) =>
      h('div', { class: 'flex min-w-0 items-center gap-2' }, [
        h(Icon, {
          icon: row.group ? 'ph:folder-open' : 'ph:hard-drives',
          class: row.group ? 'text-base text-primary' : 'text-base text-neutral-500',
        }),
        h('span', { class: 'truncate font-medium text-neutral-900 dark:text-neutral-100' }, row.label || '-'),
      ]),
  },
  {
    key: 'sn',
    title: 'SN 码',
    width: 190,
    ellipsis: { tooltip: true },
    render: (row) => (row.group ? '-' : row.sn || '-'),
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
            onClick: () => (row.group ? openGatewayGroupModal(row.value || '') : openGatewayModal(row.value || '')),
          },
          { default: () => '编辑' },
        ),
        h(
          NPopconfirm,
          {
            onPositiveClick: () => (row.group ? removeGatewayGroup(row.value || '') : removeGateway(row.value || '')),
          },
          {
            trigger: () =>
              h(
                NButton,
                { size: 'small', secondary: true, type: 'error' },
                { default: () => '删除' },
              ),
            default: () => (row.group ? '确定删除该分组吗？' : '确定删除该网关吗？'),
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

async function submitGateway() {
  await gatewayFormRef.value?.validate()
  submitting.value = true
  try {
    await saveGateway(gatewayForm)
    gatewayModalVisible.value = false
    emit('refresh')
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
    emit('refresh')
  } finally {
    submitting.value = false
  }
}

async function removeGateway(uid: string) {
  if (!uid) return
  await deleteGateway(uid)
  if (uid === selectedGatewayUid.value) {
    gatewayStore.clearGateway()
  }
  emit('refresh')
}

async function removeGatewayGroup(uid: string) {
  if (!uid) return
  await deleteGatewayGroup(uid)
  emit('refresh')
}
</script>

<template>
  <NModal
    v-model:show="show"
    preset="card"
    class="max-w-[1180px]"
    title="网关管理"
    :mask-closable="false"
  >
    <NDataTable
      :columns="manageColumns"
      :data="props.treeData"
      :row-key="(row) => row.value || ''"
      :max-height="560"
      default-expand-all
      :bordered="false"
    />
  </NModal>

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
