<script setup lang="ts">
import { Icon } from '@iconify/vue'
import { NButton, NCard, NEmpty, NSelect, NSpin, NTabPane, NTabs } from 'naive-ui'
import { computed, ref, watch } from 'vue'

import { fetchDashboardAnalysisOptions, type OptionVo } from '@/api'
import ProjectSideTreePanel from '@/components/business/ProjectSideTreePanel.vue'
import { toRefsPreferencesStore, toRefsProjectStore, useProjectStore } from '@/stores'
import { getToken } from '@/utils/cache/cookies'

import AnalysisPreview from './components/AnalysisPreview.vue'
import AnalysisStoreTable from './components/AnalysisStoreTable.vue'

defineOptions({
  name: 'ProjectAnalysis',
})

const PeriodicStore = 'PeriodicStore'
const ConditionalStore = 'ConditionalStore'
const TransformStore = 'TransformStore'

const { isDark } = toRefsPreferencesStore()
const projectStore = useProjectStore()
const { selectedProjectUid, selectedProjectName, selectedProjectIsGroup } = toRefsProjectStore()

const analysisLoading = ref(false)
const currentTab = ref('report')
const analysisOptions = ref<OptionVo[]>([])
const analysisId = ref('')
const selectedIsGroup = computed({
  get: () => selectedProjectIsGroup.value,
  set: (value: boolean) => {
    projectStore.selectProject(selectedProjectUid.value, selectedProjectName.value, value)
  },
})
const canUseAnalysis = computed(() => Boolean(selectedProjectUid.value) && !selectedIsGroup.value)
const analysisEditUrl = computed(() => {
  const path = import.meta.env.VITE_ANALYSIS_EDIT_PATH || ''
  if (!path || !canUseAnalysis.value) return ''

  const basePath = import.meta.env.MODE === 'development' || /^https?:\/\//.test(path) ? path : `${location.origin}${path}`
  const query = new URLSearchParams({
    accessToken: getToken() || '',
    projectUid: selectedProjectUid.value,
    tmp: String(Date.now()),
  })
  return `${basePath}?${query.toString()}`
})

async function loadAnalysisOptions() {
  if (!canUseAnalysis.value) {
    analysisOptions.value = []
    analysisId.value = ''
    return
  }

  analysisLoading.value = true
  try {
    const options = await fetchDashboardAnalysisOptions(selectedProjectUid.value)
    analysisOptions.value = options || []
    if (!analysisOptions.value.some((item) => item.value === analysisId.value)) {
      analysisId.value = analysisOptions.value[0]?.value || ''
    }
  } catch {
    analysisOptions.value = []
    analysisId.value = ''
  } finally {
    analysisLoading.value = false
  }
}

function openAnalysisDesigner() {
  if (!analysisEditUrl.value) return
  window.open(analysisEditUrl.value, '_blank')
}

watch(
  () => [selectedProjectUid.value, selectedIsGroup.value],
  () => {
    loadAnalysisOptions()
  },
  { immediate: true },
)
</script>

