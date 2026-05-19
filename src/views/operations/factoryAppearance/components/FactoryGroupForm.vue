<script setup lang="ts">
import type { FormInst, FormRules } from 'naive-ui'
import { NButton, NDatePicker, NForm, NFormItem, NGi, NGrid, NInput, NSelect, NSpin, NTreeSelect } from 'naive-ui'
import { onMounted, reactive, ref } from 'vue'

import {
  fetchFactoryAppearanceGroupForm,
  fetchFactoryGroupProjects,
  saveFactoryAppearanceGroup,
  type FactoryGroupForm,
} from '@/api'

const props = defineProps<{
  uid?: string
}>()

const emit = defineEmits<{
  close: []
}>()

const formRef = ref<FormInst | null>(null)
const loading = ref(false)
const saving = ref(false)

const form = reactive<FactoryGroupForm>({
  month: null,
  name: '',
  projectGroupOptions: [],
  projectGroupUid: '',
  projectOptions: [],
  projectUidList: [],
})

const rules: FormRules = {
  name: { required: true, message: '请输入分组名称', trigger: ['input', 'blur'] },
}

function assignForm(data: FactoryGroupForm) {
  form.uid = data.uid || null
  form.month = data.month || null
  form.name = data.name || ''
  form.projectGroupOptions = data.projectGroupOptions || []
  form.projectGroupUid = data.projectGroupUid || ''
  form.projectOptions = data.projectOptions || []
  form.projectUidList = data.projectUidList || []
}

async function loadForm() {
  loading.value = true
  try {
    assignForm(await fetchFactoryAppearanceGroupForm(props.uid))
  } finally {
    loading.value = false
  }
}

async function appendProjectsByGroupUid(value: string | null) {
  if (!value) return
  const projectUidList = await fetchFactoryGroupProjects(value)
  form.projectUidList = [...new Set([...(form.projectUidList || []), ...projectUidList])]
  form.projectGroupUid = ''
}

async function submit() {
  await formRef.value?.validate()
  saving.value = true
  try {
    await saveFactoryAppearanceGroup(form)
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
            label="名称"
            path="name"
          >
            <NInput
              v-model:value="form.name"
              placeholder="请输入分组名称"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="日期">
            <NDatePicker
              v-model:value="form.month"
              type="month"
              format="y年 M月"
              year-format="y年"
              month-format="M月"
              clearable
            />
          </NFormItem>
        </NGi>
        <template v-if="!form.uid">
          <NGi :span="2">
            <NFormItem label="项目分布">
              <NTreeSelect
                v-model:value="form.projectGroupUid"
                clearable
                filterable
                default-expand-all
                key-field="value"
                :options="form.projectGroupOptions || []"
                @update:value="appendProjectsByGroupUid"
              />
            </NFormItem>
          </NGi>
          <NGi :span="2">
            <NFormItem label="项目">
              <NSelect
                v-model:value="form.projectUidList"
                multiple
                filterable
                max-tag-count="responsive"
                :options="form.projectOptions || []"
              />
            </NFormItem>
          </NGi>
        </template>
      </NGrid>

      <div class="factory-group-form__footer">
        <NButton @click="emit('close')">
          取消
        </NButton>
        <NButton
          type="primary"
          :loading="saving"
          @click="submit"
        >
          保存分组
        </NButton>
      </div>
    </NForm>
  </NSpin>
</template>

<style scoped>
.factory-group-form__footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 16px;
}
</style>
