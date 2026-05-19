import { useStorage } from '@vueuse/core'
import { acceptHMRUpdate, defineStore, storeToRefs } from 'pinia'

import { pinia } from '.'

export const useGatewayStore = defineStore('gatewayStore', () => {
  const selectedGatewayUid = useStorage('bohao-web-lithe:selected-gateway-uid', '')
  const selectedGatewaySn = useStorage('bohao-web-lithe:selected-gateway-sn', '')

  function selectGateway(uid?: string | number | null, sn?: string | number | null) {
    selectedGatewayUid.value = uid ? String(uid) : ''
    selectedGatewaySn.value = sn ? String(sn) : ''
  }

  function clearGateway() {
    selectedGatewayUid.value = ''
    selectedGatewaySn.value = ''
  }

  return {
    selectedGatewayUid,
    selectedGatewaySn,
    selectGateway,
    clearGateway,
  }
})

export function toRefsGatewayStore() {
  return {
    ...storeToRefs(useGatewayStore(pinia)),
  }
}

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useGatewayStore, import.meta.hot))
}
