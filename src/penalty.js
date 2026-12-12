export const STATIONS = Object.freeze([
  'Ski', 'Push', 'Pull', 'BBJ', 'Run',
  'Row', 'FC', 'Lunges', 'WB', 'Rox Zone'
])

export const DEFAULT_STATION = STATIONS[0]

export function normalizeStation(value) {
  return STATIONS.includes(value) ? value : DEFAULT_STATION
}
