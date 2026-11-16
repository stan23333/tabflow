import type { TabflowApi } from './api'

declare global {
  interface Window {
    api: TabflowApi
  }
}

export {}
