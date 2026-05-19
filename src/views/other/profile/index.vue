<script setup lang="ts">
import {
  NAlert,
  NAvatar,
  NButton,
  NCard,
  NForm,
  NFormItem,
  NInput,
  NSelect,
  NSpin,
  NTag,
  NUpload,
  useMessage,
} from 'naive-ui'
import { computed, onMounted, reactive, ref } from 'vue'

import {
  applyUserPasswordReset,
  changeUserPassword,
  fetchUserProfileForm,
  updateUserProfile,
  uploadSystemFile,
  type UserPasswordChangeForm,
  type UserPasswordResetApplyForm,
  type UserProfileForm,
} from '@/api/systemUser'
import { toRefsPreferencesStore, useUserStore } from '@/stores'

import type { UploadFileInfo } from 'naive-ui'

defineOptions({
  name: 'OtherProfile',
})

const message = useMessage()
const userStore = useUserStore()
const { isDark } = toRefsPreferencesStore()

const loading = ref(false)
const savingProfile = ref(false)
const savingPassword = ref(false)
const savingResetApply = ref(false)
const avatarUploading = ref(false)

const profileForm = reactive<UserProfileForm>({})
const passwordForm = reactive<UserPasswordChangeForm>({})
const resetForm = reactive<UserPasswordResetApplyForm>({})

const sexOptions = [
  { label: '男', value: 'man' },
  { label: '女', value: 'woman' },
]

const legacyUser = computed(() => userStore.legacyUserInfo)
const displayName = computed(() => profileForm.name || userStore.user.name || '未设置姓名')
const displayPhone = computed(() => profileForm.phone || '未设置手机号')
const displaySex = computed(
  () => sexOptions.find((item) => item.value === profileForm.sex)?.label || '未设置',
)
const username = computed(() => legacyUser.value.username || '-')
const isSuperAdmin = computed(() => legacyUser.value.roleList?.includes('superAdmin') || false)
const roleNames = computed(() => legacyUser.value.roleList?.filter(Boolean).join(' / ') || '未分配角色')
const legacyUserExtra = computed(() => legacyUser.value as Record<string, unknown>)
const deptLabel = computed(() => String(legacyUserExtra.value.deptLabel || '未设置部门'))
const postLabel = computed(() => String(legacyUserExtra.value.postLabel || '未设置职位'))
const jobName = computed(() => String(legacyUserExtra.value.jobName || '未设置岗位'))
const avatarText = computed(() => displayName.value.slice(0, 1).toUpperCase())

function assignProfile(data: UserProfileForm) {
  Object.keys(profileForm).forEach((key) => delete profileForm[key as keyof UserProfileForm])
  Object.assign(profileForm, data)
}

function validateAvatarFile(file: File) {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml']
  const maxSize = 10 * 1024 * 1024

  if (!allowedTypes.includes(file.type)) {
    message.error('仅支持 JPG、PNG、GIF、WebP、SVG 图片')
    return false
  }

  if (file.size > maxSize) {
    message.error('图片大小不能超过 10MB')
    return false
  }

  return true
}

async function uploadAvatar(options: { file: UploadFileInfo; fileList: UploadFileInfo[] }) {
  const rawFile = options.file.file
  if (!rawFile || isSuperAdmin.value || !validateAvatarFile(rawFile)) return false

  avatarUploading.value = true
  try {
    profileForm.headImage = await uploadSystemFile(rawFile)
  } finally {
    avatarUploading.value = false
  }

  return false
}

async function loadProfile() {
  loading.value = true
  try {
    const data = await fetchUserProfileForm()
    assignProfile(data)
  } finally {
    loading.value = false
  }
}

async function saveProfile() {
  savingProfile.value = true
  try {
    await updateUserProfile(profileForm)
    await userStore.fetchUserProfile()
    message.success('个人资料已更新')
  } finally {
    savingProfile.value = false
  }
}

async function submitPasswordChange() {
  if (!passwordForm.oldPassword || !passwordForm.newPassword || !passwordForm.confirmPassword) {
    message.warning('请完整填写密码信息')
    return
  }

  if (passwordForm.newPassword !== passwordForm.confirmPassword) {
    message.warning('两次输入的新密码不一致')
    return
  }

  savingPassword.value = true
  try {
    await changeUserPassword(passwordForm)
    Object.keys(passwordForm).forEach((key) => delete passwordForm[key as keyof UserPasswordChangeForm])
    message.success('密码修改成功')
  } finally {
    savingPassword.value = false
  }
}

async function submitResetApply() {
  if (!resetForm.reason?.trim()) {
    message.warning('请填写申请原因')
    return
  }

  savingResetApply.value = true
  try {
    await applyUserPasswordReset(resetForm)
    Object.keys(resetForm).forEach((key) => delete resetForm[key as keyof UserPasswordResetApplyForm])
    message.success('已提交密码重置申请')
  } finally {
    savingResetApply.value = false
  }
}

onMounted(() => {
  loadProfile()
})
</script>

