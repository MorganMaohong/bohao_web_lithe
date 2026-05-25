<script setup lang="ts">
import { Icon } from '@iconify/vue'
import {
  NButton,
  NCard,
  NEmpty,
  NGrid,
  NGi,
  NPagination,
  NScrollbar,
  NSpace,
  NSpin,
} from 'naive-ui'
import { computed, nextTick, onActivated, onBeforeUnmount, onMounted, reactive, ref, useTemplateRef, watch } from 'vue'

import ProjectSideTreePanel from '@/components/business/ProjectSideTreePanel.vue'
import { fetchProjectDisplayMultiple } from '@/api'
import type { Project, ProjectTreeOption } from '@/api'
import { toRefsProjectStore, useProjectStore } from '@/stores'
import { appendAccessTokenToUrl } from '@/utils/system-link'
import { toRefsPreferencesStore } from '@/stores'

const { isDark } = toRefsPreferencesStore()
const projectStore = useProjectStore()
const { selectedProjectUid, selectedProjectName, selectedProjectIsGroup } = toRefsProjectStore()

const loading = ref(false)
const projectTreePanelRef = useTemplateRef<InstanceType<typeof ProjectSideTreePanel>>('projectTreePanelRef')
const selectedIsGroup = computed({
  get: () => selectedProjectIsGroup.value,
  set: (value: boolean) => {
    projectStore.selectProject(selectedProjectUid.value, selectedProjectName.value, value)
  },
})
const displayUrl = ref('')
const frameKey = ref('')
const multipleData = ref<Array<Project & { url: string }>>([])
const groupGridCols = ref(2)
const cardHeight = ref(320)
const contentRef = ref<HTMLElement | null>(null)

const pager = reactive({
  currentPage: 1,
  pageSize: 4,
  total: 0,
})

const pageSizes = [4, 6, 10, 20, 50]
const isProjectMode = computed(() => !!selectedProjectUid.value && !selectedIsGroup.value)
const isGroupMode = computed(() => !!selectedProjectUid.value && selectedIsGroup.value)
const visibleProjects = computed(() => {
  const start = (pager.currentPage - 1) * pager.pageSize
  return multipleData.value.slice(start, start + pager.pageSize)
})

function currentBaseUrl(envValue: string | undefined) {
  if (!envValue) return ''
  return import.meta.env.MODE === 'production' ? `${location.origin}${envValue}` : envValue
}

async function buildDisplayUrl(projectUid: string) {
  const baseUrl = currentBaseUrl(import.meta.env.VITE_DISPLAY_PATH)
  if (!baseUrl) return ''
  const params = new URLSearchParams({ projectUid })
  return appendAccessTokenToUrl(`${baseUrl}?${params.toString()}`)
}

async function buildEditUrl(projectUid: string) {
  const baseUrl = currentBaseUrl(import.meta.env.VITE_EDIT_PATH)
  if (!baseUrl) return ''
  const params = new URLSearchParams({ projectUid })
  return appendAccessTokenToUrl(`${baseUrl}?${params.toString()}`)
}

async function loadSelectedMonitor(forceReloadFrame = false) {
  if (!selectedProjectUid.value) {
    displayUrl.value = ''
    frameKey.value = ''
    multipleData.value = []
    pager.total = 0
    return
  }
  loading.value = true
  try {
    if (selectedIsGroup.value) {
      const projects = await fetchProjectDisplayMultiple(selectedProjectUid.value)
      multipleData.value = await Promise.all(
        projects.map(async (project) => ({
          ...project,
          url: await buildDisplayUrl(project.uid || ''),
        })),
      )
      pager.currentPage = 1
      pager.total = multipleData.value.length
      await nextTick()
      syncGroupLayout()
    } else {
      displayUrl.value = await buildDisplayUrl(selectedProjectUid.value)
      frameKey.value = forceReloadFrame ? `${selectedProjectUid.value}-${Date.now()}` : selectedProjectUid.value
      multipleData.value = []
      pager.total = 0
    }
  } finally {
    loading.value = false
  }
}

