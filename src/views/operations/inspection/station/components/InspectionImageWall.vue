<script setup lang="ts">
import { Icon } from '@iconify/vue'
import type { UploadFileInfo } from 'naive-ui'
import { NCarousel, NModal, NText, NUpload, useMessage } from 'naive-ui'
import { computed, ref } from 'vue'

import { uploadSystemFile } from '@/api/systemUser'

const props = withDefaults(
  defineProps<{
    editable?: boolean
    images?: string[]
    title?: string
  }>(),
  {
    editable: false,
    images: () => [],
    title: '照片',
  },
)

const emit = defineEmits<{
  'update:images': [string[]]
}>()

const message = useMessage()
const uploading = ref(false)
const previewVisible = ref(false)
const previewIndex = ref(0)

const images = computed({
  get: () => props.images || [],
  set: (value: string[]) => emit('update:images', value),
})

function validateImage(file: File) {
  if (!file.type.startsWith('image/')) {
    message.error('只支持上传图片')
    return false
  }
  if (file.size > 10 * 1024 * 1024) {
    message.error('图片大小不能超过 10MB')
    return false
  }
  return true
}

async function uploadImage(options: { file: UploadFileInfo; fileList: UploadFileInfo[] }) {
  const rawFile = options.file.file
  if (!rawFile || !validateImage(rawFile)) return false

  uploading.value = true
  try {
    const url = await uploadSystemFile(rawFile)
    images.value = [...images.value, url]
  } finally {
    uploading.value = false
  }

  return false
}

function removeImage(index: number) {
  images.value = images.value.filter((_, current) => current !== index)
}

function openPreview(index: number) {
  previewIndex.value = index
  previewVisible.value = true
}
</script>

<template>
  <div class="inspection-image-wall">
    <div
      v-if="title"
      class="inspection-image-wall__header"
    >
      <div class="inspection-image-wall__title">{{ title }}</div>
      <NText
        v-if="editable"
        depth="3"
      >
        支持 JPG、PNG、WEBP，单张不超过 10MB
      </NText>
    </div>

    <div class="inspection-image-wall__grid">
      <NUpload
        v-if="editable"
        :default-upload="false"
        :show-file-list="false"
        accept="image/*"
        class="inspection-image-wall__upload"
        @before-upload="uploadImage"
      >
        <div class="inspection-image-wall__upload-trigger">
          <div class="inspection-image-wall__upload-icon">
            <Icon :icon="uploading ? 'ph:spinner-gap' : 'ph:plus'" :class="{ 'is-spinning': uploading }" />
          </div>
          <div class="inspection-image-wall__upload-title">{{ uploading ? '上传中...' : '添加图片' }}</div>
        </div>
      </NUpload>

      <div
        v-for="(url, index) in images"
        :key="`${url}-${index}`"
        class="inspection-image-wall__item"
        @click="openPreview(index)"
      >
        <img
          :src="url"
          :alt="`${title} ${index + 1}`"
        />
        <div class="inspection-image-wall__overlay">
          <div class="inspection-image-wall__name">图片 {{ index + 1 }}</div>
          <button
            v-if="editable"
            type="button"
            class="inspection-image-wall__remove"
            @click.stop="removeImage(index)"
          >
            <Icon icon="ph:trash" />
          </button>
        </div>
      </div>
    </div>

    <NModal
      v-model:show="previewVisible"
      preset="card"
      class="inspection-image-wall__preview-modal"
      title="图片预览"
      :bordered="false"
    >
      <div class="inspection-image-wall__preview-head">
        <div>{{ previewIndex + 1 }} / {{ images.length }}</div>
      </div>
      <NCarousel
        :current-index="previewIndex"
        show-arrow
        draggable
        dot-type="line"
        class="inspection-image-wall__preview-carousel"
        @update:current-index="(index) => (previewIndex = index)"
      >
        <div
          v-for="(url, index) in images"
          :key="`${url}-preview-${index}`"
          class="inspection-image-wall__preview-slide"
        >
          <img
            :src="url"
            :alt="`预览图片 ${index + 1}`"
            class="inspection-image-wall__preview-image"
          />
        </div>
      </NCarousel>
    </NModal>
  </div>
</template>

<style scoped>
.inspection-image-wall {
  display: grid;
  gap: 10px;
}

.inspection-image-wall__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.inspection-image-wall__title {
  font-size: 14px;
  font-weight: 600;
  color: rgb(38, 38, 38);
}

.inspection-image-wall__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(136px, 136px));
  gap: 12px;
}

.inspection-image-wall__upload {
  display: block;
  width: 136px;
}

.inspection-image-wall__upload :deep(.n-upload-trigger) {
  display: block;
  width: 136px;
}

.inspection-image-wall__upload-trigger,
.inspection-image-wall__item {
  position: relative;
  overflow: hidden;
  width: 136px;
  height: 136px;
  border-radius: 8px;
}

.inspection-image-wall__upload-trigger {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border: 1px dashed rgba(148, 163, 184, 0.8);
  background: rgb(255, 255, 255);
  cursor: pointer;
  transition: border-color 0.2s ease, background-color 0.2s ease;
}

.inspection-image-wall__upload-trigger:hover {
  border-color: rgb(59, 130, 246);
  background: rgb(248, 250, 255);
}

.inspection-image-wall__upload-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 999px;
  background: rgba(59, 130, 246, 0.08);
  color: rgb(37, 99, 235);
  font-size: 18px;
}

.inspection-image-wall__upload-title {
  font-size: 13px;
  font-weight: 600;
}

.inspection-image-wall__item {
  border: 1px solid rgba(229, 231, 235, 1);
  background: rgb(255, 255, 255);
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
  cursor: pointer;
}

.inspection-image-wall__item img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.inspection-image-wall__overlay {
  position: absolute;
  inset: auto 0 0 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px;
  background: linear-gradient(180deg, transparent 0%, rgba(15, 23, 42, 0.72) 100%);
}

.inspection-image-wall__name {
  overflow: hidden;
  color: rgb(255, 255, 255);
  font-size: 12px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.inspection-image-wall__remove {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.18);
  color: rgb(255, 255, 255);
  cursor: pointer;
  backdrop-filter: blur(6px);
}

.inspection-image-wall__remove:hover {
  background: rgba(239, 68, 68, 0.85);
}

.inspection-image-wall__preview-modal {
  width: min(960px, calc(100vw - 32px));
}

.inspection-image-wall__preview-head {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 12px;
  font-size: 13px;
  color: rgb(115, 115, 115);
}

.inspection-image-wall__preview-carousel {
  height: min(72vh, 720px);
}

.inspection-image-wall__preview-slide {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  border-radius: 10px;
  overflow: hidden;
  background: rgb(245, 245, 245);
}

.inspection-image-wall__preview-image {
  display: block;
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.is-spinning {
  animation: inspection-image-wall-spin 1s linear infinite;
}

@keyframes inspection-image-wall-spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
</style>
