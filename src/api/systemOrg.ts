import request from '@/utils/request'

import type { BaseEntity, OptionVo } from './systemUser'

export interface UpdateDragSortForm {
  newSort?: number
  newUid?: string
  oldSort?: number
  oldUid?: string
}

export interface Department extends BaseEntity {
  name?: string
  parentUid?: string
  sort?: number
}

export interface DeptVo extends Department {
  children?: DeptVo[]
  state?: boolean
  [key: string]: unknown
}

export interface DeptForm extends Department {
  deptTree?: OptionVo[]
  state?: boolean
  [key: string]: unknown
}

export interface PostTreeQuery {
  deptUidList?: string[]
}

export interface PostVo extends BaseEntity {
  children?: PostVo[]
  departmentUid?: string
  deptName?: string
  name?: string
  parentUid?: string
  sort?: number
  [key: string]: unknown
}

export interface PostDataVo {
  deptTree?: OptionVo[]
  list?: PostVo[]
  voList?: PostVo[]
  [key: string]: unknown
}

export interface PostForm extends BaseEntity {
  departmentUid?: string
  deptOptions?: OptionVo[]
  name?: string
  parentUid?: string
  postOptions?: OptionVo[]
  sort?: number
  [key: string]: unknown
}

export const systemDeptApi = {
  select: '/dept/select',
  form: '/dept/form',
  add: '/dept/add',
  update: '/dept/update',
  delete: '/dept/delete',
  updateSort: '/dept/updateSort',
  treeOptions: '/dept/treeOptions',
} as const

export const systemPostApi = {
  select: '/post/select',
  form: '/post/form',
  add: '/post/add',
  update: '/post/update',
  delete: '/post/delete',
  updateSort: '/post/updateSort',
  treeOptions: '/post/treeOptions',
  getTreeByDeptUid: '/post/getTreeByDeptUid',
} as const

export async function fetchSystemDepartments() {
  const response = await request<DeptVo[]>({
    url: systemDeptApi.select,
    method: 'post',
  })
  return response.data
}

export async function fetchSystemDeptForm(uid?: string | null) {
  const response = await request<DeptForm>({
    url: uid ? `${systemDeptApi.form}/${uid}` : systemDeptApi.form,
    method: 'post',
  })
  return response.data
}

export async function saveSystemDept(data: DeptForm) {
  return request({
    url: data.uid ? systemDeptApi.update : systemDeptApi.add,
    method: 'post',
    data,
  })
}

export async function deleteSystemDept(uid: string) {
  return request({
    url: `${systemDeptApi.delete}/${uid}`,
    method: 'post',
  })
}

export async function updateSystemDeptSort(data: UpdateDragSortForm) {
  return request({
    url: systemDeptApi.updateSort,
    method: 'post',
    data,
  })
}

export async function fetchSystemPosts(data: PostTreeQuery) {
  const response = await request<PostDataVo>({
    url: systemPostApi.select,
    method: 'post',
    data,
  })
  return response.data
}

export async function fetchSystemPostForm(uid?: string | null) {
  const response = await request<PostForm>({
    url: uid ? `${systemPostApi.form}/${uid}` : systemPostApi.form,
    method: 'post',
  })
  return response.data
}

export async function saveSystemPost(data: PostForm) {
  return request({
    url: data.uid ? systemPostApi.update : systemPostApi.add,
    method: 'post',
    data,
  })
}

export async function deleteSystemPost(uid: string) {
  return request({
    url: `${systemPostApi.delete}/${uid}`,
    method: 'post',
  })
}

export async function updateSystemPostSort(data: UpdateDragSortForm) {
  return request({
    url: systemPostApi.updateSort,
    method: 'post',
    data,
  })
}
