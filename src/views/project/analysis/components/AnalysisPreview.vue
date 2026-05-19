<script setup lang="ts">
import { NEmpty } from 'naive-ui'
import { computed, ref, watch } from 'vue'

import { getToken } from '@/utils/cache/cookies'

const props = defineProps<{
  previewId: string
  projectUid: string
  selectedIsGroup: boolean
}>()

const iframeRef = ref<HTMLIFrameElement | null>(null)
const iframeLoaded = ref(false)
const url = ref('')

const previewBasePath = computed(() => {
  const path = import.meta.env.VITE_ANALYSIS_PREVIEW_PATH || ''
  if (!path) return ''

  if (import.meta.env.MODE === 'development' || /^https?:\/\//.test(path)) {
    return path
  }

  return `${location.origin}${path}`
})

const hasPreviewTarget = computed(() => Boolean(props.previewId && props.projectUid && !props.selectedIsGroup))

function getPreviewOrigin() {
  try {
    return new URL(previewBasePath.value, location.origin).origin
  } catch {
    return '*'
  }
}

function buildPreviewUrl() {
  if (!hasPreviewTarget.value || !previewBasePath.value) return ''

  const query = new URLSearchParams({
    projectUid: props.projectUid,
    previewScaleType: 'full',
  })

  const token = getToken()
  if (token) {
    query.set('accessToken', token)
  }

  return `${previewBasePath.value}/${props.previewId}?${query.toString()}`
}

function postPreviewSwitch() {
  if (!hasPreviewTarget.value || !iframeRef.value?.contentWindow) return

  iframeRef.value.contentWindow.postMessage(
    {
      type: 'bohao-analysis-preview-switch',
      payload: {
        accessToken: getToken(),
        previewId: props.previewId,
        projectUid: props.projectUid,
      },
    },
    getPreviewOrigin(),
  )
}

function syncPreview() {
  const nextUrl = buildPreviewUrl()

  if (!nextUrl) {
    url.value = ''
    iframeLoaded.value = false
    return
  }

  if (!url.value || !iframeLoaded.value) {
    url.value = nextUrl
    return
  }

  postPreviewSwitch()
}

function onFrameLoaded() {
  iframeLoaded.value = true
  postPreviewSwitch()
}

watch(
  () => [props.previewId, props.projectUid, props.selectedIsGroup],
  () => {
    syncPreview()
  },
  { immediate: true },
)
</script>

<template>
  <div
    v-if="hasPreviewTarget"
    class="analysis-preview"
  >
    <iframe
      v-if="url"
      ref="iframeRef"
      :key="url"
      :src="url"
      class="analysis-preview-frame"
      allowfullscreen
      @load="onFrameLoaded"
    />
  </div>
  <div
    v-else
    class="analysis-preview-empty"
  >
    <NEmpty description="请选择具体项目查看报表" />
  </div>
</template>

<style scoped>
.analysis-preview {
  height: 100%;
  min-height: 0;
  overflow: hidden;
  background: rgb(255, 255, 255);
}

.analysis-preview-frame {
  width: 100%;
  height: 100%;
  border: 0;
}

.analysis-preview-empty {
  display: flex;
  height: 100%;
  min-height: 24rem;
  align-items: center;
  justify-content: center;
}

:global(.dark) .analysis-preview {
  background: rgb(23, 23, 23);
}
</style>
