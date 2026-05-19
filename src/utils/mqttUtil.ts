import mqtt from 'mqtt'
import { reactive, ref } from 'vue'

const host = import.meta.env.VITE_MQTT_HOST

export const mqttUtil = {
  client: ref<mqtt.MqttClient | null>(null),

  connection: reactive({
    clean: true,
    clientId: `emqx_vue3_${Math.random().toString(16).slice(2, 8)}`,
    connectTimeout: 30 * 1000,
    host,
    password: '',
    protocol: 'wss',
    reconnectPeriod: 4000,
    username: '',
  }),

  retryTimes: ref(0),
  isReconnecting: ref(false),

  initData() {
    this.client.value = null
    this.retryTimes.value = 0
    this.isReconnecting.value = false
  },

  createConnection() {
    if (this.client.value?.connected) return this.client.value
    if (this.client.value && !this.client.value.connected) {
      try {
        this.client.value.end(true)
      } catch (error) {
        console.log('cleanup stale mqtt client error:', error)
      } finally {
        this.client.value = null
      }
    }

    try {
      const { protocol, host, ...options } = this.connection
      const connectUrl = `${protocol}://${host}`
      const client = mqtt.connect(connectUrl, options)
      this.client.value = client
      client.on('connect', () => {
        this.retryTimes.value = 0
        this.isReconnecting.value = false
      })
      return client
    } catch (error) {
      console.log('mqtt.connect error:', error)
      return null
    }
  },

  doSubscribe(topic: string, qos: mqtt.QoS = 0) {
    if (!topic || !this.client.value) return
    this.client.value.subscribe(topic, { qos }, (error) => {
      if (error) console.log('Subscribe error:', error)
    })
  },

  doUnSubscribe(topic: string) {
    if (!topic || !this.client.value) return
    this.client.value.unsubscribe(topic, (error) => {
      if (error) console.log('Unsubscribe error:', error)
    })
  },

  destroyConnection() {
    if (!this.client.value) return
    try {
      this.client.value.removeAllListeners()
      this.client.value.end(false, () => {
        this.initData()
      })
    } catch (error) {
      console.log('Disconnect error:', error)
    }
  },
}