<template>
  <NSpin
    :show="loading"
    class="profile-spin"
  >
    <div
      class="profile-page"
      :class="{ 'profile-page--dark': isDark }"
    >
      <header class="profile-header">
        <div class="min-w-0">
          <div class="text-xs font-semibold tracking-[0.16em] text-primary uppercase">User Center</div>
          <h1 class="mt-2 text-2xl font-semibold text-neutral-950 dark:text-neutral-50">个人中心</h1>
          <p class="mt-2 max-w-3xl text-sm leading-6 text-neutral-500">
            维护基础资料、登录密码与账号安全申请，资料更新后会同步当前登录信息。
          </p>
        </div>
        <NTag
          round
          type="info"
          size="large"
        >
          账号安全
        </NTag>
      </header>

      <main class="profile-layout">
        <NCard
          class="profile-side"
          :bordered="false"
        >
          <div class="flex flex-col items-center text-center">
            <NUpload
              :show-file-list="false"
              accept="image/*"
              :disabled="isSuperAdmin"
              @before-upload="uploadAvatar"
            >
              <button
                type="button"
                class="group relative cursor-pointer rounded-full disabled:cursor-not-allowed"
                :disabled="isSuperAdmin"
              >
                <NAvatar
                  v-if="profileForm.headImage"
                  round
                  :size="104"
                  :src="profileForm.headImage"
                  class="ring-4 ring-white dark:ring-neutral-850"
                />
                <NAvatar
                  v-else
                  round
                  :size="104"
                  class="bg-primary text-3xl font-semibold text-white ring-4 ring-white dark:ring-neutral-850"
                >
                  {{ avatarText }}
                </NAvatar>
                <span class="absolute right-0 bottom-2 inline-flex items-center gap-1 rounded-full bg-neutral-950/80 px-2.5 py-1 text-xs text-white">
                  <span
                    class="iconify"
                    :class="avatarUploading ? 'ph--spinner animate-spin' : 'ph--camera'"
                  />
                  更换
                </span>
              </button>
            </NUpload>

            <div class="mt-5 text-xl font-semibold text-neutral-950 dark:text-neutral-50">{{ displayName }}</div>
            <div class="mt-1 text-sm text-neutral-500">@{{ username }}</div>
            <div class="mt-2 text-sm font-medium text-primary">{{ roleNames }}</div>
          </div>

          <div class="mt-5 grid gap-2">
            <div class="profile-stat">
              <span>手机号</span>
              <strong>{{ displayPhone }}</strong>
            </div>
            <div class="profile-stat">
              <span>性别</span>
              <strong>{{ displaySex }}</strong>
            </div>
            <div class="profile-stat">
              <span>部门</span>
              <strong>{{ deptLabel }}</strong>
            </div>
            <div class="profile-stat">
              <span>职位</span>
              <strong>{{ postLabel }}</strong>
            </div>
            <div class="profile-stat">
              <span>岗位</span>
              <strong>{{ jobName }}</strong>
            </div>
          </div>

          <NAlert
            class="mt-5"
            type="info"
            :show-icon="false"
          >
            头像、姓名、性别、手机号可直接维护。
          </NAlert>
          <NAlert
            v-if="isSuperAdmin"
            class="mt-3"
            type="warning"
          >
            当前账号为超级管理员，个人中心仅支持查看。
          </NAlert>
        </NCard>

        <div class="profile-main">
          <NCard
            class="profile-section"
            :bordered="false"
          >
            <template #header>
              <div class="profile-section-header">
                <span class="profile-section-icon bg-blue-500">
                  <span class="iconify ph--user-circle" />
                </span>
                <div>
                  <div class="profile-section-title">基础资料</div>
                  <div class="profile-section-desc">更新后会立即同步到当前登录信息。</div>
                </div>
              </div>
            </template>

            <NForm
              label-placement="top"
              class="profile-form"
            >
              <div class="profile-form-grid">
                <NFormItem label="姓名">
                  <NInput
                    v-model:value="profileForm.name"
                    placeholder="请输入姓名"
                    :disabled="isSuperAdmin"
                  />
                </NFormItem>
                <NFormItem label="性别">
                  <NSelect
                    v-model:value="profileForm.sex"
                    :options="sexOptions"
                    clearable
                    placeholder="请选择性别"
                    :disabled="isSuperAdmin"
                  />
                </NFormItem>
                <NFormItem label="手机号">
                  <NInput
                    v-model:value="profileForm.phone"
                    placeholder="请输入手机号"
                    :disabled="isSuperAdmin"
                  />
                </NFormItem>
                <NFormItem label="登录账号">
                  <NInput
                    :value="username"
                    disabled
                  />
                </NFormItem>
              </div>
              <div class="flex justify-end">
                <NButton
                  type="primary"
                  :loading="savingProfile"
                  :disabled="isSuperAdmin"
                  @click="saveProfile"
                >
                  保存资料
                </NButton>
              </div>
            </NForm>
          </NCard>

          <NCard
            class="profile-section"
            :bordered="false"
          >
            <template #header>
              <div class="profile-section-header">
                <span class="profile-section-icon bg-emerald-600">
                  <span class="iconify ph--lock-key" />
                </span>
                <div>
                  <div class="profile-section-title">修改密码</div>
                  <div class="profile-section-desc">请输入原密码后设置新密码。</div>
                </div>
              </div>
            </template>

            <NForm label-placement="top">
              <div class="profile-form-grid">
                <NFormItem label="原密码">
                  <NInput
                    v-model:value="passwordForm.oldPassword"
                    type="password"
                    show-password-on="click"
                    placeholder="请输入原密码"
                    :disabled="isSuperAdmin"
                  />
                </NFormItem>
                <NFormItem label="新密码">
                  <NInput
                    v-model:value="passwordForm.newPassword"
                    type="password"
                    show-password-on="click"
                    placeholder="请输入新密码"
                    :disabled="isSuperAdmin"
                  />
                </NFormItem>
                <NFormItem label="确认新密码">
                  <NInput
                    v-model:value="passwordForm.confirmPassword"
                    type="password"
                    show-password-on="click"
                    placeholder="请再次输入新密码"
                    :disabled="isSuperAdmin"
                  />
                </NFormItem>
              </div>
              <div class="flex justify-end">
                <NButton
                  type="primary"
                  :loading="savingPassword"
                  :disabled="isSuperAdmin"
                  @click="submitPasswordChange"
                >
                  修改密码
                </NButton>
              </div>
            </NForm>
          </NCard>

          <NCard
            class="profile-section"
            :bordered="false"
          >
            <template #header>
              <div class="profile-section-header">
                <span class="profile-section-icon bg-amber-500">
                  <span class="iconify ph--shield-check" />
                </span>
                <div>
                  <div class="profile-section-title">忘记密码申请</div>
                  <div class="profile-section-desc">提交申请给管理员，处理结果会通过消息通知。</div>
                </div>
              </div>
            </template>

            <NForm label-placement="top">
              <NFormItem label="申请原因">
                <NInput
                  v-model:value="resetForm.reason"
                  type="textarea"
                  :autosize="{ minRows: 4, maxRows: 6 }"
                  placeholder="请说明需要管理员协助重置密码的原因"
                  :disabled="isSuperAdmin"
                />
              </NFormItem>
              <div class="flex justify-end">
                <NButton
                  tertiary
                  type="warning"
                  :loading="savingResetApply"
                  :disabled="isSuperAdmin"
                  @click="submitResetApply"
                >
                  提交申请
                </NButton>
              </div>
            </NForm>
          </NCard>
        </div>
      </main>
    </div>
  </NSpin>
