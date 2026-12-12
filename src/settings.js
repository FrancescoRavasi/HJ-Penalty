import { DEFAULT_STATION, normalizeStation, PENALTY_COUNT, normalizePenalty } from './penalty.js'

export const defaults = Object.freeze({
  station: DEFAULT_STATION,
  penaltyCount: PENALTY_COUNT.initial,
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
      penaltyCount: normalizePenalty(s.penaltyCount, PENALTY_COUNT),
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
  const merged = { ...loadSettings(), ...s }
  merged.station = normalizeStation(merged.station)
  merged.penaltyCount = normalizePenalty(merged.penaltyCount, PENALTY_COUNT)
  localStorage.setItem(key, JSON.stringify(merged))
}
