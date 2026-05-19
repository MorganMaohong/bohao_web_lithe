import { useStorage } from '@vueuse/core'
import { acceptHMRUpdate, defineStore, storeToRefs } from 'pinia'

import { pinia } from '.'

export const useProjectStore = defineStore('projectStore', () => {
  const selectedProjectUid = useStorage('bohao-web-lithe:selected-project-uid', '')
  const selectedProjectName = useStorage('bohao-web-lithe:selected-project-name', '')
  const selectedProjectIsGroup = useStorage('bohao-web-lithe:selected-project-is-group', false)

  function selectProject(uid?: string | number | null, name?: string | null, isGroup = false) {
    selectedProjectUid.value = uid ? String(uid) : ''
    selectedProjectName.value = name ? String(name) : ''
    selectedProjectIsGroup.value = Boolean(isGroup)
  }

  function clearProject() {
    selectedProjectUid.value = ''
    selectedProjectName.value = ''
    selectedProjectIsGroup.value = false
  }

  return {
    selectedProjectUid,
    selectedProjectName,
    selectedProjectIsGroup,
    selectProject,
    clearProject,
  }
})

export function toRefsProjectStore() {
  return {
    ...storeToRefs(useProjectStore(pinia)),
  }
}

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useProjectStore, import.meta.hot))
}
