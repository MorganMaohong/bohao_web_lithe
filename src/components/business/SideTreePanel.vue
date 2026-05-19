<script setup lang="ts">
import { NInput, NScrollbar, NSpin, NTree } from 'naive-ui'
import { nextTick, onMounted, ref, watch } from 'vue'

import type { TreeOption, TreeProps } from 'naive-ui'

defineOptions({
  name: 'SideTreePanel',
})

const props = withDefaults(
  defineProps<{
    data: TreeOption[]
    dark?: boolean
    keyField?: string
    labelField?: string
    loading?: boolean
    placeholder?: string
    renderLabel?: TreeProps['renderLabel']
    renderPrefix?: TreeProps['renderPrefix']
    searchValue?: string
    selectedKeys?: Array<string | number>
    showSearch?: boolean
  }>(),
  {
    dark: false,
    keyField: 'value',
    labelField: 'label',
    placeholder: '请输入名称/SN/卡号',
    searchValue: '',
    selectedKeys: () => [],
    showSearch: true,
  },
)

const panelRef = ref<HTMLElement | null>(null)

const emit = defineEmits<{
  search: []
  'update:searchValue': [value: string]
  'update:selectedKeys': [keys: Array<string | number>, options: Array<TreeOption | null>]
}>()

function scrollSelectedIntoView() {
  if (props.loading || !props.selectedKeys.length) return
  nextTick(() => {
    requestAnimationFrame(() => {
      const selectedNode = panelRef.value?.querySelector('.n-tree-node--selected') as HTMLElement | null
      selectedNode?.scrollIntoView({
        block: 'nearest',
        inline: 'nearest',
      })
    })
  })
}

watch(
  () => [props.loading, props.selectedKeys.join('|')],
  () => {
    scrollSelectedIntoView()
  },
)

watch(
  () => props.data,
  () => {
    scrollSelectedIntoView()
  },
  { deep: true },
)

onMounted(() => {
  scrollSelectedIntoView()
})
</script>

<template>
  <aside
    ref="panelRef"
    class="side-tree-panel"
    :class="{ 'side-tree-panel--dark': dark }"
  >
    <div
      v-if="showSearch || $slots['toolbar-extra']"
      class="side-tree-toolbar"
    >
      <div class="side-tree-search">
        <NInput
          v-if="showSearch"
          :value="searchValue"
          clearable
          :placeholder="placeholder"
          @update:value="(value) => emit('update:searchValue', value)"
          @input="() => emit('search')"
        />
      </div>
      <div
        v-if="$slots['toolbar-extra']"
        class="side-tree-toolbar-extra"
      >
        <slot name="toolbar-extra" />
      </div>
    </div>
    <NSpin
      :show="loading"
      class="side-tree-spin"
      content-class="side-tree-spin-content"
    >
      <NScrollbar class="side-tree-scroll">
        <NTree
          block-line
          block-node
          default-expand-all
          :data="data"
          :key-field="keyField"
          :label-field="labelField"
          :selected-keys="selectedKeys"
          :render-prefix="renderPrefix"
          :render-label="renderLabel"
          @update:selected-keys="(keys, options) => emit('update:selectedKeys', keys, options)"
        />
      </NScrollbar>
    </NSpin>
  </aside>
</template>

<style scoped>
.side-tree-panel {
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 8px;
  background: rgb(255, 255, 255);
  box-shadow: 0 8px 28px rgba(15, 23, 42, 0.06);
}

.side-tree-toolbar {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px;
  border-bottom: 1px solid var(--n-border-color);
}

.side-tree-search {
  min-width: 0;
  flex: 1 1 auto;
}

.side-tree-toolbar-extra {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 8px;
}

.side-tree-spin {
  min-height: 0;
  flex: 1 1 auto;
}

.side-tree-spin :deep(.n-spin-container),
.side-tree-spin :deep(.n-spin-content),
.side-tree-spin :deep(.side-tree-spin-content) {
  height: 100%;
  min-height: 0;
}

.side-tree-scroll {
  box-sizing: border-box;
  height: 100%;
  max-height: 100%;
  padding: 8px;
}

.side-tree-panel--dark {
  background: rgb(38, 38, 38);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.24);
}

.side-tree-panel--dark .side-tree-toolbar {
  border-bottom-color: rgba(82, 82, 91, 0.8);
}

.side-tree-panel--dark :deep(.n-input) {
  --n-border: 1px solid rgba(82, 82, 91, 0.9);
  --n-border-hover: 1px solid rgba(115, 115, 115, 0.95);
  --n-border-focus: 1px solid rgba(56, 189, 248, 0.95);
  --n-box-shadow-focus: 0 0 0 2px rgba(14, 165, 233, 0.18);
  --n-color: rgb(24, 24, 27);
  --n-color-disabled: rgb(39, 39, 42);
  --n-text-color: rgb(228, 228, 231);
  --n-placeholder-color: rgb(161, 161, 170);
}

.side-tree-panel--dark :deep(.n-tree) {
  --n-node-text-color: rgb(228, 228, 231);
  --n-node-text-color-hover: rgb(244, 244, 245);
  --n-node-color-hover: rgba(63, 63, 70, 0.88);
  --n-node-color-active: rgba(8, 145, 178, 0.2);
  --n-node-color-active-hover: rgba(14, 165, 233, 0.26);
}

.side-tree-panel--dark :deep(.n-tree-node-content) {
  border-radius: 6px;
}

.side-tree-panel--dark :deep(.n-tree-node-switcher),
.side-tree-panel--dark :deep(.n-tree-node-content__prefix),
.side-tree-panel--dark :deep(.n-tree-node-content__text) {
  color: rgb(228, 228, 231);
}

.side-tree-panel--dark :deep(.n-tree-node--selected > .n-tree-node-content) {
  background: rgba(14, 165, 233, 0.18);
}

.side-tree-panel--dark :deep(.n-scrollbar-rail__scrollbar) {
  background: rgba(115, 115, 115, 0.42);
}

@media (max-width: 760px) {
  .side-tree-scroll {
    height: 360px;
    max-height: 360px;
  }
}
</style>
