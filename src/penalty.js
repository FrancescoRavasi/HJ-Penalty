export const STATIONS = Object.freeze([
  'Ski', 'Push', 'Pull', 'BBJ', 'Run',
  'Row', 'FC', 'Lunges', 'WB', 'Rox Zone'
])

export const DEFAULT_STATION = STATIONS[0]

export function normalizeStation(value) {
  return STATIONS.includes(value) ? value : DEFAULT_STATION
}

export const PENALTY_COUNT = Object.freeze({ min: 1, max: 99, step: 1, initial: 1 })
export const PENALTY_SECONDS = Object.freeze({ min: 15, max: 60, step: 5, initial: 15 })

export function normalizePenalty(value, limits, fallback = limits.initial) {
  const n = typeof value === 'number' || (typeof value === 'string' && value.trim()) ? Number(value) : NaN
  if (!Number.isFinite(n)) return fallback
  return Math.max(limits.min, Math.min(limits.max, limits.min + Math.round((n - limits.min) / limits.step) * limits.step))
}

export function buildPenaltyMessage(raw, station, count, seconds) {
  const text = typeof raw === 'string' ? raw.trim() : ''
  if (!text || !STATIONS.includes(station)) return ''
  return `${text.replace(/\s*[\r\n]+\s*/g, ' ')} - ${station}\n${normalizePenalty(count, PENALTY_COUNT)} x ${normalizePenalty(seconds, PENALTY_SECONDS)}"`
}
