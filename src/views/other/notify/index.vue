<script setup lang="ts">
import dayjs from 'dayjs'
import {
  NButton,
  NCard,
  NEmpty,
  NScrollbar,
  NTag,
  useMessage,
} from 'naive-ui'
import { computed } from 'vue'
import { useRouter } from 'vue-router'

import { toRefsNotifyStore, toRefsUserStore, useNotifyStore } from '@/stores'
import { websocketUtil } from '@/utils/websocket'

defineOptions({
  name: 'NotifyCenterPage',
})

const router = useRouter()
const message = useMessage()
const notifyStore = useNotifyStore()
const { connectionStatus, items, lastConnectedAt, unreadCount } = toRefsNotifyStore()
const { legacyUserInfo } = toRefsUserStore()

const statusType = computed(() => {
  switch (connectionStatus.value) {
    case 'connected':
      return 'success'
    case 'connecting':
      return 'warning'
    default:
      return 'default'
  }
})

function formatTime(time?: string) {
  return time ? dayjs(time).format('YYYY-MM-DD HH:mm:ss') : '-'
}

function connect() {
  const userUid = legacyUserInfo.value.uid || ''
  if (!userUid) {
    message.warning('当前未获取到用户信息')
    return
  }
  websocketUtil.connect(userUid)
  notifyStore.refresh().catch(() => undefined)
}

function disconnect() {
  websocketUtil.disconnect()
}

function refreshList() {
  notifyStore.refresh().catch(() => undefined)
}

function markAllRead() {
  notifyStore.markAllReadRemote().catch(() => undefined)
}

function openNotify(id: string, routePath?: string) {
  notifyStore.markReadRemote(id).catch(() => undefined)
  if (routePath) {
    router.push({ path: routePath }).catch(() => undefined)
  }
}
</script>

<template>
  <div class="notify-page">
    <section class="notify-page__hero">
      <div>
        <h2 class="notify-page__title">消息中心</h2>
        <p class="notify-page__subtitle">接收 websocket 推送消息，统一查看系统通知和消息状态。</p>
      </div>
      <div class="notify-page__actions">
        <NTag
          round
          :type="statusType"
        >
          {{ connectionStatus }}
        </NTag>
        <NButton
          type="primary"
          @click="refreshList"
        >
          刷新
        </NButton>
        <NButton @click="markAllRead">全部已读</NButton>
        <NButton @click="connect">重连</NButton>
        <NButton @click="disconnect">关闭连接</NButton>
      </div>
    </section>

    <section class="notify-page__summary">
      <NCard
        :bordered="false"
        class="notify-page__summary-card"
      >
        <div class="notify-page__summary-label">未读消息</div>
        <div class="notify-page__summary-value">{{ unreadCount }}</div>
      </NCard>
      <NCard
        :bordered="false"
        class="notify-page__summary-card"
      >
        <div class="notify-page__summary-label">消息总数</div>
        <div class="notify-page__summary-value">{{ items.length }}</div>
      </NCard>
      <NCard
        :bordered="false"
        class="notify-page__summary-card"
      >
        <div class="notify-page__summary-label">最近连接</div>
        <div class="notify-page__summary-time">{{ formatTime(lastConnectedAt) }}</div>
      </NCard>
    </section>

    <NEmpty
      v-if="!items.length"
      description="暂无通知消息"
      class="notify-page__empty"
    />

    <NScrollbar
      v-else
      class="notify-page__scroll"
    >
      <section class="notify-page__list">
        <NCard
          v-for="item in items"
          :key="item.id"
          :bordered="false"
          class="notify-page__item"
          :class="{ 'notify-page__item--unread': !item.read }"
          hoverable
          @click="openNotify(item.id, item.routePath)"
        >
          <div class="notify-page__item-head">
            <div class="min-w-0">
              <div class="notify-page__item-title">{{ item.title }}</div>
              <div class="notify-page__item-time">{{ formatTime(item.timestamp) }}</div>
            </div>
            <NTag
              size="small"
              round
              :type="item.level === 'error' ? 'error' : item.level === 'warning' ? 'warning' : item.level === 'success' ? 'success' : 'info'"
            >
              {{ item.level }}
            </NTag>
          </div>
          <div class="notify-page__item-content">{{ item.content }}</div>
          <div
            v-if="item.routePath"
            class="notify-page__item-link"
          >
            点击查看详情
          </div>
        </NCard>
      </section>
    </NScrollbar>
  </div>
</template>

<style scoped>
.notify-page {
  box-sizing: border-box;
  display: flex;
  min-height: 100%;
  height: 100%;
  flex-direction: column;
  gap: 16px;
  overflow: hidden;
  padding: 16px;
  background: rgb(250, 250, 250);
}

.notify-page__hero {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.notify-page__title {
  margin: 0;
  font-size: 24px;
  font-weight: 700;
  line-height: 1.2;
}

.notify-page__subtitle {
  margin: 8px 0 0;
  color: rgb(115, 115, 115);
}

.notify-page__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.notify-page__summary {
  display: grid;
  gap: 12px;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
}

.notify-page__summary-card {
  min-height: 124px;
}

.notify-page__summary-label {
  color: rgb(115, 115, 115);
  font-size: 13px;
}

.notify-page__summary-value {
  margin-top: 12px;
  font-size: 34px;
  font-weight: 700;
  line-height: 1;
}

.notify-page__summary-time {
  margin-top: 12px;
  font-size: 16px;
  font-weight: 600;
}

.notify-page__empty {
  margin-top: 72px;
}

.notify-page__scroll {
  flex: 1;
  min-height: 0;
}

.notify-page__list {
  display: grid;
  gap: 12px;
  padding-right: 4px;
}

.notify-page__item {
  cursor: pointer;
}

.notify-page__item--unread {
  box-shadow: inset 4px 0 0 rgb(59, 130, 246);
}

.notify-page__item-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.notify-page__item-title {
  font-size: 16px;
  font-weight: 600;
  line-height: 1.4;
}

.notify-page__item-time {
  margin-top: 6px;
  color: rgb(115, 115, 115);
  font-size: 12px;
}

.notify-page__item-content {
  margin-top: 12px;
  color: rgb(38, 38, 38);
  line-height: 1.7;
  word-break: break-word;
}

.notify-page__item-link {
  margin-top: 12px;
  color: rgb(37, 99, 235);
  font-size: 12px;
  font-weight: 500;
}
</style>
