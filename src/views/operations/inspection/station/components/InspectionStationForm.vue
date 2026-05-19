<script setup lang="ts">
import type { FormInst, FormRules } from 'naive-ui'
import { NButton, NDatePicker, NForm, NFormItem, NGi, NGrid, NInput, NSelect, NSpin, useMessage } from 'naive-ui'
import { computed, onMounted, reactive, ref } from 'vue'

import {
  fetchInspectionStationForm,
  INSPECTION_PROJECT_CUSTOM,
  saveInspectionStation,
  type InspectionStationForm,
} from '@/api'

import InspectionImageWall from './InspectionImageWall.vue'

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

const form = reactive<InspectionStationForm>({
  createTimestamp: null,
  customProjectName: '',
  equipmentInspectionImageList: [],
  factoryLooksImageList: [],
  projectOptions: [],
  projectUid: '',
  remark: '',
  waterOutletImageList: [],
  workRecordImageList: [],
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

function assignForm(data: InspectionStationForm) {
  form.uid = data.uid || null
  form.address = data.address || ''
  form.adsName = data.adsName || ''
  form.createTimestamp = data.createTimestamp || null
  form.customProjectName = data.customProjectName || ''
  form.equipmentInspectionImageList = data.equipmentInspectionImageList || []
  form.factoryLooksImageList = data.factoryLooksImageList || []
  form.latitude = data.latitude || null
  form.longitude = data.longitude || null
  form.projectOptions = data.projectOptions || []
  form.projectUid = data.projectUid || ''
  form.remark = data.remark || ''
  form.waterOutletImageList = data.waterOutletImageList || []
  form.workRecordImageList = data.workRecordImageList || []
}

async function loadForm() {
  loading.value = true
  try {
    assignForm(await fetchInspectionStationForm(props.uid))
  } finally {
    loading.value = false
  }
}

function validateImageGroups() {
  if (!form.factoryLooksImageList?.length) {
    message.error('至少上传一张厂容厂貌照片')
    return false
  }
  if (!form.workRecordImageList?.length) {
    message.error('至少上传一张工作记录照片')
    return false
  }
  if (!form.waterOutletImageList?.length) {
    message.error('至少上传一张出水口照片')
    return false
  }
  if (!form.equipmentInspectionImageList?.length) {
    message.error('至少上传一张设备检点照片')
    return false
  }
  return true
}

async function submit() {
  await formRef.value?.validate()
  if (!validateImageGroups()) return

  saving.value = true
  try {
    await saveInspectionStation(form)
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
        <NGi v-if="form.uid">
          <NFormItem label="巡检时间">
            <NDatePicker
              v-model:value="form.createTimestamp"
              clearable
              type="datetime"
            />
          </NFormItem>
        </NGi>
        <NGi
          v-if="showCustomProjectName"
          :span="2"
        >
          <NFormItem
            label="自定义厂站名称"
            path="customProjectName"
          >
            <NInput
              v-model:value="form.customProjectName"
              placeholder="请输入自定义厂站名称"
            />
          </NFormItem>
        </NGi>
        <NGi :span="2">
          <NFormItem label="备注">
            <NInput
              v-model:value="form.remark"
              type="textarea"
              :rows="4"
              placeholder="请输入巡检备注"
            />
          </NFormItem>
        </NGi>
        <NGi :span="2">
          <InspectionImageWall
            v-model:images="form.factoryLooksImageList"
            editable
            title="厂容厂貌"
          />
        </NGi>
        <NGi :span="2">
          <InspectionImageWall
            v-model:images="form.workRecordImageList"
            editable
            title="工作记录"
          />
        </NGi>
        <NGi :span="2">
          <InspectionImageWall
            v-model:images="form.waterOutletImageList"
            editable
            title="出水口照片"
          />
        </NGi>
        <NGi :span="2">
          <InspectionImageWall
            v-model:images="form.equipmentInspectionImageList"
            editable
            title="设备检点"
          />
        </NGi>
      </NGrid>

      <div class="inspection-station-form__footer">
        <NButton @click="emit('close')">
          取消
        </NButton>
        <NButton
          type="primary"
          :loading="saving"
          @click="submit"
        >
          保存巡检
        </NButton>
      </div>
    </NForm>
  </NSpin>
</template>

<style scoped>
.inspection-station-form__footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 16px;
}
</style>
