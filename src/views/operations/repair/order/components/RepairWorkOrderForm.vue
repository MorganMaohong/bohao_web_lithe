<script setup lang="ts">
import type { FormInst, FormRules, UploadFileInfo } from 'naive-ui'
import { Icon } from '@iconify/vue'
import {
  NButton,
  NCarousel,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NModal,
  NSelect,
  NSpin,
  NText,
  NUpload,
  useMessage,
} from 'naive-ui'
import { computed, onMounted, reactive, ref } from 'vue'

import {
  fetchRepairWorkOrderForm,
  fetchRepairWorkOrderLeaderOptions,
  saveRepairWorkOrder,
  type RepairWorkOrderForm,
} from '@/api'
import { uploadSystemFile } from '@/api/systemUser'

const props = defineProps<{
  uid?: string
}>()

const emit = defineEmits<{
  close: []
}>()

const message = useMessage()
const formRef = ref<FormInst | null>(null)
const loading = ref(false)
const saving = ref(false)
const uploading = ref(false)
const fileList = ref<UploadFileInfo[]>([])
const previewVisible = ref(false)
const previewIndex = ref(0)

const form = reactive<RepairWorkOrderForm>({
  images: '[]',
  leaderUid: '',
  level: '',
  name: '',
  phone: '',
  projectUid: '',
  remark: '',
})

const rules: FormRules = {
  name: { required: true, message: '请输入工单名称', trigger: ['input', 'blur'] },
  projectUid: { required: true, message: '请选择项目', trigger: 'change' },
  leaderUid: { required: true, message: '请选择负责人', trigger: 'change' },
  level: { required: true, message: '请选择紧急程度', trigger: 'change' },
  phone: {
    required: true,
    validator: (_rule, value: string) => {
      if (!value) return new Error('请输入联系电话')
      const mobile = /^1[3-9]\d{9}$/
      const phone = /^(\d{3,4}-?)?\d{7,8}$/
      return mobile.test(value) || phone.test(value) ? true : new Error('请输入正确的手机或座机号码')
    },
    trigger: ['input', 'blur'],
  },
  remark: { required: true, message: '请输入问题描述', trigger: ['input', 'blur'] },
}

const previewImageUrls = computed(() => fileList.value.map((item) => item.url).filter(Boolean) as string[])

function assignForm(data: RepairWorkOrderForm) {
  form.uid = data.uid || null
  form.images = data.images || '[]'
  form.leaderOption = data.leaderOption || []
  form.leaderUid = data.leaderUid || ''
  form.level = data.level || ''
  form.name = data.name || ''
  form.phone = data.phone || ''
  form.projectOption = data.projectOption || []
  form.projectUid = data.projectUid || ''
  form.remark = data.remark || ''
  form.severityTypeOption = data.severityTypeOption || []
  fileList.value = parseFileList(data.images)
}

function parseFileList(images?: string) {
  if (!images) return []
  try {
    return (JSON.parse(images) as string[]).map((url) => ({
      id: url,
      name: url.split('/').pop() || 'image',
      status: 'finished' as const,
      url,
    }))
  } catch {
    return []
  }
}

async function loadForm() {
  loading.value = true
  try {
    const data = await fetchRepairWorkOrderForm(props.uid)
    assignForm(data)
    if (form.projectUid && (!form.leaderOption || !form.leaderOption.length)) {
      form.leaderOption = await fetchRepairWorkOrderLeaderOptions(form.projectUid)
    }
  } finally {
    loading.value = false
  }
}

async function handleProjectChange(value: string | null) {
  form.projectUid = value || ''
  form.leaderUid = ''
  form.leaderOption = value ? await fetchRepairWorkOrderLeaderOptions(value) : []
}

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
    fileList.value = [
      ...fileList.value,
      {
        id: url,
        name: options.file.name || url.split('/').pop() || 'image',
        status: 'finished',
        url,
      },
    ]
  } finally {
    uploading.value = false
  }

  return false
}