function syncGroupLayout() {
  if (!selectedIsGroup.value) return
  const width = contentRef.value?.clientWidth || window.innerWidth
  const pageSize = pager.pageSize

  if (pageSize <= 4) {
    groupGridCols.value = width >= 900 ? 2 : 1
  } else if (pageSize <= 6) {
    groupGridCols.value = width >= 1600 ? 3 : width >= 900 ? 2 : 1
  } else {
    groupGridCols.value = width >= 1800 ? 4 : width >= 1400 ? 3 : width >= 900 ? 2 : 1
  }

  const rows = Math.max(1, Math.ceil(Math.min(pageSize, 4) / groupGridCols.value))
  const availableHeight = Math.max((contentRef.value?.clientHeight || 640) - 78 - Math.max(rows - 1, 0) * 12, 240)
  cardHeight.value = Math.max(Math.floor(availableHeight / rows), 260)
}

function handlePageChange(page: number) {
  pager.currentPage = page
  nextTick(syncGroupLayout)
}

function handlePageSizeChange(pageSize: number) {
  pager.pageSize = pageSize
  pager.currentPage = 1
  nextTick(syncGroupLayout)
}

function jumpToProject(project: Project) {
  projectTreePanelRef.value?.selectByValue(project.uid || '', project.name || '', false)
}

async function editProject(projectUid = selectedProjectUid.value) {
  if (!projectUid) return
  const nextUrl = await buildEditUrl(projectUid)
  if (!nextUrl) return
  window.open(nextUrl, '_blank', 'noopener,noreferrer')
}

watch(
  [selectedProjectUid, selectedIsGroup],
  () => {
    loadSelectedMonitor()
  },
  { immediate: true },
)

onMounted(() => {
  window.addEventListener('resize', syncGroupLayout)
})

onActivated(() => {
  loadSelectedMonitor(true)
  nextTick(syncGroupLayout)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', syncGroupLayout)
})
</script>

<template>
  <div
    class="project-monitor-page"
    :class="{ 'project-monitor-page--dark': isDark }"
  >
    <ProjectSideTreePanel
      ref="projectTreePanelRef"
      :dark="isDark"
    />

    <main
      ref="contentRef"
      class="monitor-content"
    >
      <header class="monitor-header">
        <div class="monitor-title">
          <Icon
            icon="ph:monitor"
            class="monitor-title-icon"
          />
          <div>
            <div class="text-base font-medium">设备监控</div>
            <div class="text-xs text-neutral-400">{{ selectedProjectName || '请选择项目' }}</div>
          </div>
        </div>
        <NSpace>
          <NButton
            type="primary"
            secondary
            :disabled="!isProjectMode"
            @click="editProject()"
          >
            编辑组态
          </NButton>
        </NSpace>
      </header>

      <NEmpty
        v-if="!selectedProjectUid"
        class="mt-16"
        description="请选择项目或项目分组"
      />

      <NSpin
        v-else
        :show="loading"
        class="monitor-spin"
        content-class="monitor-spin-content"
      >
        <NCard
          v-if="isProjectMode"
          :bordered="false"
          class="monitor-frame-card"
        >
          <iframe
            :key="frameKey"
            :src="displayUrl"
            allowfullscreen
            class="monitor-frame"
          />
        </NCard>

        <div
          v-else-if="isGroupMode"
          class="monitor-group"
        >
          <NScrollbar class="monitor-group-scroll">
            <NGrid
              :cols="groupGridCols"
              :x-gap="12"
              :y-gap="12"
            >
              <NGi
                v-for="item in visibleProjects"
                :key="item.uid || item.name"
              >
                <NCard
                  class="monitor-mini-card"
                  :style="{ height: `${cardHeight}px` }"
                  :bordered="false"
                  size="small"
                >
                  <template #header>
                    <NButton
                      text
                      type="primary"
                      @click="jumpToProject(item)"
                    >
                      {{ item.name || '-' }}
                    </NButton>
                  </template>
                  <template #header-extra>
                    <NButton
                      text
                      type="primary"
                      @click="editProject(item.uid || '')"
                    >
                      编辑
                    </NButton>
                  </template>
                  <iframe
                    :src="item.url"
                    loading="lazy"
                    allowfullscreen
                    class="monitor-frame"
                  />
                </NCard>
              </NGi>
            </NGrid>
            <NEmpty
              v-if="!visibleProjects.length"
              description="暂无项目组态"
            />
          </NScrollbar>
          <footer class="monitor-footer">
            <NPagination
              v-model:page="pager.currentPage"
              v-model:page-size="pager.pageSize"
              show-size-picker
              :item-count="pager.total"
              :page-sizes="pageSizes"
              @update:page="handlePageChange"
              @update:page-size="handlePageSizeChange"
            />
          </footer>
        </div>
      </NSpin>
    </main>
  </div>
