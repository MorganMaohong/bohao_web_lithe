<script setup lang="ts">
import { NBadge, NButton, NIcon, NPopover } from 'naive-ui'
import { useRouter } from 'vue-router'

import { toRefsNotifyStore, toRefsTaskStore } from '@/stores'
import { websocketUtil } from '@/utils/websocket'

defineOptions({
  name: 'InboxPanels',
})

const router = useRouter()
const { unreadCount, connectionStatus } = toRefsNotifyStore()
const { pendingCount } = toRefsTaskStore()

function openTaskCenter() {
  router.push({ path: '/other/task' }).catch(() => undefined)
}

function openNotifyCenter() {
  router.push({ path: '/other/notify' }).catch(() => undefined)
}

function reconnectNotify(event: MouseEvent) {
  event.stopPropagation()
  websocketUtil.connect()
}
</script>

<template>
  <div class="flex items-center gap-0.5">
    <NPopover trigger="hover">
      <template #trigger>
        <NBadge
          :value="pendingCount"
          :max="99"
          :show-zero="false"
        >
          <NIcon
            size="20"
            class="header-action-icon cursor-pointer"
            @click.stop="openTaskCenter"
          >
            <span class="iconify ph--list-checks" />
          </NIcon>
        </NBadge>
      </template>
      <span>代办事项：{{ pendingCount }}</span>
    </NPopover>

    <NPopover trigger="hover">
      <template #trigger>
        <NBadge
          :value="unreadCount"
          :max="99"
          :show-zero="false"
        >
          <NIcon
            size="20"
            class="header-action-icon cursor-pointer"
            @click.stop="openNotifyCenter"
          >
            <span class="iconify ph--bell" />
          </NIcon>
        </NBadge>
      </template>
      <div class="flex flex-col gap-1 text-xs">
        <span>通知</span>
        <span>连接状态：{{ connectionStatus }}</span>
        <NButton
          text
          type="primary"
          @click="reconnectNotify"
        >
          重新连接
        </NButton>
      </div>
    </NPopover>
  </div>
</template>

<style scoped>
.header-action-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 9999px;
  transition:
    background-color 0.2s ease,
    color 0.2s ease;
}

.header-action-icon:hover {
  background: var(--button-color-2-hover);
}
</style>
