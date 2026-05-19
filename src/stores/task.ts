import { acceptHMRUpdate, defineStore, storeToRefs } from 'pinia'
import { computed, ref } from 'vue'

import { fetchPendingTasks } from '@/api'

import { pinia } from '.'

export const useTaskStore = defineStore('task', () => {
  const flowPendingCount = ref(0)
  const bizPendingCount = ref(0)
  const loading = ref(false)

  const pendingCount = computed(() => flowPendingCount.value + bizPendingCount.value)

  async function refreshPendingCount() {
    loading.value = true
    try {
      const data = await fetchPendingTasks({ currentPage: 1, pageSize: 10_000 })
      const list = data.list || []
      flowPendingCount.value = list.filter((item) => item.taskSource === 'flow').length
      bizPendingCount.value = list.filter((item) => item.taskSource === 'biz').length

      if (!flowPendingCount.value && !bizPendingCount.value) {
        flowPendingCount.value = list.length
      }
    } catch {
      flowPendingCount.value = 0
      bizPendingCount.value = 0
    } finally {
      loading.value = false
    }
  }

  function clear() {
    flowPendingCount.value = 0
    bizPendingCount.value = 0
  }

  return {
    flowPendingCount,
    bizPendingCount,
    pendingCount,
    loading,
    refreshPendingCount,
    clear,
  }
})

export function toRefsTaskStore() {
  return {
    ...storeToRefs(useTaskStore(pinia)),
  }
}

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useTaskStore, import.meta.hot))
}
