<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    color?: string
    name?: string
    prefix?: string
    size?: string
  }>(),
  {
    color: '',
    name: '',
    prefix: 'icon',
    size: '1em',
  },
)

const symbolId = computed(() => `#${props.prefix}-${props.name}`)
</script>

<template>
  <svg
    v-if="name"
    aria-hidden="true"
    class="inline-block overflow-hidden align-[-0.125em]"
    :style="{ width: size, height: size, fill: color || 'currentColor' }"
  >
    <use :href="symbolId" />
  </svg>
  <span
    v-else
    class="inline-block"
    :style="{ width: size, height: size }"
  />
</template>
