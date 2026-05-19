<script setup lang="ts">
import type { FormInst, FormRules } from 'naive-ui'
import { NButton, NForm, NFormItem, NGi, NGrid, NInput, NSelect, NSpin } from 'naive-ui'
import { computed, onMounted, reactive, ref } from 'vue'

import {
  fetchFactoryAppearanceForm,
  INSPECTION_PROJECT_CUSTOM,
  saveFactoryAppearance,
  type FactoryAppearanceForm,
} from '@/api'
import InspectionImageWall from '@/views/operations/inspection/station/components/InspectionImageWall.vue'

import { FACTORY_APPEARANCE_IMAGE_GROUPS, type FactoryAppearanceImageField } from '../constants'

const props = defineProps<{
  groupUid: string
  uid?: string
}>()

const emit = defineEmits<{
  close: []
}>()

const formRef = ref<FormInst | null>(null)
const loading = ref(false)
const saving = ref(false)

const form = reactive<FactoryAppearanceForm>({
  artificialWetlandImageList: [],
  basinImageList: [],
  biochemicalPoolSurfaceImageList: [],
  customProjectName: '',
  dosingRoomImageList: [],
  dutyRoomImageList: [],
  fanRoomImageList: [],
  groupUid: '',
  hazardousWasteRoomImageList: [],
  inFluentCoarseScreenImageList: [],
  name: '',
  onlineMonitoringImageList: [],
  phone: '',
  powerDistributionRoomImageList: [],
  projectOptions: [],
  projectUid: '',
  scale: '',
  siteGroundImageList: [],
  technology: '',
})

const rules: FormRules = {
  projectUid: { required: true, message: '请选择厂站', trigger: 'change' },
  customProjectName: {
    required: true,
    trigger: ['input', 'blur'],
    validator: (_rule, value: string) => {
      if (form.projectUid !== INSPECTION_PROJECT_CUSTOM) return true
      return value ? true : new Error('请输入自定义厂站名称')
    },
  },
}

const showCustomProjectName = computed(() => form.projectUid === INSPECTION_PROJECT_CUSTOM)

function normalizeImageLists(data: FactoryAppearanceForm) {
  FACTORY_APPEARANCE_IMAGE_GROUPS.forEach(({ field }) => {
    const value = data[field]
    ;(data as Record<string, unknown>)[field] = Array.isArray(value) ? value : []
  })
  return data
}

function assignForm(data: FactoryAppearanceForm) {
  const normalized = normalizeImageLists(data)
  form.uid = normalized.uid || null
  form.artificialWetlandImageList = normalized.artificialWetlandImageList || []
  form.basinImageList = normalized.basinImageList || []
  form.biochemicalPoolSurfaceImageList = normalized.biochemicalPoolSurfaceImageList || []
  form.customProjectName = normalized.customProjectName || ''
  form.dosingRoomImageList = normalized.dosingRoomImageList || []
  form.dutyRoomImageList = normalized.dutyRoomImageList || []
  form.fanRoomImageList = normalized.fanRoomImageList || []
  form.groupUid = props.groupUid
  form.hazardousWasteRoomImageList = normalized.hazardousWasteRoomImageList || []
  form.inFluentCoarseScreenImageList = normalized.inFluentCoarseScreenImageList || []
  form.name = normalized.name || ''
  form.onlineMonitoringImageList = normalized.onlineMonitoringImageList || []
  form.phone = normalized.phone || ''
  form.powerDistributionRoomImageList = normalized.powerDistributionRoomImageList || []
  form.projectOptions = normalized.projectOptions || []
  form.projectUid = normalized.projectUid || ''
  form.scale = normalized.scale || ''
  form.siteGroundImageList = normalized.siteGroundImageList || []
  form.technology = normalized.technology || ''
}

async function loadForm() {
  loading.value = true
  try {
    assignForm(await fetchFactoryAppearanceForm(props.uid))
  } finally {
    loading.value = false
  }
}

async function submit() {
  await formRef.value?.validate()
  saving.value = true
  try {
    form.groupUid = props.groupUid
    await saveFactoryAppearance(normalizeImageLists(form))
    emit('close')
  } finally {
    saving.value = false
  }
}

function modelValueFor(field: FactoryAppearanceImageField) {
  return computed({
    get: () => (form[field] as string[] | undefined) || [],
    set: (value: string[]) => {
      ;(form as Record<string, unknown>)[field] = value
    },
  })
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
        <NGi :span="2">
          <NFormItem
            label="厂站"
            path="projectUid"
          >
            <NSelect
              v-model:value="form.projectUid"
              filterable
              placeholder="请选择厂站"
              :options="form.projectOptions || []"
            />
          </NFormItem>
        </NGi>
        <NGi
          v-if="showCustomProjectName"
          :span="2"
        >
          <NFormItem
            label="厂站名称"
            path="customProjectName"
          >
            <NInput
              v-model:value="form.customProjectName"
              placeholder="请输入厂站名称"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="处理规模">
            <NInput
              v-model:value="form.scale"
              placeholder="请输入处理规模"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="处理工艺">
            <NInput
              v-model:value="form.technology"
              placeholder="请输入处理工艺"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="人员">
            <NInput
              v-model:value="form.name"
              placeholder="自动获取用户名称/输入姓名"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="电话">
            <NInput
              v-model:value="form.phone"
              placeholder="自动获取用户手机号/输入手机号"
            />
          </NFormItem>
        </NGi>
        <NGi
          v-for="group in FACTORY_APPEARANCE_IMAGE_GROUPS"
          :key="group.field"
          :span="2"
        >
          <InspectionImageWall
            v-model:images="modelValueFor(group.field).value"
            editable
            :title="group.label"
          />
        </NGi>
      </NGrid>

      <div class="factory-appearance-form__footer">
        <NButton @click="emit('close')">
          取消
        </NButton>
        <NButton
          type="primary"
          :loading="saving"
          @click="submit"
        >
          保存厂貌
        </NButton>
      </div>
    </NForm>
  </NSpin>
</template>

<style scoped>
.factory-appearance-form__footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 16px;
}
</style>