</template>

<style scoped>
.project-monitor-page {
  display: grid;
  grid-template-columns: 300px minmax(0, 1fr);
  gap: 12px;
  height: 100%;
  min-height: 0;
  max-height: 100%;
  padding: 12px;
  overflow: hidden;
  background: rgb(250, 250, 250);
  box-sizing: border-box;
}

.project-monitor-page--dark {
  background: rgb(23, 23, 23);
}

.monitor-content {
  min-height: 0;
  border-radius: 8px;
  background: rgb(255, 255, 255);
  box-shadow: 0 8px 28px rgba(15, 23, 42, 0.06);
  overflow: hidden;
}

.tree-prefix-icon {
  display: inline-block;
  width: 16px;
  height: 16px;
  color: rgb(2, 132, 199);
}

.monitor-content {
  display: flex;
  flex-direction: column;
}

.monitor-header {
  flex: 0 0 auto;
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: center;
  padding: 16px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.16);
}

.monitor-title {
  display: flex;
  gap: 12px;
  align-items: center;
}

.monitor-title-icon {
  box-sizing: border-box;
  width: 38px;
  height: 38px;
  padding: 8px;
  border-radius: 8px;
  background: rgba(14, 165, 233, 0.12);
  color: rgb(2, 132, 199);
}

.monitor-spin,
.monitor-spin :deep(.n-spin-container),
.monitor-spin :deep(.n-spin-content),
.monitor-spin :deep(.monitor-spin-content) {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  flex: 1 1 auto;
}

.monitor-frame-card {
  display: flex;
  flex: 1 1 auto;
  height: 100%;
  min-height: 0;
  overflow: hidden;
}

.monitor-frame-card :deep(.n-card__content),
.monitor-frame-card :deep(.n-card-content) {
  display: flex;
  flex: 1 1 auto;
  height: 100%;
  min-height: 0;
  padding: 0;
}

.monitor-frame {
  display: block;
  flex: 1 1 auto;
  width: 100%;
  height: 100%;
  min-height: 0;
  border: 0;
}

.monitor-group {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  padding: 12px;
}

.monitor-group-scroll {
  min-height: 0;
  flex: 1 1 auto;
}

.monitor-mini-card {
  overflow: hidden;
  border: 1px solid rgba(148, 163, 184, 0.18);
}

.monitor-mini-card :deep(.n-card__content),
.monitor-mini-card :deep(.n-card-content) {
  height: calc(100% - 48px);
  padding: 0;
}

.monitor-footer {
  flex: 0 0 auto;
  display: flex;
  justify-content: flex-end;
  padding-top: 10px;
}

.project-monitor-page--dark .monitor-content {
  background: rgb(38, 38, 38);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.24);
}

.project-monitor-page--dark .monitor-header {
  border-bottom-color: rgba(82, 82, 91, 0.84);
}

.project-monitor-page--dark .monitor-title-icon {
  background: rgba(14, 165, 233, 0.16);
  color: rgb(56, 189, 248);
}

.project-monitor-page--dark .monitor-mini-card {
  border-color: rgba(82, 82, 91, 0.84);
  background: rgb(30, 41, 59);
}

.project-monitor-page--dark .monitor-frame-card {
  background: rgb(15, 23, 42);
}

.project-monitor-page--dark :deep(.n-card) {
  --n-color: rgb(30, 41, 59);
  --n-color-embedded: rgb(30, 41, 59);
  --n-text-color: rgb(228, 228, 231);
  --n-title-text-color: rgb(244, 244, 245);
}

.project-monitor-page--dark :deep(.n-empty) {
  --n-icon-color: rgb(115, 115, 115);
  --n-text-color: rgb(161, 161, 170);
}

.project-monitor-page--dark :deep(.n-pagination .n-pagination-item),
.project-monitor-page--dark :deep(.n-pagination .n-pagination-item-link) {
  background: rgb(39, 39, 42);
}

@media (max-width: 760px) {
  .project-monitor-page {
    grid-template-columns: 1fr;
    overflow: auto;
  }
}
</style>
