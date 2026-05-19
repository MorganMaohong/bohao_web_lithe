<script setup lang="ts">
import { NButton, NEmpty, NSelect, NSpin } from 'naive-ui'
import { computed, onMounted, ref } from 'vue'

import { fetchDashboardAnalysisOptions, type OptionVo } from '@/api'
import { getToken } from '@/utils/cache/cookies'

defineOptions({
  name: 'Dashboard',
})

const HOME_PROJECT_UID = '__dashboard_home__'

const loading = ref(false)
const analysisOptions = ref<OptionVo[]>([])
const analysisId = ref('')
const loadError = ref('')

const analysisPreviewPath = computed(() => {
  const path = import.meta.env.VITE_ANALYSIS_PREVIEW_PATH || ''
  if (!path) return ''

  if (import.meta.env.MODE === 'development' || /^https?:\/\//.test(path)) {
    return path
  }

  return `${location.origin}${path}`
})

const analysisUrl = computed(() => {
  if (!analysisId.value || !analysisPreviewPath.value) return ''

  const query = new URLSearchParams({
    projectUid: HOME_PROJECT_UID,
    previewScaleType: 'full',
  })

  const token = getToken()
  if (token) {
    query.set('accessToken', token)
  }

  return `${analysisPreviewPath.value}/${analysisId.value}?${query.toString()}`
})

async function loadAnalysisOptions() {
  loading.value = true
  loadError.value = ''

  try {
    const options = await fetchDashboardAnalysisOptions(HOME_PROJECT_UID)
    analysisOptions.value = options || []
    analysisId.value = analysisOptions.value[0]?.value || ''
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : '首页图纸加载失败'
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadAnalysisOptions()
})
</script>

<template>
  <div
    data-dashboard-page
    class="flex h-full min-h-0 flex-col bg-white dark:bg-neutral-950"
  >
    <section class="flex shrink-0 flex-col gap-3 border-b border-neutral-200 px-4 py-3 dark:border-neutral-800 md:flex-row md:items-center md:justify-between">
      <div class="min-w-0">
        <h1 class="text-xl font-semibold text-neutral-900 dark:text-neutral-50">首页图纸</h1>
        <p class="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
          {{ analysisOptions.length ? `共 ${analysisOptions.length} 张图纸` : '选择首页展示图纸' }}
        </p>
      </div>

      <div class="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
        <NSelect
          v-model:value="analysisId"
          :options="analysisOptions"
          :loading="loading"
          clearable
          filterable
          placeholder="选择首页图纸"
          class="w-full sm:w-72"
        />
        <NButton
          secondary
          :loading="loading"
          @click="loadAnalysisOptions"
        >
          <template #icon>
            <span class="iconify ph--arrows-clockwise" />
          </template>
          刷新
        </NButton>
      </div>
    </section>

    <section class="min-h-0 flex-1">
      <NSpin
        :show="loading"
        class="dashboard-spin h-full"
      >
        <div
          v-if="analysisUrl"
          data-dashboard-frame
          class="h-full min-h-0 overflow-hidden bg-white dark:bg-neutral-950"
        >
          <iframe
            :key="analysisUrl"
            :src="analysisUrl"
            class="h-full w-full border-0 bg-white"
            allowfullscreen
          />
        </div>

        <div
          v-else
          class="flex h-full min-h-0 items-center justify-center bg-white dark:bg-neutral-950"
        >
          <NEmpty :description="loadError || '暂无首页图纸'" />
        </div>
      </NSpin>
    </section>
  </div>
</template>

<style scoped>
.dashboard-spin :deep(.n-spin-content) {
  height: 100%;
}

.dashboard-spin :deep(.n-spin-container) {
  height: 100%;
}

</style>