<template>
  <div
    class="project-analysis-page"
    :class="{ 'project-analysis-page--dark': isDark }"
  >
    <ProjectSideTreePanel :dark="isDark" />

    <main class="project-analysis-content">
      <header class="project-analysis-header">
        <div class="project-analysis-title">
          <Icon
            icon="ph:chart-line-up"
            class="project-analysis-title-icon"
          />
          <div class="min-w-0">
            <div class="truncate text-base font-medium">数据分析</div>
            <div class="truncate text-xs text-neutral-400">{{ selectedProjectName || '请选择项目' }}</div>
          </div>
        </div>

        <div class="project-analysis-actions">
          <NSelect
            v-if="currentTab === 'report'"
            v-model:value="analysisId"
            clearable
            filterable
            placeholder="选择报表"
            :options="analysisOptions"
            :loading="analysisLoading"
            :disabled="!canUseAnalysis"
            class="project-analysis-selector"
          />
          <NButton
            secondary
            :loading="analysisLoading"
            @click="loadAnalysisOptions"
          >
            刷新
          </NButton>
          <NButton
            type="primary"
            secondary
            :disabled="!canUseAnalysis"
            @click="openAnalysisDesigner"
          >
            报表设计
          </NButton>
        </div>
      </header>

      <NEmpty
        v-if="!selectedProjectUid"
        class="mt-16"
        description="请选择项目"
      />
      <NCard
        v-else
        :bordered="false"
        class="project-analysis-card"
      >
        <NTabs
          v-model:value="currentTab"
          type="line"
          animated
          class="project-analysis-tabs"
        >
          <NTabPane
            name="report"
            tab="报表监控"
            display-directive="show"
          >
            <NSpin
              :show="analysisLoading"
              class="project-analysis-pane-spin"
            >
              <div
                v-if="canUseAnalysis && !analysisOptions.length"
                class="project-analysis-empty"
              >
                <NEmpty description="当前项目暂无报表" />
              </div>
              <AnalysisPreview
                v-else
                :preview-id="analysisId"
                :project-uid="selectedProjectUid"
                :selected-is-group="selectedIsGroup"
              />
            </NSpin>
          </NTabPane>
          <NTabPane
            name="period"
            tab="周期数据"
            display-directive="show"
          >
            <AnalysisStoreTable
              :project-uid="selectedProjectUid"
              :selected-is-group="selectedIsGroup"
              :store-type="PeriodicStore"
            />
          </NTabPane>
          <NTabPane
            name="condition"
            tab="条件数据"
            display-directive="show"
          >
            <AnalysisStoreTable
              :project-uid="selectedProjectUid"
              :selected-is-group="selectedIsGroup"
              :store-type="ConditionalStore"
            />
          </NTabPane>
          <NTabPane
            name="transfer"
            tab="变化数据"
            display-directive="show"
          >
            <AnalysisStoreTable
              :project-uid="selectedProjectUid"
              :selected-is-group="selectedIsGroup"
              :store-type="TransformStore"
            />
          </NTabPane>
        </NTabs>
      </NCard>
    </main>
  </div>
</template>

<style scoped>
.project-analysis-page {
  display: grid;
  height: 100%;
  min-height: 0;
  max-height: 100%;
  grid-template-columns: minmax(17rem, 20rem) minmax(0, 1fr);
  gap: 12px;
  padding: 12px;
  overflow: hidden;
  box-sizing: border-box;
  background: rgb(250, 250, 250);
}

.project-analysis-page--dark {
  background: rgb(23, 23, 23);
}

.project-analysis-content {
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 8px;
  background: rgb(255, 255, 255);
  box-shadow: 0 8px 28px rgba(15, 23, 42, 0.06);
}

.project-analysis-header {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 16px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.16);
}

.project-analysis-title {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 12px;
}

.project-analysis-title-icon {
  font-size: 1.25rem;
  color: rgb(59, 130, 246);
}

.project-analysis-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 12px;
}

.project-analysis-selector {
  width: 18rem;
}

.project-analysis-card {
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
}

.project-analysis-card :deep(.n-card__content),
.project-analysis-card :deep(.n-card-content) {
  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  padding: 0;
}

.project-analysis-tabs {
  display: flex;
  height: 100%;
  min-height: 0;
  flex: 1 1 auto;
  flex-direction: column;
}

.project-analysis-tabs :deep(.n-tabs-nav) {
  flex: 0 0 auto;
  padding: 0 12px;
}

.project-analysis-tabs :deep(.n-tabs-pane-wrapper),
.project-analysis-tabs :deep(.n-tab-pane) {
  flex: 1 1 auto;
  height: 100%;
  min-height: 0;
}

.project-analysis-tabs :deep(.n-tab-pane) {
  padding: 12px;
}

.project-analysis-pane-spin,
.project-analysis-pane-spin :deep(.n-spin-container),
.project-analysis-pane-spin :deep(.n-spin-content) {
  height: 100%;
  min-height: 0;
}

.project-analysis-empty {
  display: flex;
  height: 100%;
  min-height: 24rem;
  align-items: center;
  justify-content: center;
}

.project-analysis-page--dark .project-analysis-content {
  background: rgb(38, 38, 38);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.26);
}

.project-analysis-page--dark .project-analysis-header {
  border-bottom-color: rgba(82, 82, 91, 0.8);
}

.project-analysis-page--dark .project-analysis-title-icon {
  color: rgb(96, 165, 250);
}

:global(.project-status-dot) {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 999px;
}

:global(.project-status-dot.online) {
  background: rgb(16, 185, 129);
}

:global(.project-status-dot.offline) {
  background: rgb(163, 163, 163);
}

@media (max-width: 1024px) {
  .project-analysis-page {
    grid-template-columns: 1fr;
  }

  .project-analysis-header {
    flex-direction: column;
    align-items: stretch;
  }

  .project-analysis-actions {
    justify-content: stretch;
  }

  .project-analysis-selector {
    width: 100%;
  }
}
</style>
