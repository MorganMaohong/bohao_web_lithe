<script setup lang="ts">
import { NCard, NDescriptions, NDescriptionsItem, NSpin } from 'naive-ui'
import { onMounted, ref, watch } from 'vue'

import { fetchInspectionStationDetail, INSPECTION_PROJECT_CUSTOM, type InspectionStationDetail } from '@/api'

import InspectionImageWall from './InspectionImageWall.vue'

const props = defineProps<{
  uid: string
}>()

const loading = ref(false)
const detail = ref<InspectionStationDetail>({
  equipmentInspectionImageList: [],
  factoryLooksImageList: [],
  waterOutletImageList: [],
  workRecordImageList: [],
})

async function loadDetail() {
  if (!props.uid) return
  loading.value = true
  try {
    detail.value = await fetchInspectionStationDetail(props.uid)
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
    <div class="inspection-station-detail">
      <NCard
        :bordered="false"
        class="inspection-station-detail__card"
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
          <NDescriptionsItem label="岗位">{{ detail.jobName || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="巡检时间">{{ detail.createTime || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="地址">
            {{ [detail.address, detail.adsName].filter(Boolean).join('') || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem
            label="备注"
            :span="2"
          >
            {{ detail.remark || '-' }}
          </NDescriptionsItem>
        </NDescriptions>
      </NCard>

      <NCard
        :bordered="false"
        class="inspection-station-detail__card"
      >
        <InspectionImageWall
          :images="detail.factoryLooksImageList || []"
          title="厂容厂貌"
        />
      </NCard>
      <NCard
        :bordered="false"
        class="inspection-station-detail__card"
      >
        <InspectionImageWall
          :images="detail.workRecordImageList || []"
          title="工作记录"
        />
      </NCard>
      <NCard
        :bordered="false"
        class="inspection-station-detail__card"
      >
        <InspectionImageWall
          :images="detail.waterOutletImageList || []"
          title="出水口照片"
        />
      </NCard>
      <NCard
        :bordered="false"
        class="inspection-station-detail__card"
      >
        <InspectionImageWall
          :images="detail.equipmentInspectionImageList || []"
          title="设备检点"
        />
      </NCard>
    </div>
  </NSpin>
</template>

<style scoped>
.inspection-station-detail {
  display: grid;
  gap: 12px;
}

.inspection-station-detail__card {
  background: rgb(250, 250, 250);
}
</style>
