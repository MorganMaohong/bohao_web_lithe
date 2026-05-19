import request from '@/utils/request'

export interface BaseEntity {
  createTime?: string
  delete?: boolean
  id?: number | null
  uid?: string | null
  updateTime?: string
}

export interface OptionVo {
  children?: OptionVo[]
  label?: string
  value?: string
  [key: string]: unknown
}

export interface PageQuery {
  currentPage: number
  pageSize: number
}

export interface PageVo<T, E = Record<string, unknown>> {
  count: number
  currentPage: number
  extraData: E
  list: T[]
  pageSize: number
}

export interface User extends BaseEntity {
  avatar?: string
  avatarUrl?: string
  departmentUid?: string
  email?: string
  headImage?: string
  headImageUrl?: string
  head_image?: string
  enabled?: boolean
  errorCount?: number
  jobName?: string
  name?: string
  password?: string
  phone?: string
  postUid?: string
  sex?: string
  superAdmin?: boolean
  username?: string
  wpuid?: string
  wxuid?: string
}

export interface UserVo extends User {
  deptLabel?: string
  enabledLabel?: string
  postLabel?: string
  sexLabel?: string
}

export interface UserQuery extends PageQuery {
  createEndTime?: number
  createStartTime?: number
  departmentUidList?: string[]
  enabled?: Record<string, unknown>
  name?: string
  postUidList?: string[]
  roleUid?: string
  sex?: string
  username?: string
}

export interface UserQueryData {
  deptOptions?: OptionVo[]
  postOptions?: OptionVo[]
  roleOptions?: OptionVo[]
  sexOptions?: OptionVo[]
  [key: string]: unknown
}

export interface UserForm extends User {
  deptOptions?: OptionVo[]
  postOptions?: OptionVo[]
  postOptionsDeptMap?: Record<string, OptionVo[]>
  sexOptions?: OptionVo[]
}

export interface UserPermForm extends User {
  gatewayOptions?: OptionVo[]
  gatewayUidList?: string[]
  permissionOptions?: OptionVo[]
  permissionUidList?: string[]
  projectOptions?: OptionVo[]
  projectUidList?: string[]
  roleOptions?: OptionVo[]
  roleUidList?: string[]
}

export interface UserPasswordIssueVo {
  name?: string
  scene?: string
  temporaryPassword?: string
  username?: string
  userUid?: string
}

export interface UserProfileForm {
  headImage?: string
  name?: string
  phone?: string
  sex?: string
}

export interface UserPasswordChangeForm {
  confirmPassword?: string
  newPassword?: string
  oldPassword?: string
}

export interface UserPasswordResetApplyForm {
  reason?: string
}

export const systemUserApi = {
  select: '/user/select',
  form: '/user/form',
  add: '/user/add',
  update: '/user/update',
  delete: '/user/delete',
  permForm: '/user/permForm',
  updatePerm: '/user/updatePerm',
  setRemoveMpAuth: '/user/setRemoveMpAuth',
  adminResetPassword: '/user/password/reset',
  profile: '/user/profile',
  updateProfile: '/user/profile/update',
  changePassword: '/user/password/change',
  applyPasswordReset: '/user/password/forgot/apply',
  postTreeByDept: '/post/getTreeByDeptUid',
  uploadFile: '/file/upload',
} as const

export async function fetchSystemUsers(data: UserQuery) {
  const response = await request<PageVo<UserVo, UserQueryData>>({
    url: systemUserApi.select,
    method: 'post',
    data,
  })
  return response.data
}

export async function fetchSystemUserForm(uid?: string | null) {
  const response = await request<UserForm>({
    url: uid ? `${systemUserApi.form}/${uid}` : systemUserApi.form,
    method: 'post',
  })
  return response.data
}

export async function saveSystemUser(data: UserForm) {
  return request({
    url: data.uid ? systemUserApi.update : systemUserApi.add,
    method: 'post',
    data,
  })
}

export async function deleteSystemUser(uid: string) {
  return request({
    url: `${systemUserApi.delete}/${uid}`,
    method: 'post',
  })
}

export async function fetchSystemUserPermForm(uid: string) {
  const response = await request<UserPermForm>({
    url: `${systemUserApi.permForm}/${uid}`,
    method: 'post',
  })
  return response.data
}

export async function updateSystemUserPerm(data: UserPermForm) {
  return request({
    url: systemUserApi.updatePerm,
    method: 'post',
    data,
  })
}

export async function removeSystemUserMpAuth(uid: string) {
  return request({
    url: `${systemUserApi.setRemoveMpAuth}/${uid}`,
    method: 'post',
  })
}

export async function resetSystemUserPassword(uid: string) {
  const response = await request<UserPasswordIssueVo>({
    url: `${systemUserApi.adminResetPassword}/${uid}`,
    method: 'post',
  })
  return response.data
}

export async function fetchUserProfileForm() {
  const response = await request<UserProfileForm>({
    url: systemUserApi.profile,
    method: 'post',
  })
  return response.data
}

export async function updateUserProfile(data: UserProfileForm) {
  return request({
    url: systemUserApi.updateProfile,
    method: 'post',
    data,
  })
}

export async function changeUserPassword(data: UserPasswordChangeForm) {
  return request({
    url: systemUserApi.changePassword,
    method: 'post',
    data,
  })
}

export async function applyUserPasswordReset(data: UserPasswordResetApplyForm) {
  return request({
    url: systemUserApi.applyPasswordReset,
    method: 'post',
    data,
  })
}

export async function fetchPostTreeByDept(deptUid: string) {
  const response = await request<OptionVo[]>({
    url: `${systemUserApi.postTreeByDept}/${deptUid}`,
    method: 'post',
  })
  return response.data
}

export async function uploadSystemFile(file: File) {
  const data = new FormData()
  data.append('file', file)

  const response = await request<string>({
    url: systemUserApi.uploadFile,
    method: 'post',
    data,
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  })

  return response.data
}
