<script setup lang="ts">
import { NCard, NDescriptions, NDescriptionsItem, NSpin } from 'naive-ui'
import { onMounted, ref, watch } from 'vue'

import { fetchFactoryAppearanceDetail, INSPECTION_PROJECT_CUSTOM, type FactoryAppearanceDetail } from '@/api'
import InspectionImageWall from '@/views/operations/inspection/station/components/InspectionImageWall.vue'

import { FACTORY_APPEARANCE_IMAGE_GROUPS } from '../constants'

const props = defineProps<{
  uid: string
}>()

const loading = ref(false)
const detail = ref<FactoryAppearanceDetail>({})

async function loadDetail() {
  if (!props.uid) return
  loading.value = true
  try {
    detail.value = await fetchFactoryAppearanceDetail(props.uid)
  } finally {
    loading.value = false
  }
}

function stationName() {
  if (detail.value.projectUid === INSPECTION_PROJECT_CUSTOM) return detail.value.customProjectName || '-'
  return detail.value.projectName || '-'
}

onMounted(loadDetail)
watch(() => props.uid, loadDetail)
</script>

<template>
  <NSpin :show="loading">
    <div class="factory-appearance-detail">
      <NCard
        :bordered="false"
        class="factory-appearance-detail__card"
      >
        <NDescriptions
          bordered
          :column="2"
        >
          <NDescriptionsItem
            label="厂站名称"
            :span="2"
          >
            {{ stationName() }}
          </NDescriptionsItem>
          <NDescriptionsItem label="创建人">{{ detail.createName || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="电话">{{ detail.phone || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="处理规模">{{ detail.scale || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="处理工艺">{{ detail.technology || '-' }}</NDescriptionsItem>
        </NDescriptions>
      </NCard>

      <NCard
        v-for="group in FACTORY_APPEARANCE_IMAGE_GROUPS"
        :key="group.field"
        :bordered="false"
        class="factory-appearance-detail__card"
      >
        <InspectionImageWall
          :images="(detail[group.field] as string[] | undefined) || []"
          :title="group.label"
        />
      </NCard>
    </div>
  </NSpin>
</template>

<style scoped>
.factory-appearance-detail {
  display: grid;
  gap: 12px;
}

.factory-appearance-detail__card {
  background: rgb(250, 250, 250);
}
</style>
