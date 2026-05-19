<script setup lang="tsx">
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NInputGroup,
  NInputGroupLabel,
  NPopconfirm,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  NTreeSelect,
  useMessage,
} from 'naive-ui'
import { computed, nextTick, onMounted, reactive, ref, useTemplateRef } from 'vue'

import {
  MenuTypeDictionary,
  MenuVersionTypeDictionary,
  MineMenuTypeDictionary,
  deleteSystemMenu,
  fetchSystemMenuForm,
  fetchSystemMenus,
  saveSystemMenu,
  updateSystemMenuSort,
  type MenuForm,
  type MenuQueryForm,
  type MenuTreeVo,
} from '@/api/systemMenu'
import type { OptionVo } from '@/api/systemUser'
import IconSelector from '@/components/IconSelector.vue'
import SvgIcon from '@/components/SvgIcon.vue'
import { useComponentModifier } from '@/composables'

import type { DataTableColumns, FormInst, FormRules } from 'naive-ui'

defineOptions({
  name: 'SystemMenu',
})

type TreeOption = OptionVo & {
  children?: TreeOption[]
  label: string
  value: string
}

const message = useMessage()
const { getPopconfirmModifier } = useComponentModifier()
const formRef = useTemplateRef<FormInst>('formRef')

const rows = ref<MenuTreeVo[]>([])
const loading = ref(false)
const formLoading = ref(false)
const submitting = ref(false)
const drawerVisible = ref(false)
const dragUid = ref<string | null>(null)
const dragOverUid = ref<string | null>(null)
const expandedRowKeys = ref<string[]>([])
const form = reactive<MenuForm>(emptyForm())

const treeRows = computed(() => buildTree(rows.value))
const drawerTitle = computed(() => (form.uid ? '编辑菜单' : '新增菜单'))
const isWeb = computed(() => form.version === MenuVersionTypeDictionary.WEB)
const isMine = computed(() => form.version === MenuVersionTypeDictionary.MINE)
const isCatalog = computed(() => form.type === MenuTypeDictionary.CATALOG)
const isPage = computed(() => form.type === MenuTypeDictionary.PAGE)
const isButton = computed(() => form.type === MenuTypeDictionary.BUTTON)
const isLink = computed(() => form.type === MenuTypeDictionary.LINK)
const isMineTab = computed(() => form.type === MineMenuTypeDictionary.TAB)
const isMineMenus = computed(() => form.type === MineMenuTypeDictionary.MENUS)

const rules = computed<FormRules>(() => {
  const nextRules: FormRules = {
    title: [{ required: true, message: '请输入标题', trigger: ['input', 'blur'] }],
  }

  if (isWeb.value && (isCatalog.value || isPage.value)) {
    nextRules.name = [{ required: true, message: '请输入名称', trigger: ['input', 'blur'] }]
    nextRules.path = [{ required: true, message: '请输入路由', trigger: ['input', 'blur'] }]
    nextRules.systemType = [{ required: true, message: '请选择系统类型', trigger: ['change'] }]
  }

  if (isWeb.value && isCatalog.value) {
    nextRules.redirect = [{ required: true, message: '请输入重定向路由', trigger: ['input', 'blur'] }]
    nextRules.icon = [{ required: true, message: '请输入图标', trigger: ['input', 'blur'] }]
  }

  if (isWeb.value && isPage.value) {
    nextRules.parentUid = [{ required: true, message: '请选择上级目录/菜单', trigger: ['change'] }]
    nextRules.component = [{ required: true, message: '请输入组件地址', trigger: ['input', 'blur'] }]
    if (form.multiLevel) {
      nextRules.redirect = [{ required: true, message: '请输入重定向路由', trigger: ['input', 'blur'] }]
    }
  }

  if (isWeb.value && isLink.value) {
    nextRules.link = [{ required: true, message: '请输入链接', trigger: ['input', 'blur'] }]
  }

  if (isMine.value) {
    nextRules.path = [{ required: true, message: '请输入路径', trigger: ['input', 'blur'] }]
    if (isMineMenus.value) {
      nextRules.parentUid = [{ required: true, message: '请选择上级Tab', trigger: ['change'] }]
      nextRules.icon = [{ required: true, message: '请输入图标路径', trigger: ['input', 'blur'] }]
    }
    if (isMineTab.value) {
      nextRules.icon = [{ required: true, message: '请输入未选中图标路径', trigger: ['input', 'blur'] }]
      nextRules.selectedIcon = [{ required: true, message: '请输入选中图标路径', trigger: ['input', 'blur'] }]
    }
  }

  return nextRules
})

