// Typed client for the SonicDoor backend HTTP API (backend/src/server.ts).
//   GET /stats         -> EventStats
//   GET /logs?limit=N  -> { entries: LogEntry[] }
// Requests go through the `/api` prefix, which Vite proxies to the backend
// (see vite.config.ts) so the browser stays same-origin.

export type Direction = 'enter' | 'exit' | 'unknown'

/** One detection event as persisted to data/events.jsonl. */
export interface LogEntry {
  ts: string
  direction: Direction
  isPerson: boolean
  /** People this passage represents (1 normally, 2+ for a group carrying e.g. a table). */
  personCount: number
  maxHeightCm: number
  maxWidthCm: number
  girthCm: number
  /** Occupancy recorded just after this event. */
  totalInRoom: number
}

export interface EventStats {
  totalEnters: number
  totalExits: number
  totalPasses: number
  totalNonPersons: number
  currentlyInRoom: number
}

const API_BASE = import.meta.env.VITE_API_BASE ?? '/api'

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, { signal, headers: { accept: 'application/json' } })
  if (!res.ok) throw new Error(`${path} -> HTTP ${res.status}`)
  return (await res.json()) as T
}

export function fetchStats(signal?: AbortSignal): Promise<EventStats> {
  return getJson<EventStats>('/stats', signal)
}

export async function fetchLogs(limit = 200, signal?: AbortSignal): Promise<LogEntry[]> {
  const { entries } = await getJson<{ entries: LogEntry[] }>(`/logs?limit=${limit}`, signal)
  return entries ?? []
}

/** Flush the entire history on the backend (truncates the event log, zeros counters). */
export async function resetAll(): Promise<void> {
  const res = await fetch(`${API_BASE}/reset`, { method: 'POST', headers: { accept: 'application/json' } })
  if (!res.ok) throw new Error(`/reset -> HTTP ${res.status}`)
}

/** Stable identity for an event row (ts can repeat across rapid passages). */
export function entryKey(e: LogEntry, i: number): string {
  return `${e.ts}#${i}#${e.direction}#${e.girthCm}`
}
