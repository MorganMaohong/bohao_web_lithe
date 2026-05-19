<script setup lang="ts">
import { NDropdown } from 'naive-ui'
import { h } from 'vue'
import { useRouter } from 'vue-router'

import { useUserStore } from '@/stores'

import type { DropdownProps } from 'naive-ui'

interface UserDropdownProps extends /** @vue-ignore */ DropdownProps {}

defineProps<UserDropdownProps>()

defineOptions({
  inheritAttrs: false,
})

const router = useRouter()
const { userSignOut } = useUserStore()

const userDropdownOptions = [
  {
    icon: () => h('span', { class: 'iconify ph--user size-5' }),
    key: 'user',
    label: '个人中心',
  },
  {
    icon: () => h('span', { class: 'iconify ph--sign-out size-5' }),
    key: 'signOut',
    label: '退出登录',
  },
]

const onUserDropdownSelected = async (key: string) => {
  switch (key) {
    case 'user':
      await router.push('/other/profile')
      break
    case 'signOut':
      await userSignOut()
      break
    default:
      break
  }
}
</script>
<template>
  <NDropdown
    trigger="click"
    :options="userDropdownOptions"
    show-arrow
    @select="onUserDropdownSelected"
    v-bind="$attrs"
  >
    <slot />
  </NDropdown>
</template>
