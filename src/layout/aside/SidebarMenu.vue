<script setup lang="ts">
import { NMenu, NScrollbar } from 'naive-ui'
import { ref, useTemplateRef, watch } from 'vue'

import router from '@/router'
import { toRefsPreferencesStore, useUserStore } from '@/stores'

import type { MenuInst, MenuOption } from 'naive-ui'

const { sidebarMenu } = toRefsPreferencesStore()

const userStore = useUserStore()

const menuRef = useTemplateRef<MenuInst>('menuRef')

const menuActiveKey = ref('')

const expandedKeys = ref<Array<string | number>>([])

function collectExpandedKeys(options: MenuOption[]) {
  const keys: Array<string | number> = []

  options.forEach((option) => {
    if ('children' in option && Array.isArray(option.children) && option.children.length > 0) {
      if (typeof option.key === 'string' || typeof option.key === 'number') {
        keys.push(option.key)
      }
      keys.push(...collectExpandedKeys(option.children as MenuOption[]))
    }
  })

  return keys
}

watch(
  () => router.currentRoute.value,
  (newRoute) => {
    menuActiveKey.value = newRoute.name as string
    menuRef.value?.showOption(menuActiveKey.value)
  },
  {
    immediate: true,
  },
)

watch(
  () => userStore.userMenu,
  (userMenu) => {
    expandedKeys.value = collectExpandedKeys(userMenu as MenuOption[])
  },
  {
    immediate: true,
  },
)
</script>
<template>
  <NScrollbar>
    <NMenu
      ref="menuRef"
      :collapsed-width="sidebarMenu.minWidth"
      :collapsed="sidebarMenu.collapsed"
      :collapsed-icon-size="20"
      :value="menuActiveKey"
      v-model:expanded-keys="expandedKeys"
      :options="userStore.userMenu"
      :dropdown-props="{
        size: 'medium',
        trigger: 'click',
      }"
    />
  </NScrollbar>
</template>
