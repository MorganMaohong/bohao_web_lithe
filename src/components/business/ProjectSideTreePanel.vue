<script setup lang="ts">
import type { TreeOption } from 'naive-ui'
import { Icon } from '@iconify/vue'
import { computed, h, onMounted, reactive, ref } from 'vue'

import { fetchProjectTree } from '@/api'
import type { ProjectTreeOption } from '@/api'
import { toRefsProjectStore, useProjectStore } from '@/stores'

import ProjectManageModal from './ProjectManageModal.vue'
import ProjectTreeActions from './ProjectTreeActions.vue'
import SideTreePanel from './SideTreePanel.vue'

defineOptions({
  name: 'ProjectSideTreePanel',
})

const props = withDefaults(
  defineProps<{
    dark?: boolean
    placeholder?: string
  }>(),
  {
    dark: false,
    placeholder: '请输入名称/SN/卡号',
  },
)

const emit = defineEmits<{
  loaded: [treeData: ProjectTreeOption[]]
  selected: [option: ProjectTreeOption]
}>()

const projectStore = useProjectStore()
const { selectedProjectUid, selectedProjectName, selectedProjectIsGroup } = toRefsProjectStore()

const treeQuery = reactive({ keyword: '' })
const treeLoading = ref(false)
const treeData = ref<ProjectTreeOption[]>([])
const manageModalVisible = ref(false)
const selectedProjectKeys = computed(() => (selectedProjectUid.value ? [selectedProjectUid.value] : []))

function normalizeProjectTree(options?: ProjectTreeOption[]): ProjectTreeOption[] {
  return (options || []).map((item) => {
    const children = normalizeProjectTree(item.children)
    return {
      ...item,
      key: item.value || '',
      label: item.label || '-',
      ...(children.length ? { children } : {}),
    }
  })
}

function flattenProjectTree(nodes: ProjectTreeOption[]): ProjectTreeOption[] {
  return nodes.flatMap((node) => [node, ...flattenProjectTree(node.children || [])])
}

function findNodeByValue(value?: string) {
  if (!value) return undefined
  return flattenProjectTree(treeData.value).find((item) => String(item.value || '') === value)
}

function selectProject(option: ProjectTreeOption) {
  projectStore.selectProject(option.value, option.label || '', !!option.group)
  emit('selected', option)
}

async function loadTree(autoSelect = true) {
  treeLoading.value = true
  try {
    const data = await fetchProjectTree(treeQuery)
    treeData.value = normalizeProjectTree(data.tree || [])
    emit('loaded', treeData.value)
    if (autoSelect) {
      const matchedNode = selectedProjectUid.value ? findNodeByValue(selectedProjectUid.value) : undefined
      const defaultNode = matchedNode || findNodeByValue(data.defaultValue) || flattenProjectTree(treeData.value).find((item) => !item.group)
      if (defaultNode) selectProject(defaultNode)
    }
  } catch {
    treeData.value = []
    emit('loaded', [])
  } finally {
    treeLoading.value = false
  }
}

function handleTreeSelected(keys: Array<string | number>, options: Array<TreeOption | null>) {
  const option = options[0] as ProjectTreeOption | undefined
  if (!option) return
  selectProject(option)
}

function renderTreePrefix({ option }: { option: TreeOption }) {
  const projectOption = option as ProjectTreeOption
  if (projectOption.group) return h(Icon, { icon: 'ph:folder-open', class: 'tree-prefix-icon text-primary' })
  return h('span', {
    class: ['project-status-dot', String(projectOption.status || '').includes('online') ? 'online' : 'offline'],
  })
}

function renderTreeLabel({ option }: { option: TreeOption }) {
  const projectOption = option as ProjectTreeOption
  return h('div', { class: 'grid min-w-0 gap-0.5' }, [
    h('span', { class: 'truncate text-sm' }, projectOption.label || '-'),
    ...(Array.isArray(projectOption.activeWarnNameList) && projectOption.activeWarnNameList.length
      ? [h('span', { class: 'truncate text-xs text-red-500' }, projectOption.activeWarnNameList.join('、'))]
      : []),
  ])
}

function selectByValue(value?: string, fallbackLabel = '', fallbackGroup = false) {
  const matched = findNodeByValue(value)
  if (matched) {
    selectProject(matched)
    return
  }
  projectStore.selectProject(value || '', fallbackLabel || selectedProjectName.value, fallbackGroup || selectedProjectIsGroup.value)
}

onMounted(() => {
  loadTree()
})

defineExpose({
  findNodeByValue,
  loadTree,
  selectByValue,
  treeData,
})
</script>

<template>
  <SideTreePanel
    v-model:search-value="treeQuery.keyword"
    :data="treeData"
    :dark="dark"
    :loading="treeLoading"
    :selected-keys="selectedProjectKeys"
    :placeholder="placeholder"
    :render-prefix="renderTreePrefix"
    :render-label="renderTreeLabel"
    @search="loadTree(false)"
    @update:selected-keys="handleTreeSelected"
  >
    <template #toolbar-extra>
      <ProjectTreeActions
        @saved="loadTree(false)"
        @manage="manageModalVisible = true"
      />
    </template>
  </SideTreePanel>

  <ProjectManageModal
    v-model:show="manageModalVisible"
    :tree-data="treeData"
    @refresh="loadTree(false)"
  />
</template>

<style scoped>
.tree-prefix-icon {
  font-size: 16px;
}

:deep(.project-status-dot) {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 999px;
}

:deep(.project-status-dot.online) {
  background: rgb(16, 185, 129);
}

:deep(.project-status-dot.offline) {
  background: rgb(163, 163, 163);
}
</style>
