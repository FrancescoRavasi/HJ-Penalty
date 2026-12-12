import { DEFAULT_STATION, normalizeStation } from './penalty.js'

export const defaults = Object.freeze({
  station: DEFAULT_STATION,
  scanMode: 'barcode',
  ocrMode: 'numbers',
  deviceId: '',
  autofocus: true,
  torch: false,
  zoom: 1,
  captureImage: true,
  historyLimit: 100
})

const key = 'scan-send-camera-v1'

export function loadSettings() {
  try {
    const s = JSON.parse(localStorage.getItem(key) || '{}')

    return {
      ...defaults,
      station: normalizeStation(s.station),
      scanMode: s.scanMode === 'ocr' ? 'ocr' : 'barcode',
      ocrMode: s.ocrMode === 'text' ? 'text' : 'numbers',

      deviceId:
        typeof s.deviceId === 'string'
          ? s.deviceId
          : defaults.deviceId,

      autofocus: s.autofocus !== false,

      torch: s.torch === true,

      zoom:
        Number.isFinite(s.zoom) && s.zoom > 0
          ? s.zoom
          : defaults.zoom,

      captureImage: s.captureImage !== false,

      historyLimit:
        Number.isInteger(s.historyLimit) &&
        s.historyLimit >= 1 &&
        s.historyLimit <= 10000
          ? s.historyLimit
          : defaults.historyLimit
    }
  } catch {
    return { ...defaults }
  }
}

export function saveSettings(s) {
  localStorage.setItem(key, JSON.stringify({ ...loadSettings(), ...s, station: normalizeStation(s.station ?? loadSettings().station) }))
}
