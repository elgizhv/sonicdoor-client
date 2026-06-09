import { ref, computed, onMounted, onUnmounted } from 'vue'
import { fetchStats, fetchLogs, resetAll, type EventStats, type LogEntry } from './api'

const POLL_MS = 1500
/** Rolling window length for the realtime charts (~160 × 1.5s ≈ 4 min). */
const MAX_POINTS = 160
const LOG_LIMIT = 200

export type Connection = 'connecting' | 'live' | 'offline'

export interface OccPoint {
  t: number
  occ: number
}

export function useLiveData() {
  const stats = ref<EventStats | null>(null)
  const entries = ref<LogEntry[]>([])
  const occSeries = ref<OccPoint[]>([])
  const connection = ref<Connection>('connecting')
  const lastUpdated = ref<number | null>(null)
  const error = ref<string | null>(null)

  let timer: number | undefined
  let abort: AbortController | undefined
  let stopped = false

  function pushSample(occ: number, now: number) {
    const series = occSeries.value
    // On first sample, backfill a flat window so the chart reads full-width
    // immediately and then visibly advances as new samples arrive.
    if (series.length === 0) {
      const seeded: OccPoint[] = []
      for (let i = MAX_POINTS - 1; i >= 0; i--) seeded.push({ t: now - i * POLL_MS, occ })
      occSeries.value = seeded
      return
    }
    series.push({ t: now, occ })
    if (series.length > MAX_POINTS) series.splice(0, series.length - MAX_POINTS)
  }

  async function poll() {
    abort?.abort()
    abort = new AbortController()
    try {
      const [s, log] = await Promise.all([
        fetchStats(abort.signal),
        fetchLogs(LOG_LIMIT, abort.signal),
      ])
      stats.value = s
      entries.value = log
      pushSample(s.currentlyInRoom, Date.now())
      connection.value = 'live'
      lastUpdated.value = Date.now()
      error.value = null
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return
      connection.value = 'offline'
      error.value = (e as Error)?.message ?? 'request failed'
    }
  }

  async function loop() {
    if (stopped) return
    await poll()
    if (!stopped) timer = window.setTimeout(loop, POLL_MS)
  }

  /** Flush everything on the backend, then clear local series/feed and re-poll. */
  async function reset() {
    await resetAll()
    occSeries.value = []
    entries.value = []
    stats.value = null
    await poll()
  }

  onMounted(loop)
  onUnmounted(() => {
    stopped = true
    if (timer) clearTimeout(timer)
    abort?.abort()
  })

  // ---- Derived, person-only views -----------------------------------------

  /** Live person count in the room (only persons — non-person passages never add to it). */
  const peopleInRoom = computed(() => stats.value?.currentlyInRoom ?? 0)

  /** Raw occupancy series — the ventilation chart multiplies this by the selected rate. */
  const occValues = computed(() => occSeries.value.map((p) => p.occ))

  /** Person events only, newest first — this is the parsed live feed. */
  const personEvents = computed(() =>
    entries.value.filter((e) => e.isPerson).slice().reverse(),
  )

  /** Most recent persons (oldest→newest) for the dimensions chart. */
  const recentPersons = computed(() => personEvents.value.slice(0, 14).reverse())

  /** Peak occupancy seen in the current rolling window. */
  const peakInRoom = computed(() =>
    occSeries.value.reduce((m, p) => Math.max(m, p.occ), 0),
  )

  return {
    stats,
    entries,
    occSeries,
    connection,
    lastUpdated,
    error,
    peopleInRoom,
    occValues,
    personEvents,
    recentPersons,
    peakInRoom,
    refresh: poll,
    reset,
  }
}