</template>

<style scoped>
.profile-page {
  height: 100%;
  min-height: 100%;
  overflow-x: hidden;
  overflow-y: auto;
  padding: 24px;
  background:
    radial-gradient(circle at top left, rgba(14, 165, 233, 0.12), transparent 28%),
    linear-gradient(180deg, rgba(248, 250, 252, 0.96), rgba(241, 245, 249, 0.9));
}

.profile-spin {
  height: 100%;
}

.profile-spin :deep(.n-spin-content),
.profile-spin :deep(.n-spin-container) {
  height: 100%;
  min-height: 0;
}

.profile-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 18px;
}

.profile-layout {
  display: grid;
  grid-template-columns: minmax(280px, 320px) minmax(0, 1fr);
  gap: 18px;
  align-items: start;
}

.profile-side,
.profile-section {
  border-radius: 8px;
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.06);
}

.profile-stat {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 12px 14px;
  border-radius: 8px;
  background: rgba(148, 163, 184, 0.12);
}

.profile-stat span,
.profile-section-desc {
  color: rgb(115, 115, 115);
  font-size: 12px;
}

.profile-stat strong {
  color: rgb(23, 23, 23);
  font-size: 14px;
}

.profile-main {
  display: grid;
  gap: 18px;
}

.profile-section-header {
  display: flex;
  align-items: center;
  gap: 12px;
}

.profile-section-icon {
  display: inline-flex;
  width: 38px;
  height: 38px;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  color: white;
  font-size: 20px;
}

.profile-section-title {
  font-size: 16px;
  font-weight: 700;
}

.profile-form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 16px;
}

.profile-page--dark {
  background:
    radial-gradient(circle at top left, rgba(14, 165, 233, 0.16), transparent 30%),
    linear-gradient(180deg, rgba(18, 18, 18, 0.98), rgba(30, 30, 30, 0.96));
}

.profile-page--dark .profile-side,
.profile-page--dark .profile-section {
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.22);
}

.profile-page--dark .profile-stat {
  background: rgba(64, 64, 64, 0.42);
}

.profile-page--dark .profile-stat span,
.profile-page--dark .profile-section-desc {
  color: rgb(163, 163, 163);
}

.profile-page--dark .profile-stat strong {
  color: rgb(245, 245, 245);
}

@media (max-width: 960px) {
  .profile-page {
    padding: 16px;
  }

  .profile-header,
  .profile-layout {
    grid-template-columns: 1fr;
  }

  .profile-layout,
  .profile-form-grid {
    grid-template-columns: 1fr;
  }
}
</style>
