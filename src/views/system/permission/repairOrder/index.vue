<script setup lang="tsx">
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NPagination,
  NPopconfirm,
  NSpace,
  NTag,
  NTransfer,
  NTree,
  useMessage,
} from 'naive-ui'
import { computed, onMounted, reactive, ref } from 'vue'

import {
  deleteRepairWorkOrderPermissionTemplate,
  fetchRepairWorkOrderPermissionProjectTree,
  fetchRepairWorkOrderPermissionTemplateForm,
  fetchRepairWorkOrderPermissionTemplates,
  saveRepairWorkOrderPermissionTemplate,
  updateRepairWorkOrderPermissionProjects,
  type RepairWorkOrderPermissionProjectQuery,
  type RepairWorkOrderPermissionProjectTreeNode,
  type RepairWorkOrderPermissionTemplate,
  type RepairWorkOrderPermissionTemplateForm,
  type RepairWorkOrderPermissionTemplateQuery,
} from '@/api'
import type { PageVo } from '@/api/systemUser'

import type {
  DataTableColumns,
  FormInst,
  FormRules,
  PaginationProps,
  TransferOption,
  TreeOption,
} from 'naive-ui'

defineOptions({
  name: 'SystemPermissionRepairOrder',
})

const message = useMessage()

const templateFormRef = ref<FormInst | null>(null)

const tableLoading = ref(false)
const projectLoading = ref(false)
const templateFormLoading = ref(false)
const submitting = ref(false)
const templateModalVisible = ref(false)
const transferModalVisible = ref(false)
const projectModalVisible = ref(false)

const query = reactive<RepairWorkOrderPermissionTemplateQuery>({
  currentPage: 1,
  pageSize: 20,
  name: '',
})

const projectQuery = reactive<RepairWorkOrderPermissionProjectQuery>({
  currentPage: 1,
  pageSize: 50,
  name: '',
  repairPermissionUid: '',
})

const pageData = reactive<PageVo<RepairWorkOrderPermissionTemplate>>({
  count: 0,
  currentPage: 1,
  extraData: {},
  list: [],
  pageSize: 20,
})

const templateForm = reactive<RepairWorkOrderPermissionTemplateForm>(emptyTemplateForm())
const projectTreeData = ref<TreeOption[]>([])
const projectCheckedKeys = ref<Array<string | number>>([])

const templateRules: FormRules = {
  name: [{ required: true, message: '请输入模板名称', trigger: ['input', 'blur'] }],
}

const pagination = reactive<PaginationProps>({
  itemCount: 0,
  onUpdatePage: (page) => {
    pagination.page = page
    query.currentPage = page
    loadTemplates()
  },
  onUpdatePageSize: (pageSize) => {
    pagination.pageSize = pageSize
    pagination.page = 1
    query.pageSize = pageSize
    query.currentPage = 1
    loadTemplates()
  },
  page: 1,
  pageSize: 20,
  pageSizes: [10, 20, 50, 100],
  prefix: ({ itemCount }) => (itemCount ? `共 ${itemCount} 条` : null),
  showQuickJumpDropdown: true,
  showQuickJumper: true,
  showSizePicker: true,
})

const transferOptions = computed<TransferOption[]>(() =>
  (templateForm.userOptions || [])
    .filter((option) => option.value)
    .map((option) => ({
      label: String(option.label || option.value || ''),
      value: String(option.value || ''),
    })),
)

const selectedManagerCount = computed(() => (templateForm.selectUserUidList || []).length)
const selectedTransferCount = computed(() => (templateForm.selectTransferUserUidList || []).length)
const selectedProjectCount = computed(() => projectCheckedKeys.value.length)

