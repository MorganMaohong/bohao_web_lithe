<script setup lang="ts">
import { NEmpty } from 'naive-ui'
import { computed, ref, watch } from 'vue'

import { getSubsystemToken } from '@/utils/subsystem-token'
import { appendAccessTokenToUrl } from '@/utils/system-link'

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

async function buildPreviewUrl() {
  if (!hasPreviewTarget.value || !previewBasePath.value) return ''

  const query = new URLSearchParams({
    projectUid: props.projectUid,
    previewScaleType: 'full',
  })

  const rawUrl = `${previewBasePath.value}/${props.previewId}?${query.toString()}`
  return appendAccessTokenToUrl(rawUrl)
}

async function postPreviewSwitch() {
  if (!hasPreviewTarget.value || !iframeRef.value?.contentWindow) return

  const accessToken = await getSubsystemToken('goview')

  iframeRef.value.contentWindow.postMessage(
    {
      type: 'bohao-analysis-preview-switch',
      payload: {
        accessToken,
        previewId: props.previewId,
        projectUid: props.projectUid,
      },
    },
    getPreviewOrigin(),
  )
}

async function syncPreview() {
  const nextUrl = await buildPreviewUrl()

  if (!nextUrl) {
    url.value = ''
    iframeLoaded.value = false
    return
  }

  if (!url.value || !iframeLoaded.value) {
    url.value = nextUrl
    return
  }

  await postPreviewSwitch()
}

function onFrameLoaded() {
  iframeLoaded.value = true
  void postPreviewSwitch()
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