const columns: DataTableColumns<MenuTreeVo> = [
  {
    key: 'title',
    title: '标题',
    width: 260,
    fixed: 'left',
    render: (row) => (
      <div
        class='flex min-w-0 items-center gap-2'
        style={{ marginLeft: '24px' }}
      >
        <span class='iconify ph--dots-six cursor-grab text-base text-neutral-400' />
        <span class='truncate font-medium text-neutral-900 dark:text-neutral-100'>
          {row.title || '-'}
        </span>
      </div>
    ),
  },
  {
    key: 'icon',
    title: '图标',
    width: 80,
    align: 'center',
    render: (row) =>
      row.icon ? (
        <SvgIcon
          name={row.icon}
          size='18px'
        />
      ) : (
        <span class='text-neutral-400'>-</span>
      ),
  },
  {
    key: 'name',
    title: '名称',
    width: 170,
    ellipsis: {
      tooltip: true,
    },
  },
  {
    key: 'path',
    title: '路由',
    width: 220,
    ellipsis: {
      tooltip: true,
    },
  },
  {
    key: 'redirect',
    title: '重定向路由',
    width: 220,
    ellipsis: {
      tooltip: true,
    },
  },
  {
    key: 'component',
    title: '组件路径',
    width: 240,
    ellipsis: {
      tooltip: true,
    },
  },
  {
    key: 'typeName',
    title: '类型',
    width: 110,
    align: 'center',
    render: (row) => <NTag bordered={false}>{row.typeName || row.type || '-'}</NTag>,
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
            default: () => `确定删除 ${row.title || '该菜单'} 吗？`,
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

function emptyForm(): MenuForm {
  return {
    component: '',
    icon: '',
    link: '',
    linkType: true,
    menuTreeOptions: [],
    multiLevel: false,
    name: '',
    parentUid: '',
    path: '',
    redirect: '',
    selectedIcon: '',
    systemType: '',
    systemTypeOptions: [],
    title: '',
    type: MenuTypeDictionary.CATALOG,
    typeOptions: [],
    version: MenuVersionTypeDictionary.WEB,
    versionOptions: [],
    visible: false,
  }
}

function assignForm(nextForm: MenuForm) {
  Object.keys(form).forEach((key) => delete form[key as keyof MenuForm])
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

function buildTree(list: MenuTreeVo[]) {
  const flat: MenuTreeVo[] = []

  const collect = (items: MenuTreeVo[]) => {
    items.forEach((item) => {
      flat.push({ ...item, children: [] })
      if (item.children?.length) collect(item.children)
    })
  }

  collect(list)

  const map = new Map<string, MenuTreeVo & { children?: MenuTreeVo[] }>()
  const roots: MenuTreeVo[] = []

  flat.forEach((item) => {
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

  const sortBySort = (items: MenuTreeVo[]) => {
    items.sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0))
    items.forEach((item) => item.children?.length && sortBySort(item.children))
  }

  sortBySort(roots)
  return roots
}

function flattenKeys(list: MenuTreeVo[]): string[] {
  return list.flatMap((item) => [
    ...(item.uid ? [item.uid] : []),
    ...(item.children?.length ? flattenKeys(item.children) : []),
  ])
}

function flattenRows(list: MenuTreeVo[]): MenuTreeVo[] {
  return list.flatMap((item) => [item, ...(item.children?.length ? flattenRows(item.children) : [])])
}

function cleanRouteName(value: string) {
  form.name = value.replace(/[^a-zA-Z0-9_-]/g, '')
}

async function loadMenus() {
  loading.value = true
  try {
    const data = await fetchSystemMenus({})
    rows.value = data.menuList || data.list || []
    expandedRowKeys.value = flattenKeys(treeRows.value)
  } finally {
    loading.value = false
  }
}

async function openDrawer(uid?: string, copy = false) {
  drawerVisible.value = true
  formLoading.value = true
  assignForm(emptyForm())
  await nextTick()
  formRef.value?.restoreValidation()

  try {
    const query: MenuQueryForm = uid
      ? { uid }
      : { uid: '', version: MenuVersionTypeDictionary.WEB }
    const nextForm = await fetchSystemMenuForm(query)
    if (copy) {
      nextForm.id = null
      nextForm.uid = ''
    }
    assignForm({
      ...nextForm,
      menuTreeOptions: normalizeOptions(nextForm.menuTreeOptions),
      systemTypeOptions: normalizeOptions(nextForm.systemTypeOptions),
      typeOptions: normalizeOptions(nextForm.typeOptions),
      versionOptions: normalizeOptions(nextForm.versionOptions),
    })
  } finally {
    formLoading.value = false
  }
}

async function updateMenuVersion(value: string) {
  formLoading.value = true
  try {
    const nextForm = await fetchSystemMenuForm({
      uid: form.uid,
      version: value,
    })
    assignForm({
      ...nextForm,
      version: value,
      menuTreeOptions: normalizeOptions(nextForm.menuTreeOptions),
      systemTypeOptions: normalizeOptions(nextForm.systemTypeOptions),
      typeOptions: normalizeOptions(nextForm.typeOptions),
      versionOptions: normalizeOptions(nextForm.versionOptions),
    })
    await nextTick()
    formRef.value?.restoreValidation()
  } finally {
    formLoading.value = false
  }
}

async function submit() {
  await formRef.value?.validate()
  submitting.value = true
  try {
    await saveSystemMenu(form)
    message.success(form.uid ? '菜单已更新' : '菜单已新增')
    drawerVisible.value = false
    await loadMenus()
  } finally {
    submitting.value = false
  }
}

async function handleDelete(row: MenuTreeVo) {
  if (!row.uid) return
  await deleteSystemMenu(row.uid)
  message.success('菜单已删除')
  await loadMenus()
}

async function handleDrop(target: MenuTreeVo) {
  const source = flattenRows(rows.value).find((item) => item.uid === dragUid.value)
  dragOverUid.value = null
  dragUid.value = null

  if (!source?.uid || !target.uid || source.uid === target.uid) return
  if ((source.parentUid || '') !== (target.parentUid || '')) {
    message.warning('仅支持同一上级菜单内排序')
    return
  }

  await updateSystemMenuSort({
    newSort: target.sort,
    newUid: target.uid,
    oldSort: source.sort,
    oldUid: source.uid,
  })
  message.success('菜单排序已更新')
  await loadMenus()
}

function rowProps(row: MenuTreeVo) {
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
  loadMenus()
})
</script>

<template>
  <div class="flex h-full min-h-0 flex-col bg-naive-card">
    <div class="shrink-0 border-b border-naive-border px-4 py-3">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <h1 class="text-lg leading-6 font-semibold text-neutral-900 dark:text-neutral-100">菜单管理</h1>
          <p class="mt-1 text-sm text-neutral-500">维护系统菜单、路由、组件路径和移动端入口</p>
        </div>
        <NButton
          type="primary"
          @click="openDrawer()"
        >
          <template #icon>
            <span class="iconify ph--plus" />
          </template>
          新增菜单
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
        :row-key="(row) => row.uid || row.path || row.title || ''"
        :row-props="rowProps"
        :scroll-x="1920"
      />
    </div>

    <div class="flex shrink-0 items-center justify-between border-t border-naive-border px-4 py-3">
      <div class="text-sm text-neutral-500">同一上级菜单下拖动排序，跨级拖动会被拦截</div>
      <NTag
        :bordered="false"
        type="info"
      >
        {{ rows.length }} 个菜单
      </NTag>
    </div>

    <NDrawer
      v-model:show="drawerVisible"
      :width="820"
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
            <NGrid
              :cols="2"
              :x-gap="16"
              :y-gap="2"
              responsive="screen"
            >
              <NGi
                v-if="!form.uid"
                :span="2"
              >
                <NFormItem label="端类型">
                  <NRadioGroup
                    v-model:value="form.version"
                    @update:value="updateMenuVersion"
                  >
                    <NSpace>
                      <NRadio
                        v-for="item in form.versionOptions"
                        :key="item.value"
                        :value="item.value"
                      >
                        {{ item.label }}
                      </NRadio>
                    </NSpace>
                  </NRadioGroup>
                </NFormItem>
              </NGi>

              <NGi :span="2">
                <NFormItem label="菜单类型">
                  <NRadioGroup v-model:value="form.type">
                    <NSpace>
                      <NRadio
                        v-for="item in form.typeOptions"
                        :key="item.value"
                        :value="item.value"
                      >
                        {{ item.label }}
                      </NRadio>
                    </NSpace>
                  </NRadioGroup>
                </NFormItem>
              </NGi>

              <template v-if="isWeb">
                <NGi :span="2">
                  <NFormItem
                    label="系统类型"
                    path="systemType"
                  >
                    <NSelect
                      v-model:value="form.systemType"
                      :options="form.systemTypeOptions"
                      clearable
                    />
                  </NFormItem>
                </NGi>

                <template v-if="isCatalog">
                  <NGi>
                    <NFormItem
                      label="标题"
                      path="title"
                    >
                      <NInput
                        v-model:value="form.title"
                        clearable
                      />
                    </NFormItem>
                  </NGi>
                  <NGi>
                    <NFormItem
                      label="名称"
                      path="name"
                    >
                      <NInput
                        v-model:value="form.name"
                        clearable
                        @input="cleanRouteName"
                      />
                    </NFormItem>
                  </NGi>
                  <NGi>
                    <NFormItem
                      label="路由"
                      path="path"
                    >
                      <NInput
                        v-model:value="form.path"
                        clearable
                      />
                    </NFormItem>
                  </NGi>
                  <NGi>
                    <NFormItem
                      label="重定向路由"
                      path="redirect"
                    >
                      <NInput
                        v-model:value="form.redirect"
                        clearable
                      />
                    </NFormItem>
                  </NGi>
                  <NGi :span="2">
                    <NFormItem
                      label="图标"
                      path="icon"
                    >
                      <IconSelector v-model="form.icon" />
                    </NFormItem>
                  </NGi>
                </template>

                <template v-if="isPage">
                  <NGi>
                    <NFormItem
                      label="上级目录/菜单"
                      path="parentUid"
                    >
                      <NTreeSelect
                        v-model:value="form.parentUid"
                        :options="form.menuTreeOptions"
                        clearable
                        filterable
                        key-field="value"
                      />
                    </NFormItem>
                  </NGi>
                  <NGi>
                    <NFormItem
                      label="标题"
                      path="title"
                    >
                      <NInput
                        v-model:value="form.title"
                        clearable
                      />
                    </NFormItem>
                  </NGi>
                  <NGi>
                    <NFormItem
                      label="名称"
                      path="name"
                    >
                      <NInput
                        v-model:value="form.name"
                        clearable
                        @input="cleanRouteName"
                      />
                    </NFormItem>
                  </NGi>
                  <NGi>
                    <NFormItem
                      label="组件地址"
                      path="component"
                    >
                      <NInputGroup>
                        <NInputGroupLabel>@/views</NInputGroupLabel>
                        <NInput
                          v-model:value="form.component"
                          clearable
                        />
                        <NInputGroupLabel>/index.vue</NInputGroupLabel>
                      </NInputGroup>
                    </NFormItem>
                  </NGi>
                  <NGi>
                    <NFormItem
                      label="路由"
                      path="path"
                    >
                      <NInput
                        v-model:value="form.path"
                        clearable
                      />
                    </NFormItem>
                  </NGi>
                  <NGi>
                    <NFormItem
                      label="重定向路由"
                      :path="form.multiLevel ? 'redirect' : undefined"
                    >
                      <NInput
                        v-model:value="form.redirect"
                        clearable
                      />
                    </NFormItem>
                  </NGi>
                  <NGi>
                    <NFormItem label="多级菜单">
                      <NRadioGroup v-model:value="form.multiLevel">
                        <NSpace>
                          <NRadio :value="true">是</NRadio>
                          <NRadio :value="false">否</NRadio>
                        </NSpace>
                      </NRadioGroup>
                    </NFormItem>
                  </NGi>
                  <NGi>
                    <NFormItem label="隐藏">
                      <NRadioGroup v-model:value="form.visible">
                        <NSpace>
                          <NRadio :value="true">是</NRadio>
                          <NRadio :value="false">否</NRadio>
                        </NSpace>
                      </NRadioGroup>
                    </NFormItem>
                  </NGi>
                </template>

                <template v-if="isButton">
                  <NGi :span="2">
                    <NFormItem
                      label="名称"
                      path="title"
                    >
                      <NInput
                        v-model:value="form.title"
                        clearable
                      />
                    </NFormItem>
                  </NGi>
                </template>

                <template v-if="isLink">
                  <NGi :span="2">
                    <NFormItem
                      label="标题"
                      path="title"
                    >
                      <NInput
                        v-model:value="form.title"
                        clearable
                        placeholder="请输入标题"
                      />
                    </NFormItem>
                  </NGi>
                  <NGi :span="2">
                    <NFormItem
                      label="链接"
                      path="link"
                    >
                      <NInput
                        v-model:value="form.link"
                        clearable
                        placeholder="请输入链接路径"
                      />
                    </NFormItem>
                  </NGi>
                  <NGi :span="2">
                    <NFormItem label="链接类型">
                      <NRadioGroup v-model:value="form.linkType">
                        <NSpace>
                          <NRadio :value="true">内链</NRadio>
                          <NRadio :value="false">外链</NRadio>
                        </NSpace>
                      </NRadioGroup>
                    </NFormItem>
                  </NGi>
                </template>
              </template>

              <template v-if="isMine">
                <NGi
                  v-if="isMineMenus"
                  :span="2"
                >
                  <NFormItem
                    label="上级Tab"
                    path="parentUid"
                  >
                    <NTreeSelect
                      v-model:value="form.parentUid"
                      :options="form.menuTreeOptions"
                      clearable
                      filterable
                      key-field="value"
                    />
                  </NFormItem>
                </NGi>
                <NGi :span="2">
                  <NFormItem
                    label="标题"
                    path="title"
                  >
                    <NInput
                      v-model:value="form.title"
                      clearable
                    />
                  </NFormItem>
                </NGi>
                <NGi :span="2">
                  <NFormItem
                    label="路径"
                    path="path"
                  >
                    <NInput
                      v-model:value="form.path"
                      clearable
                    />
                  </NFormItem>
                </NGi>
                <template v-if="isMineTab">
                  <NGi>
                    <NFormItem
                      label="未选中图标路径"
                      path="icon"
                    >
                      <NInput v-model:value="form.icon" />
                    </NFormItem>
                  </NGi>
                  <NGi>
                    <NFormItem
                      label="选中图标路径"
                      path="selectedIcon"
                    >
                      <NInput v-model:value="form.selectedIcon" />
                    </NFormItem>
                  </NGi>
                </template>
                <NGi
                  v-if="isMineMenus"
                  :span="2"
                >
                  <NFormItem
                    label="图标路径"
                    path="icon"
                  >
                    <NInput v-model:value="form.icon" />
                  </NFormItem>
                </NGi>
              </template>
            </NGrid>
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