const columns: DataTableColumns<RepairWorkOrderPermissionTemplate> = [
  {
    key: 'name',
    title: '模板名称',
    minWidth: 220,
    render: (row) => row.name || '-',
  },
  {
    key: 'createTime',
    title: '创建时间',
    width: 180,
  },
  {
    key: 'updateTime',
    title: '更新时间',
    width: 180,
  },
  {
    key: 'actions',
    title: '操作',
    width: 280,
    fixed: 'right',
    render: (row) => (
      <div class='flex justify-end gap-2'>
        <NButton
          text
          type='primary'
          onClick={() => openTemplateModal(row.uid || undefined)}
        >
          编辑
        </NButton>
        <NButton
          text
          type='info'
          onClick={() => openProjectModal(row.uid || undefined)}
        >
          配置项目
        </NButton>
        <NButton
          text
          type='warning'
          onClick={() => openTransferModal(row.uid || undefined)}
        >
          配置转交人
        </NButton>
        <NPopconfirm onPositiveClick={() => removeTemplate(row.uid || undefined)}>
          {{
            default: () => '确定删除该模板吗？',
            trigger: () => (
              <NButton
                text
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

function emptyTemplateForm(): RepairWorkOrderPermissionTemplateForm {
  return {
    name: '',
    selectProjectUidList: [],
    selectTransferUserUidList: [],
    selectUserUidList: [],
    uid: null,
    userOptions: [],
  }
}

function resetTemplateForm() {
  Object.assign(templateForm, emptyTemplateForm())
}

function normalizeProjectTree(
  nodes: RepairWorkOrderPermissionProjectTreeNode[] = [],
): { checkedKeys: Array<string | number>; tree: TreeOption[] } {
  const checkedKeys: Array<string | number> = []

  const tree = nodes
    .filter((node) => node.value || node.label)
    .map<TreeOption>((node) => {
      const key = node.value || node.key || node.label || ''
      const children = normalizeProjectTree(node.children || [])
      if (node.checked && !node.group) {
        checkedKeys.push(key)
      }
      checkedKeys.push(...children.checkedKeys)
      return {
        checkboxDisabled: Boolean(node.group),
        children: children.tree,
        disabled: false,
        key,
        label: node.label || key,
      } as TreeOption
    })

  return {
    checkedKeys: Array.from(new Set(checkedKeys)),
    tree,
  }
}

async function loadTemplates() {
  tableLoading.value = true
  try {
    const data = await fetchRepairWorkOrderPermissionTemplates(query)
    Object.assign(pageData, data)
    pagination.page = data.currentPage
    pagination.pageSize = data.pageSize
    pagination.itemCount = data.count
  } finally {
    tableLoading.value = false
  }
}

async function loadTemplateForm(uid?: string | null) {
  templateFormLoading.value = true
  try {
    const data = await fetchRepairWorkOrderPermissionTemplateForm(uid)
    Object.assign(templateForm, emptyTemplateForm(), data)
  } finally {
    templateFormLoading.value = false
  }
}

async function loadProjectTree(uid?: string | null) {
  if (!uid) {
    projectTreeData.value = []
    projectCheckedKeys.value = []
    return
  }

  projectLoading.value = true
  try {
    const data = await fetchRepairWorkOrderPermissionProjectTree({
      ...projectQuery,
      repairPermissionUid: uid,
    })
    const normalized = normalizeProjectTree(data)
    projectTreeData.value = normalized.tree
    projectCheckedKeys.value = normalized.checkedKeys
  } finally {
    projectLoading.value = false
  }
}

function searchTemplates() {
  query.currentPage = 1
  loadTemplates()
}

function resetTemplates() {
  query.currentPage = 1
  query.pageSize = 20
  query.name = ''
  loadTemplates()
}

function searchProjects() {
  loadProjectTree(templateForm.uid || undefined)
}

function resetProjects() {
  projectQuery.currentPage = 1
  projectQuery.pageSize = 50
  projectQuery.name = ''
  loadProjectTree(templateForm.uid || undefined)
}

async function openTemplateModal(uid?: string | null) {
  templateModalVisible.value = true
  resetTemplateForm()
  await loadTemplateForm(uid)
}

async function openTransferModal(uid?: string | null) {
  transferModalVisible.value = true
  resetTemplateForm()
  await loadTemplateForm(uid)
}

async function openProjectModal(uid?: string | null) {
  projectModalVisible.value = true
  resetTemplateForm()
  projectTreeData.value = []
  projectCheckedKeys.value = []
  await loadTemplateForm(uid)
  projectQuery.repairPermissionUid = String(templateForm.uid || uid || '')
  await loadProjectTree(uid)
}

async function submitTemplate() {
  await templateFormRef.value?.validate()
  if (submitting.value) return

  submitting.value = true
  try {
    await saveRepairWorkOrderPermissionTemplate(templateForm)
    message.success(templateForm.uid ? '模板已更新' : '模板已创建')
    templateModalVisible.value = false
    await loadTemplates()
  } finally {
    submitting.value = false
  }
}

async function submitTransfer() {
  if (submitting.value) return

  submitting.value = true
  try {
    await saveRepairWorkOrderPermissionTemplate(templateForm)
    message.success('转交人配置已更新')
    transferModalVisible.value = false
    await loadTemplates()
  } finally {
    submitting.value = false
  }
}

async function submitProjects() {
  if (submitting.value) return

  submitting.value = true
  try {
    await updateRepairWorkOrderPermissionProjects({
      ...templateForm,
      selectProjectUidList: projectCheckedKeys.value.map((key) => String(key)),
    })
    message.success('项目权限已更新')
    projectModalVisible.value = false
  } finally {
    submitting.value = false
  }
}

async function removeTemplate(uid?: string | null) {
  if (!uid) return
  await deleteRepairWorkOrderPermissionTemplate(uid)
  message.success('模板已删除')
  await loadTemplates()
}

onMounted(() => {
  loadTemplates()
})
</script>

<template>
  <div class="repair-order-permission-page">
    <NCard
      :bordered="false"
      class="repair-order-permission-card"
    >
      <template #header>
        <div class="repair-order-permission-header">
          <div>
            <h2 class="repair-order-permission-title">工单权限</h2>
            <p class="repair-order-permission-subtitle">维护负责人模板、项目授权范围和内部转交白名单。</p>
          </div>
          <NButton
            type="primary"
            @click="openTemplateModal()"
          >
            新增模板
          </NButton>
        </div>
      </template>

      <div class="repair-order-permission-toolbar">
        <NInput
          v-model:value="query.name"
          clearable
          placeholder="搜索模板名称"
          @keyup.enter="searchTemplates"
        />
        <NSpace>
          <NButton
            secondary
            type="primary"
            @click="searchTemplates"
          >
            搜索
          </NButton>
          <NButton @click="resetTemplates">
            重置
          </NButton>
        </NSpace>
      </div>

      <NDataTable
        :bordered="false"
        :columns="columns"
        :data="pageData.list"
        :loading="tableLoading"
        :pagination="false"
        remote
        size="small"
      />

      <div class="repair-order-permission-footer">
        <NPagination
          v-model:page="pagination.page"
          v-model:page-size="pagination.pageSize"
          :item-count="pagination.itemCount"
          :page-sizes="pagination.pageSizes"
          show-quick-jumper
          show-size-picker
          @update:page="pagination.onUpdatePage"
          @update:page-size="pagination.onUpdatePageSize"
        />
      </div>
    </NCard>

    <NModal
      v-model:show="templateModalVisible"
      preset="card"
      class="repair-order-permission-modal"
      title="模板权限"
      :mask-closable="false"
    >
      <NForm
        ref="templateFormRef"
        :model="templateForm"
        :rules="templateRules"
        label-placement="top"
      >
        <NFormItem
          label="模板名称"
          path="name"
        >
          <NInput
            v-model:value="templateForm.name"
            placeholder="请输入模板名称"
          />
        </NFormItem>
        <NFormItem label="负责人配置">
          <div class="repair-order-permission-field">
            <div class="repair-order-permission-field-meta">
              <NTag
                size="small"
                type="info"
                :bordered="false"
              >
                已选 {{ selectedManagerCount }} 人
              </NTag>
            </div>
            <NTransfer
              v-model:value="templateForm.selectUserUidList"
              :options="transferOptions"
              class="repair-order-permission-transfer"
              filterable
              source-filter-placeholder="搜索负责人"
              target-filter-placeholder="搜索已选负责人"
            />
          </div>
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="repair-order-permission-modal-footer">
          <NButton @click="templateModalVisible = false">取消</NButton>
          <NButton
            type="primary"
            :loading="submitting"
            @click="submitTemplate"
          >
            确定
          </NButton>
        </div>
      </template>
    </NModal>

    <NModal
      v-model:show="transferModalVisible"
      preset="card"
      class="repair-order-permission-modal"
      title="转交人配置"
      :mask-closable="false"
    >
      <NForm
        :model="templateForm"
        label-placement="top"
      >
        <NFormItem label="模板名称">
          <NInput
            :value="templateForm.name || ''"
            disabled
          />
        </NFormItem>
        <NAlert
          type="info"
          :show-icon="false"
          class="repair-order-permission-alert"
        >
          内部转交仅会从这里配置的用户中选择，同时仍受当前项目负责人的权限范围限制。
        </NAlert>
        <NFormItem label="允许转交人">
          <div class="repair-order-permission-field">
            <div class="repair-order-permission-field-meta">
              <NTag
                size="small"
                type="warning"
                :bordered="false"
              >
                已选 {{ selectedTransferCount }} 人
              </NTag>
            </div>
            <NTransfer
              v-model:value="templateForm.selectTransferUserUidList"
              :options="transferOptions"
              class="repair-order-permission-transfer"
              filterable
              source-filter-placeholder="搜索可转交用户"
              target-filter-placeholder="搜索已选转交用户"
            />
          </div>
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="repair-order-permission-modal-footer">
          <NButton @click="transferModalVisible = false">取消</NButton>
          <NButton
            type="primary"
            :loading="submitting"
            @click="submitTransfer"
          >
            确定
          </NButton>
        </div>
      </template>
    </NModal>

    <NModal
      v-model:show="projectModalVisible"
      preset="card"
      class="repair-order-permission-project-modal"
      title="配置项目"
      :mask-closable="false"
    >
      <div class="repair-order-permission-project-shell">
        <div class="repair-order-permission-project-toolbar">
          <NInput
            v-model:value="projectQuery.name"
            clearable
            placeholder="搜索项目名称"
            @keyup.enter="searchProjects"
          />
          <NSpace>
            <NButton
              secondary
              type="primary"
              @click="searchProjects"
            >
              搜索
            </NButton>
            <NButton @click="resetProjects">
              重置
            </NButton>
          </NSpace>
        </div>

        <div class="repair-order-permission-project-summary">
          <span>模板：{{ templateForm.name || '-' }}</span>
          <NTag
            size="small"
            type="success"
            :bordered="false"
          >
            已选 {{ selectedProjectCount }} 个项目
          </NTag>
        </div>

        <div class="repair-order-permission-project-tree">
          <div
            v-if="projectLoading"
            class="repair-order-permission-project-empty"
          >
            <span>加载中...</span>
          </div>
          <NTree
            v-else-if="projectTreeData.length"
            :data="projectTreeData"
            :checked-keys="projectCheckedKeys"
            block-line
            cascade
            checkable
            check-strategy="child"
            default-expand-all
            @update:checked-keys="(keys) => (projectCheckedKeys = keys)"
          />
          <div
            v-else
            class="repair-order-permission-project-empty"
          >
            <span>暂无可配置项目</span>
          </div>
        </div>
      </div>
      <template #footer>
        <div class="repair-order-permission-modal-footer">
          <NButton @click="projectModalVisible = false">取消</NButton>
          <NButton
            type="primary"
            :loading="submitting"
            @click="submitProjects"
          >
            确定
          </NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.repair-order-permission-page {
  height: 100%;
  padding: 16px;
}

.repair-order-permission-card {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.repair-order-permission-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.repair-order-permission-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
}

.repair-order-permission-subtitle {
  margin: 6px 0 0;
  color: rgb(var(--n-text-color-3));
  font-size: 13px;
}

.repair-order-permission-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}

.repair-order-permission-footer {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

.repair-order-permission-modal {
  width: min(960px, 92vw);
}

.repair-order-permission-project-modal {
  width: min(1080px, 94vw);
}

.repair-order-permission-modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

.repair-order-permission-field {
  width: 100%;
}

.repair-order-permission-field-meta {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 8px;
}

.repair-order-permission-transfer {
  width: 100%;
  height: 420px;
}

.repair-order-permission-alert {
  margin-bottom: 16px;
}

.repair-order-permission-project-shell {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: 560px;
}

.repair-order-permission-project-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.repair-order-permission-project-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  color: rgb(var(--n-text-color-2));
  font-size: 13px;
}

.repair-order-permission-project-tree {
  flex: 1;
  min-height: 0;
  overflow: auto;
  border: 1px solid rgb(var(--n-border-color));
  border-radius: 8px;
  padding: 12px;
}

.repair-order-permission-project-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 240px;
  color: rgb(var(--n-text-color-3));
}

@media (max-width: 960px) {
  .repair-order-permission-toolbar,
  .repair-order-permission-project-toolbar,
  .repair-order-permission-header,
  .repair-order-permission-project-summary {
    flex-direction: column;
    align-items: stretch;
  }
}
</style>
