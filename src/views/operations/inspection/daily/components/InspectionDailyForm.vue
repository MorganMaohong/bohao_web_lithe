<script setup lang="ts">
import type { FormInst, FormRules } from 'naive-ui'
import { NButton, NDatePicker, NForm, NFormItem, NGi, NGrid, NInput, NSelect, NSpin, useMessage } from 'naive-ui'
import { computed, onMounted, reactive, ref } from 'vue'

import {
  fetchInspectionDailyForm,
  INSPECTION_PROJECT_CUSTOM,
  saveInspectionDaily,
  type InspectionDailyForm,
} from '@/api'

import InspectionImageWall from '../../station/components/InspectionImageWall.vue'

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

const form = reactive<InspectionDailyForm>({
  createTimestamp: null,
  customProjectName: '',
  equipmentMaintainImageList: [],
  factoryLooksImageList: [],
  ledgerInspectionRecordImageList: [],
  projectOptions: [],
  projectUid: '',
  remark: '',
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
  remark: { required: true, message: '请输入备注', trigger: ['input', 'blur'] },
}

const showCustomProjectName = computed(() => form.projectUid === INSPECTION_PROJECT_CUSTOM)

function assignForm(data: InspectionDailyForm) {
  form.uid = data.uid || null
  form.address = data.address || ''
  form.adsName = data.adsName || ''
  form.createTimestamp = data.createTimestamp || null
  form.customProjectName = data.customProjectName || ''
  form.equipmentMaintainImageList = data.equipmentMaintainImageList || []
  form.factoryLooksImageList = data.factoryLooksImageList || []
  form.latitude = data.latitude || null
  form.ledgerInspectionRecordImageList = data.ledgerInspectionRecordImageList || []
  form.longitude = data.longitude || null
  form.projectOptions = data.projectOptions || []
  form.projectUid = data.projectUid || ''
  form.remark = data.remark || ''
}

async function loadForm() {
  loading.value = true
  try {
    assignForm(await fetchInspectionDailyForm(props.uid))
  } finally {
    loading.value = false
  }
}

function validateImageGroups() {
  if (!form.equipmentMaintainImageList?.length) {
    message.error('至少上传一张设备检点维护照片')
    return false
  }
  if (!form.factoryLooksImageList?.length) {
    message.error('至少上传一张厂容厂貌照片')
    return false
  }
  if (!form.ledgerInspectionRecordImageList?.length) {
    message.error('至少上传一张台账及检测记录照片')
    return false
  }
  return true
}

async function submit() {
  await formRef.value?.validate()
  if (!validateImageGroups()) return

  saving.value = true
  try {
    await saveInspectionDaily(form)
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
          <NFormItem
            label="备注"
            path="remark"
          >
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
            v-model:images="form.equipmentMaintainImageList"
            editable
            title="设备检点维护"
          />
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
            v-model:images="form.ledgerInspectionRecordImageList"
            editable
            title="台账及检测记录"
          />
        </NGi>
      </NGrid>

      <div class="inspection-daily-form__footer">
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
.inspection-daily-form__footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 16px;
}
</style>
