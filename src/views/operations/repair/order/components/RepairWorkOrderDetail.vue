<script setup lang="ts">
import {
  NCard,
  NDescriptions,
  NDescriptionsItem,
  NEmpty,
  NGrid,
  NGi,
  NImage,
  NScrollbar,
  NSpin,
  NTag,
} from 'naive-ui'
import { onMounted, ref, watch } from 'vue'

import { fetchRepairWorkOrderDetail, type RepairWorkOrderDetail } from '@/api'

const props = defineProps<{
  workOrderUid: string
}>()

const loading = ref(false)
const detail = ref<RepairWorkOrderDetail>({
  handlerLogList: [],
  imageList: [],
  logList: [],
})

async function loadDetail() {
  if (!props.workOrderUid) return
  loading.value = true
  try {
    detail.value = await fetchRepairWorkOrderDetail(props.workOrderUid)
  } finally {
    loading.value = false
  }
}

onMounted(loadDetail)
watch(() => props.workOrderUid, loadDetail)
</script>

<template>
  <NSpin :show="loading">
    <div class="repair-detail-layout">
      <NCard
        :bordered="false"
        class="repair-detail-card"
      >
        <NDescriptions
          bordered
          :column="3"
        >
          <NDescriptionsItem label="工单名称">{{ detail.name || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="所属项目">{{ detail.projectName || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="当前状态">{{ detail.statusName || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="紧急程度">{{ detail.levelName || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="负责人">{{ detail.leaderName || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="联系电话">{{ detail.phone || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="创建时间">{{ detail.createTime || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="更新时间">{{ detail.updateTime || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="创建人">{{ detail.createName || '-' }}</NDescriptionsItem>
          <NDescriptionsItem
            label="问题描述"
            :span="3"
          >
            {{ detail.remark || '-' }}
          </NDescriptionsItem>
        </NDescriptions>

        <div class="repair-detail-section">
          <div class="repair-detail-section-title">工单图片</div>
          <NEmpty
            v-if="!detail.imageList?.length"
            description="暂无图片"
          />
          <NGrid
            v-else
            cols="4"
            x-gap="12"
            y-gap="12"
          >
            <NGi
              v-for="(url, index) in detail.imageList"
              :key="`${url}-${index}`"
            >
              <NImage
                :src="url"
                object-fit="cover"
                class="repair-detail-image"
              />
            </NGi>
          </NGrid>
        </div>
      </NCard>

      <div class="repair-detail-log-grid">
        <NCard
          :bordered="false"
          class="repair-detail-card"
        >
          <div class="repair-detail-section-title">
            日志
            <NTag
              size="small"
              :bordered="false"
            >
              {{ detail.logList?.length || 0 }}
            </NTag>
          </div>
          <NEmpty
            v-if="!detail.logList?.length"
            description="暂无日志"
          />
          <NScrollbar
            v-else
            class="repair-detail-scroll"
          >
            <div class="repair-detail-timeline">
              <div
                v-for="(item, index) in detail.logList"
                :key="item.uid || `${item.createTime}-${index}`"
                class="repair-detail-timeline-item"
              >
                <div class="repair-detail-timeline-dot" />
                <div class="repair-detail-timeline-body">
                  <div class="repair-detail-timeline-head">
                    <span>{{ item.eventName || item.event || '状态变更' }}</span>
                    <span>{{ item.createTime || '-' }}</span>
                  </div>
                  <div class="repair-detail-timeline-meta">
                    {{ item.createName || '系统' }}
                    <span v-if="item.statusName">· {{ item.statusName }}</span>
                    <span v-if="item.nextStepUserName">· {{ item.nextStepUserName }}</span>
                  </div>
                  <div v-if="item.remark">{{ item.remark }}</div>
                </div>
              </div>
            </div>
          </NScrollbar>
        </NCard>

        <NCard
          :bordered="false"
          class="repair-detail-card"
        >
          <div class="repair-detail-section-title">
            处理日志
            <NTag
              size="small"
              :bordered="false"
            >
              {{ detail.handlerLogList?.length || 0 }}
            </NTag>
          </div>
          <NEmpty
            v-if="!detail.handlerLogList?.length"
            description="暂无处理记录"
          />
          <NScrollbar
            v-else
            class="repair-detail-scroll"
          >
            <div class="repair-detail-timeline">
              <div
                v-for="(item, index) in detail.handlerLogList"
                :key="item.uid || `${item.createTime}-${index}`"
                class="repair-detail-timeline-item"
              >
                <div class="repair-detail-timeline-dot repair-detail-timeline-dot--success" />
                <div class="repair-detail-timeline-body">
                  <div class="repair-detail-timeline-head">
                    <span>{{ item.handlerName || '处理人' }}</span>
                    <span>{{ item.createTime || '-' }}</span>
                  </div>
                  <div>{{ item.remark || '无处理备注' }}</div>
                  <NGrid
                    v-if="item.imageList?.length"
                    cols="3"
                    x-gap="12"
                    y-gap="12"
                    class="mt-3"
                  >
                    <NGi
                      v-for="(url, imageIndex) in item.imageList"
                      :key="`${url}-${imageIndex}`"
                    >
                      <NImage
                        :src="url"
                        object-fit="cover"
                        class="repair-detail-image"
                      />
                    </NGi>
                  </NGrid>
                </div>
              </div>
            </div>
          </NScrollbar>
        </NCard>
      </div>
    </div>
  </NSpin>
</template>

<style scoped>
.repair-detail-layout {
  display: grid;
  gap: 12px;
}

.repair-detail-log-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.repair-detail-card {
  border-radius: 8px;
  background: rgb(250, 250, 250);
}

.repair-detail-section {
  margin-top: 16px;
}

.repair-detail-section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  font-size: 14px;
  font-weight: 600;
}

.repair-detail-image :deep(img) {
  width: 100%;
  height: 120px;
  border-radius: 8px;
}

.repair-detail-scroll {
  max-height: 420px;
}

.repair-detail-timeline {
  display: grid;
  gap: 12px;
}

.repair-detail-timeline-item {
  display: grid;
  grid-template-columns: 16px minmax(0, 1fr);
  gap: 12px;
}

.repair-detail-timeline-dot {
  width: 12px;
  height: 12px;
  margin-top: 6px;
  border-radius: 999px;
  background: rgb(59, 130, 246);
}

.repair-detail-timeline-dot--success {
  background: rgb(16, 185, 129);
}

.repair-detail-timeline-body {
  display: grid;
  gap: 6px;
  padding: 12px;
  border-radius: 8px;
  background: rgb(255, 255, 255);
}

.repair-detail-timeline-head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-weight: 600;
}

.repair-detail-timeline-meta {
  color: rgb(115, 115, 115);
  font-size: 12px;
}

@media (max-width: 900px) {
  .repair-detail-log-grid {
    grid-template-columns: 1fr;
  }
}
</style>