function removeImage(index: number) {
  fileList.value.splice(index, 1)
}

function openPreview(index: number) {
  previewIndex.value = index
  previewVisible.value = true
}

function handlePreviewPageChange(index: number) {
  previewIndex.value = index
}

async function submit() {
  await formRef.value?.validate()
  saving.value = true
  try {
    form.images = JSON.stringify(previewImageUrls.value)
    await saveRepairWorkOrder(form)
    emit('close')
  } finally {
    saving.value = false
  }
}

onMounted(loadForm)
</script>

<template>
  <NSpin :show="loading">
    <NForm
      ref="formRef"
      :model="form"
      :rules="rules"
      label-placement="top"
    >
      <NGrid
        :cols="2"
        x-gap="12"
        y-gap="12"
      >
        <NGi>
          <NFormItem
            label="工单名称"
            path="name"
          >
            <NInput
              v-model:value="form.name"
              placeholder="请输入工单名称"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem
            label="所属项目"
            path="projectUid"
          >
            <NSelect
              v-model:value="form.projectUid"
              placeholder="请选择项目"
              :options="form.projectOption || []"
              @update:value="handleProjectChange"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem
            label="当前负责人"
            path="leaderUid"
          >
            <NSelect
              v-model:value="form.leaderUid"
              placeholder="请选择负责人"
              :options="form.leaderOption || []"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem
            label="紧急程度"
            path="level"
          >
            <NSelect
              v-model:value="form.level"
              placeholder="请选择紧急程度"
              :options="form.severityTypeOption || []"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem
            label="联系电话"
            path="phone"
          >
            <NInput
              v-model:value="form.phone"
              placeholder="请输入联系电话"
            />
          </NFormItem>
        </NGi>
        <NGi :span="2">
          <NFormItem label="工单图片">
            <div class="repair-order-upload-wall">
              <div class="repair-order-upload-wall-header">
                <div class="repair-order-upload-wall-title">现场照片</div>
                <NText depth="3">
                  建议上传设备现场、故障点位与处理结果图片
                </NText>
              </div>

              <div class="repair-order-upload-grid">
                <NUpload
                  :default-upload="false"
                  :show-file-list="false"
                  accept="image/*"
                  class="repair-order-upload-control"
                  @before-upload="uploadImage"
                >
                  <div class="repair-order-upload-trigger">
                    <div class="repair-order-upload-trigger-icon">
                      <Icon icon="ph:plus" />
                    </div>
                    <div class="repair-order-upload-trigger-title">
                      {{ uploading ? '上传中...' : '添加图片' }}
                    </div>
                    <NText
                      depth="3"
                      class="repair-order-upload-trigger-note"
                    >
                      支持 JPG、PNG、WEBP，单张不超过 10MB
                    </NText>
                  </div>
                </NUpload>
                <div
                  v-for="(item, index) in fileList"
                  :key="item.id || item.url || index"
                  class="repair-order-image-item"
                  @click="openPreview(index)"
                >
                  <img
                    :src="item.url || ''"
                    alt=""
                  />
                  <div class="repair-order-image-overlay">
                    <div class="repair-order-image-name">
                      图片 {{ index + 1 }}
                    </div>
                    <button
                      type="button"
                      class="repair-order-image-remove"
                      @click.stop="removeImage(index)"
                    >
                      <Icon icon="ph:trash" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </NFormItem>
        </NGi>
        <NGi :span="2">
          <NFormItem
            label="问题描述"
            path="remark"
          >
            <NInput
              v-model:value="form.remark"
              type="textarea"
              :rows="5"
              placeholder="请输入问题描述"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <div class="repair-order-form-footer">
        <NButton @click="emit('close')">
          取消
        </NButton>
        <NButton
          type="primary"
          :loading="saving"
          @click="submit"
        >
          保存工单
        </NButton>
      </div>
    </NForm>
  </NSpin>

  <NModal
    v-model:show="previewVisible"
    preset="card"
    class="repair-order-preview-modal"
    title="图片预览"
    :bordered="false"
  >
    <div class="repair-order-preview-header">
      <div class="repair-order-preview-count">
        {{ previewIndex + 1 }} / {{ previewImageUrls.length }}
      </div>
    </div>
    <NCarousel
      :current-index="previewIndex"
      show-arrow
      draggable
      dot-type="line"
      class="repair-order-preview-carousel"
      @update:current-index="handlePreviewPageChange"
    >
      <div
        v-for="(url, index) in previewImageUrls"
        :key="`${url}-${index}`"
        class="repair-order-preview-slide"
      >
        <img
          :src="url"
          :alt="`预览图片 ${index + 1}`"
          class="repair-order-preview-image"
        />
      </div>
    </NCarousel>
  </NModal>
