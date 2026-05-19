<script setup lang="ts">
import {
  NEmpty,
  NInput,
  NInputGroup,
  NInputGroupLabel,
  NPopover,
  NScrollbar,
} from 'naive-ui'
import { computed, nextTick, onMounted, ref } from 'vue'

import SvgIcon from './SvgIcon.vue'

const props = withDefaults(
  defineProps<{
    modelValue?: string
    placeholder?: string
  }>(),
  {
    modelValue: '',
    placeholder: '请选择图标',
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const builtinIcons = [
  'dashboard',
  'system',
  'menu',
  'project',
  'device',
  'warn',
  'tool',
  'component',
  'link',
  'search',
  'lock',
  'datawarn',
  'disconnect',
  'green-circle',
  'gray-circle',
  'red-circle',
  'fullscreen',
  'fullscreen-exit',
  'project-count',
  'gateway-count',
  'warn-count',
  'wait-process',
  'bug',
  'unocss',
  '404',
  'keyboard-up',
  'keyboard-down',
  'keyboard-enter',
  'keyboard-esc',
  'spin',
  'spinner',
]

const visible = ref(false)
const triggerRef = ref<HTMLElement | null>(null)
const triggerWidth = ref(320)

const value = computed({
  get: () => props.modelValue || '',
  set: (nextValue) => emit('update:modelValue', nextValue),
})

const filteredIcons = computed(() => {
  const keyword = value.value.trim().toLowerCase()
  if (!keyword) return builtinIcons
  return builtinIcons.filter((icon) => icon.toLowerCase().includes(keyword))
})

function selectIcon(icon: string) {
  value.value = icon
  visible.value = false
}

function updateWidth() {
  const width = triggerRef.value?.offsetWidth
  if (width) triggerWidth.value = width
}

onMounted(() => {
  nextTick(updateWidth)
})
</script>

<template>
  <NPopover
    v-model:show="visible"
    trigger="click"
    placement="bottom-start"
    :style="{ width: `${triggerWidth}px` }"
    @update:show="updateWidth"
  >
    <template #trigger>
      <div
        ref="triggerRef"
        class="w-full"
      >
        <NInputGroup>
          <NInputGroupLabel class="w-10 justify-center">
            <SvgIcon
              :name="value"
              size="18px"
            />
          </NInputGroupLabel>
          <NInput
            v-model:value="value"
            clearable
            :placeholder="placeholder"
            @focus="visible = true"
          />
        </NInputGroup>
      </div>
    </template>

    <NScrollbar style="max-height: 240px">
      <div class="grid grid-cols-6 gap-2 p-1">
        <button
          v-for="icon in filteredIcons"
          :key="icon"
          type="button"
          class="flex h-12 items-center justify-center rounded border border-naive-border text-lg text-neutral-600 transition hover:border-primary hover:text-primary dark:text-neutral-300"
          :class="{ 'border-primary bg-primary/10 text-primary': value === icon }"
          :title="icon"
          @click="selectIcon(icon)"
        >
          <SvgIcon
            :name="icon"
            size="22px"
          />
        </button>
      </div>
      <NEmpty
        v-if="filteredIcons.length === 0"
        description="暂无匹配图标"
        class="py-6"
      />
    </NScrollbar>
  </NPopover>
</template>