</template>

<style scoped>
.repair-order-upload-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(144px, 144px));
  gap: 12px;
  align-items: start;
}

.repair-order-upload-wall {
  display: grid;
  gap: 12px;
  width: 100%;
  padding: 14px;
  border: 1px solid rgba(226, 232, 240, 1);
  border-radius: 10px;
  background: rgb(248, 250, 252);
}

.repair-order-upload-wall-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.repair-order-upload-wall-title {
  font-size: 14px;
  font-weight: 600;
  color: rgb(38, 38, 38);
}

.repair-order-upload-control {
  display: block;
  width: 144px;
}

.repair-order-upload-control :deep(.n-upload-trigger) {
  display: block;
  width: 144px;
}

.repair-order-upload-trigger {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 144px;
  height: 144px;
  padding: 12px;
  gap: 8px;
  border: 1px dashed rgba(148, 163, 184, 0.8);
  border-radius: 8px;
  color: rgb(82, 82, 91);
  background: rgba(255, 255, 255, 0.9);
  cursor: pointer;
  transition: border-color 0.2s ease, background-color 0.2s ease;
}

.repair-order-upload-trigger:hover {
  border-color: rgb(59, 130, 246);
  background: rgb(248, 250, 255);
}

.repair-order-upload-trigger-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 999px;
  background: rgba(59, 130, 246, 0.08);
  color: rgb(37, 99, 235);
  font-size: 20px;
}

.repair-order-upload-trigger-title {
  font-size: 14px;
  font-weight: 600;
  color: rgb(38, 38, 38);
}

.repair-order-upload-trigger-note {
  font-size: 12px;
  text-align: center;
  line-height: 1.5;
}

.repair-order-image-item {
  position: relative;
  overflow: hidden;
  width: 144px;
  height: 144px;
  border: 1px solid rgba(229, 231, 235, 1);
  border-radius: 8px;
  background: rgb(255, 255, 255);
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
  cursor: pointer;
}

.repair-order-image-item img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.repair-order-image-overlay {
  position: absolute;
  inset: auto 0 0 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px;
  background: linear-gradient(180deg, transparent 0%, rgba(15, 23, 42, 0.72) 100%);
}

.repair-order-image-name {
  min-width: 0;
  overflow: hidden;
  color: rgb(255, 255, 255);
  font-size: 12px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.repair-order-image-remove {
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
  transition: background-color 0.2s ease;
}

.repair-order-image-remove:hover {
  background: rgba(239, 68, 68, 0.85);
}

.repair-order-preview-modal {
  width: min(960px, calc(100vw - 32px));
}

.repair-order-preview-header {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 12px;
}

.repair-order-preview-count {
  font-size: 13px;
  color: rgb(115, 115, 115);
}

.repair-order-preview-carousel {
  height: min(72vh, 720px);
}

.repair-order-preview-slide {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  overflow: hidden;
  border-radius: 10px;
  background: rgb(245, 245, 245);
}

.repair-order-preview-image {
  display: block;
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.repair-order-form-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 12px;
}
</style>
