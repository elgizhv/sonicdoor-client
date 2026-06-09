<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import AreaChart from './components/AreaChart.vue'
import Gauge from './components/Gauge.vue'
import BarChart, { type Bar } from './components/BarChart.vue'
import { useLiveData } from './useLiveData'
import { VENUES, DEFAULT_VENUE, venueById } from './venues'
import type { Direction, LogEntry } from './api'

/** Assumed room design capacity (persons) — sets the ventilation gauge ceiling. */
const CAPACITY_PERSONS = 10

// Selected venue type → fresh-air rate per occupant (persisted across reloads).
const STORE_KEY = 'sonicdoor.venue'
const stored = localStorage.getItem(STORE_KEY)
const venueId = ref(VENUES.some((v) => v.id === stored) ? (stored as string) : DEFAULT_VENUE)
watch(venueId, (v) => localStorage.setItem(STORE_KEY, v))

const venue = computed(() => venueById(venueId.value))
const rate = computed(() => venue.value.rate)

const {
  stats,
  connection,
  lastUpdated,
  peopleInRoom,
  occValues,
  personEvents,
  recentPersons,
  peakInRoom,
  reset,
} = useLiveData()

/** Required ventilation = occupants × selected per-person rate (m³/saat). */
const ventNow = computed(() => peopleInRoom.value * rate.value)
const ventSeries = computed(() => occValues.value.map((o) => o * rate.value))
const capacityVent = computed(() => CAPACITY_PERSONS * rate.value)

const resetting = ref(false)

async function handleReset() {
  if (resetting.value) return
  if (!window.confirm('Bütün hadisələr və sayğaclar silinəcək. Davam edilsin?')) return
  resetting.value = true
  try {
    await reset()
  } catch (e) {
    window.alert('Sıfırlama alınmadı: ' + ((e as Error)?.message ?? 'naməlum xəta'))
  } finally {
    resetting.value = false
  }
}

// 1s clock tick drives the "x ago" labels.
const now = ref(Date.now())
let tick: number | undefined
onMounted(() => {
  tick = window.setInterval(() => (now.value = Date.now()), 1000)
})
onUnmounted(() => tick && clearInterval(tick))

const connLabel = computed(
  () => ({ connecting: 'Qoşulur', live: 'Canlı', offline: 'Oflayn' })[connection.value],
)
const updatedAgo = computed(() =>
  lastUpdated.value ? ago(lastUpdated.value, now.value) : '—',
)

const occMax = computed(() => Math.max(4, Math.ceil((peakInRoom.value + 1) / 2) * 2))

const kpis = computed(() => [
  { label: 'Giriş', value: stats.value?.totalEnters ?? 0, color: 'var(--enter)', icon: '↓' },
  { label: 'Çıxış', value: stats.value?.totalExits ?? 0, color: 'var(--exit)', icon: '↑' },
  { label: 'Keçid', value: stats.value?.totalPasses ?? 0, color: 'var(--accent-2)', icon: '↔' },
  { label: 'İnsan deyil', value: stats.value?.totalNonPersons ?? 0, color: 'var(--muted)', icon: '∅' },
])

const girthBars = computed<Bar[]>(() =>
  recentPersons.value.map((e) => ({
    label: clock(e.ts),
    value: e.girthCm,
    color: dirMeta(e.direction).color,
    title: `${verb(e)} · Hün ${e.maxHeightCm}sm · En ${e.maxWidthCm}sm · əhatə ${e.girthCm}sm`,
  })),
)

// ---- formatting helpers ----------------------------------------------------

function dirMeta(d: Direction): { icon: string; color: string; cls: string } {
  if (d === 'enter') return { icon: '↘', color: 'var(--enter)', cls: 'enter' }
  if (d === 'exit') return { icon: '↗', color: 'var(--exit)', cls: 'exit' }
  return { icon: '•', color: 'var(--muted)', cls: 'pass' }
}

function verb(e: LogEntry): string {
  const base = e.direction === 'enter' ? 'Daxil oldu' : e.direction === 'exit' ? 'Çıxdı' : 'Keçdi'
  return e.personCount > 1 ? `${base} ×${e.personCount}` : base
}

function clock(ts: string): string {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

function ago(then: number, current: number): string {
  const s = Math.max(0, Math.round((current - then) / 1000))
  if (s < 2) return 'indicə'
  if (s < 60) return `${s} san əvvəl`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m} dəq əvvəl`
  const h = Math.floor(m / 60)
  return `${h} saat əvvəl`
}

function feedKey(e: LogEntry): string {
  return `${e.ts}|${e.direction}|${e.maxHeightCm}|${e.maxWidthCm}|${e.girthCm}|${e.totalInRoom}`
}
</script>

<template>
  <header class="topbar">
    <div class="brand">
      <svg class="logo" viewBox="0 0 32 32" aria-hidden="true">
        <circle cx="16" cy="16" r="3" fill="var(--accent)" />
        <path d="M22 9a10 10 0 0 1 0 14" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" opacity="0.85" />
        <path d="M26 5a16 16 0 0 1 0 22" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" opacity="0.5" />
        <path d="M10 9a10 10 0 0 0 0 14" fill="none" stroke="var(--accent-2)" stroke-width="2" stroke-linecap="round" opacity="0.85" />
        <path d="M6 5a16 16 0 0 0 0 22" fill="none" stroke="var(--accent-2)" stroke-width="2" stroke-linecap="round" opacity="0.5" />
      </svg>
      <div>
        <h1>SonicDoor</h1>
        <p class="sub">Canlı doluluq və təmiz hava ventilyasiyası</p>
      </div>
    </div>
    <div class="status">
      <span class="pill" :class="connection">
        <span class="dot" />
        {{ connLabel }}
      </span>
      <span class="updated">yeniləndi {{ updatedAgo }}</span>
      <button class="reset-btn" :disabled="resetting" @click="handleReset" title="Bütün məlumatları sıfırla">
        <span class="reset-ico" :class="{ spin: resetting }">⟲</span>
        {{ resetting ? 'Sıfırlanır…' : 'Sıfırla' }}
      </button>
    </div>
  </header>

  <div v-if="connection === 'offline'" class="banner">
    Backend API-yə (<code>/api</code>) qoşulmaq mümkün olmadı. Başladın:
    <code>cd backend &amp;&amp; npm start</code> (3000 portunda işləyir).
  </div>

  <!-- HERO: live person count + ventilation headline -->
  <section class="hero">
    <div class="card count-card">
      <div class="card-label">Otaqdakı insanlar</div>
      <div class="count-row">
        <span class="count-big" :class="{ live: connection === 'live' }">{{ peopleInRoom }}</span>
        <span class="count-unit">nəfər</span>
      </div>
      <div class="flow">
        <span class="chip enter">↓ {{ stats?.totalEnters ?? 0 }} giriş</span>
        <span class="chip exit">↑ {{ stats?.totalExits ?? 0 }} çıxış</span>
        <span class="chip muted">pik {{ peakInRoom }}</span>
      </div>
    </div>

    <div class="card vent-card">
      <div class="card-label">
        Lazımi təmiz hava
        <label class="venue">
          <span class="venue-cap">Məkan</span>
          <select v-model="venueId" class="venue-select" title="Məkan tipini seçin">
            <option v-for="v in VENUES" :key="v.id" :value="v.id">{{ v.label }} · {{ v.rate }} m³/saat</option>
          </select>
        </label>
      </div>
      <div class="vent-body">
        <Gauge :value="ventNow" :max="capacityVent" unit="m³/saat" label="indi" color="var(--accent)" :size="150" />
        <div class="vent-meta">
          <div class="vent-rate">{{ rate }} m³/saat <span>/ nəfər</span></div>
          <div class="vent-formula">
            {{ peopleInRoom }} <span>×</span> {{ rate }}
            <span>=</span> <b>{{ ventNow.toLocaleString() }}</b> m³/saat
          </div>
          <div class="vent-cap">
            tutum {{ capacityVent.toLocaleString() }} m³/saat · {{ CAPACITY_PERSONS }} nəfər
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- KPI strip -->
  <section class="kpis">
    <div v-for="k in kpis" :key="k.label" class="card kpi">
      <span class="kpi-icon" :style="{ color: k.color }">{{ k.icon }}</span>
      <div class="kpi-text">
        <div class="kpi-value" :style="{ color: k.color }">{{ k.value }}</div>
        <div class="kpi-label">{{ k.label }}</div>
      </div>
    </div>
  </section>

  <!-- CHART 1 — the requested ventilation graphic -->
  <section class="card panel">
    <div class="panel-head">
      <div>
        <h2>Lazımi ventilyasiya</h2>
        <p class="panel-sub">{{ venue.label }} · nəfər × {{ rate }} m³/saat · canlı</p>
      </div>
      <div class="panel-value" style="color: var(--accent)">
        {{ ventNow.toLocaleString() }} <small>m³/saat</small>
      </div>
    </div>
    <AreaChart
      :values="ventSeries"
      :height="180"
      color="var(--accent)"
      :reference="capacityVent"
      :step-hint="rate * 2"
      unit="m³/saat"
    />
    <div class="legend">
      <span><i class="sw" style="background: var(--accent)"></i> lazımi hava</span>
      <span><i class="sw dash" style="background: var(--warn)"></i> layihə tutumu ({{ capacityVent }} m³/saat)</span>
    </div>
  </section>

  <!-- CHART 2 + 3 -->
  <section class="grid-2">
    <div class="card panel">
      <div class="panel-head">
        <div>
          <h2>Doluluq</h2>
          <p class="panel-sub">otaqdakı insanlar · canlı</p>
        </div>
        <div class="panel-value" style="color: var(--accent-2)">{{ peopleInRoom }}</div>
      </div>
      <AreaChart :values="occValues" :height="150" color="var(--accent-2)" :max="occMax" unit="nəfər" />
    </div>

    <div class="card panel">
      <div class="panel-head">
        <div>
          <h2>Son insanlar</h2>
          <p class="panel-sub">bədən əhatəsi (sm) · giriş / çıxış</p>
        </div>
      </div>
      <BarChart :bars="girthBars" unit="sm" :height="150" />
    </div>
  </section>

  <!-- EVENT FEED -->
  <section class="card panel">
    <div class="panel-head">
      <div>
        <h2>Canlı aşkarlamalar</h2>
        <p class="panel-sub">təhlil edilmiş keçidlər · yalnız insanlar · əvvəlcə ən yenilər</p>
      </div>
      <span class="count-pill">{{ personEvents.length }}</span>
    </div>

    <div v-if="personEvents.length === 0" class="feed-empty">
      Hələ insan aşkarlanmayıb — qapı gözlənilir…
    </div>

    <TransitionGroup name="row" tag="ul" class="feed">
      <li v-for="e in personEvents" :key="feedKey(e)" class="event" :class="dirMeta(e.direction).cls">
        <span class="ev-icon" :style="{ color: dirMeta(e.direction).color }">{{ dirMeta(e.direction).icon }}</span>
        <div class="ev-main">
          <div class="ev-line1">
            <span class="ev-verb">{{ verb(e) }}</span>
            <span class="badge" :class="{ group: e.personCount > 1 }">
              {{ e.personCount > 1 ? `QRUP ×${e.personCount}` : 'İNSAN' }}
            </span>
          </div>
          <div class="ev-chips">
            <span class="dchip">Hün <b>{{ e.maxHeightCm }}</b>sm</span>
            <span class="dchip">En <b>{{ e.maxWidthCm }}</b>sm</span>
            <span class="dchip">əhatə <b>{{ e.girthCm }}</b>sm</span>
          </div>
        </div>
        <div class="ev-right">
          <div class="ev-room">otaqda {{ e.totalInRoom }}</div>
          <div class="ev-time" :title="new Date(e.ts).toLocaleString()">{{ clock(e.ts) }} · {{ ago(new Date(e.ts).getTime(), now) }}</div>
        </div>
      </li>
    </TransitionGroup>
  </section>

  <footer class="foot">
    SonicDoor · <code>/api/stats</code> və <code>/api/logs</code> hər 1.5 saniyədə sorğulanır
  </footer>
</template>

<style scoped>
.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 22px;
  flex-wrap: wrap;
}
.brand {
  display: flex;
  align-items: center;
  gap: 14px;
}
.logo {
  width: 44px;
  height: 44px;
  filter: drop-shadow(0 0 10px rgba(56, 232, 198, 0.35));
}
h1 {
  font-size: 26px;
  letter-spacing: -0.4px;
}
.sub {
  margin: 2px 0 0;
  color: var(--muted);
  font-size: 13px;
}
.status {
  display: flex;
  align-items: center;
  gap: 12px;
}
.pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  border: 1px solid var(--border);
  text-transform: uppercase;
  letter-spacing: 0.4px;
}
.pill .dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--muted);
}
.pill.live {
  color: var(--enter);
  border-color: rgba(52, 211, 153, 0.4);
}
.pill.live .dot {
  background: var(--enter);
  box-shadow: 0 0 0 0 rgba(52, 211, 153, 0.6);
  animation: ring 1.8s ease-out infinite;
}
.pill.offline {
  color: var(--bad);
  border-color: rgba(244, 63, 94, 0.4);
}
.pill.offline .dot {
  background: var(--bad);
}
.pill.connecting .dot {
  animation: blink 1s steps(2) infinite;
}
@keyframes ring {
  0% {
    box-shadow: 0 0 0 0 rgba(52, 211, 153, 0.55);
  }
  100% {
    box-shadow: 0 0 0 8px rgba(52, 211, 153, 0);
  }
}
@keyframes blink {
  50% {
    opacity: 0.3;
  }
}
.updated {
  color: var(--muted);
  font-size: 12px;
  font-family: var(--mono);
}
.reset-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 14px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  font-family: var(--sans);
  letter-spacing: 0.3px;
  cursor: pointer;
  color: var(--bad);
  background: rgba(244, 63, 94, 0.08);
  border: 1px solid rgba(244, 63, 94, 0.35);
  transition: background 0.2s, border-color 0.2s, transform 0.1s;
}
.reset-btn:hover:not(:disabled) {
  background: rgba(244, 63, 94, 0.16);
  border-color: rgba(244, 63, 94, 0.6);
}
.reset-btn:active:not(:disabled) {
  transform: scale(0.96);
}
.reset-btn:disabled {
  opacity: 0.6;
  cursor: progress;
}
.reset-ico {
  font-size: 15px;
  line-height: 1;
}
.reset-ico.spin {
  animation: spin 0.8s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.banner {
  background: rgba(244, 63, 94, 0.08);
  border: 1px solid rgba(244, 63, 94, 0.3);
  color: #fda4b4;
  padding: 12px 16px;
  border-radius: 12px;
  margin-bottom: 18px;
  font-size: 14px;
}
code {
  font-family: var(--mono);
  font-size: 0.86em;
  background: var(--bg-2);
  border: 1px solid var(--border);
  padding: 1px 6px;
  border-radius: 5px;
  color: var(--text-strong);
}

.card {
  background: linear-gradient(180deg, var(--panel), var(--bg-2));
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 18px;
}

/* hero */
.hero {
  display: grid;
  grid-template-columns: 1fr 1.25fr;
  gap: 16px;
  margin-bottom: 16px;
}
.card-label {
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.6px;
  color: var(--muted);
  display: flex;
  align-items: center;
  gap: 8px;
}
.count-card {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.count-row {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin: 6px 0 14px;
}
.count-big {
  font-size: 76px;
  line-height: 1;
  font-weight: 800;
  color: var(--text-strong);
  font-variant-numeric: tabular-nums;
  letter-spacing: -2px;
}
.count-big.live {
  background: linear-gradient(180deg, #eafffb, var(--accent));
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}
.count-unit {
  color: var(--muted);
  font-size: 15px;
}
.flow {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.chip {
  font-size: 12px;
  font-family: var(--mono);
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--bg-2);
}
.chip.enter {
  color: var(--enter);
}
.chip.exit {
  color: var(--exit);
}
.chip.muted {
  color: var(--muted);
}

.vent-card .venue {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  text-transform: none;
  letter-spacing: 0;
}
.venue-cap {
  font-size: 10px;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}
.venue-select {
  appearance: none;
  -webkit-appearance: none;
  background: var(--bg-2)
    url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'><path d='M1 1l4 4 4-4' stroke='%2338e8c6' stroke-width='1.5' fill='none' stroke-linecap='round'/></svg>")
    no-repeat right 9px center;
  color: var(--text-strong);
  border: 1px solid rgba(56, 232, 198, 0.35);
  border-radius: 8px;
  padding: 6px 28px 6px 10px;
  font-size: 12px;
  font-family: var(--sans);
  cursor: pointer;
  max-width: 230px;
  transition: border-color 0.2s;
}
.venue-select:hover {
  border-color: rgba(56, 232, 198, 0.6);
}
.venue-select:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}
.venue-select option {
  background: var(--panel);
  color: var(--text);
}
.vent-rate {
  font-size: 13px;
  color: var(--accent);
  font-family: var(--mono);
}
.vent-rate span {
  color: var(--muted);
}
.vent-body {
  display: flex;
  align-items: center;
  gap: 18px;
  margin-top: 8px;
}
.vent-meta {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.vent-formula {
  font-size: 22px;
  font-family: var(--mono);
  color: var(--text-strong);
}
.vent-formula span {
  color: var(--muted);
  margin: 0 2px;
}
.vent-formula b {
  color: var(--accent);
}
.vent-cap {
  font-size: 12px;
  color: var(--muted);
  font-family: var(--mono);
}

/* kpis */
.kpis {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  margin-bottom: 16px;
}
.kpi {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px 18px;
}
.kpi-icon {
  font-size: 22px;
  font-weight: 700;
}
.kpi-value {
  font-size: 28px;
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}
.kpi-label {
  font-size: 12px;
  color: var(--muted);
  margin-top: 4px;
  text-transform: uppercase;
  letter-spacing: 0.4px;
}

/* panels */
.panel {
  margin-bottom: 16px;
}
.panel-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 14px;
}
h2 {
  font-size: 16px;
}
.panel-sub {
  margin: 3px 0 0;
  color: var(--muted);
  font-size: 12px;
}
.panel-value {
  font-size: 30px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}
.panel-value small {
  font-size: 13px;
  color: var(--muted);
  font-weight: 500;
}
.legend {
  display: flex;
  gap: 18px;
  margin-top: 10px;
  font-size: 12px;
  color: var(--muted);
}
.legend .sw {
  display: inline-block;
  width: 12px;
  height: 3px;
  border-radius: 2px;
  vertical-align: middle;
  margin-right: 6px;
}
.legend .sw.dash {
  background-image: none;
  opacity: 0.8;
}
.grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

/* feed */
.count-pill {
  font-family: var(--mono);
  font-size: 13px;
  color: var(--muted);
  background: var(--bg-2);
  border: 1px solid var(--border);
  border-radius: 999px;
  padding: 3px 12px;
  height: fit-content;
}
.feed {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 460px;
  overflow-y: auto;
}
.feed-empty {
  color: var(--muted);
  font-family: var(--mono);
  font-size: 13px;
  padding: 24px 0;
  text-align: center;
}
.event {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 14px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--bg-2);
  position: relative;
  overflow: hidden;
}
.event::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 3px;
  background: var(--muted);
}
.event.enter::before {
  background: var(--enter);
}
.event.exit::before {
  background: var(--exit);
}
.ev-icon {
  font-size: 20px;
  width: 24px;
  text-align: center;
}
.ev-main {
  flex: 1;
  min-width: 0;
}
.ev-line1 {
  display: flex;
  align-items: center;
  gap: 10px;
}
.ev-verb {
  color: var(--text-strong);
  font-weight: 600;
}
.badge {
  font-size: 10px;
  font-family: var(--mono);
  letter-spacing: 0.5px;
  padding: 2px 7px;
  border-radius: 5px;
  border: 1px solid var(--border);
  color: var(--muted);
}
.badge.group {
  color: var(--accent);
  border-color: rgba(56, 232, 198, 0.4);
  background: rgba(56, 232, 198, 0.08);
}
.ev-chips {
  display: flex;
  gap: 12px;
  margin-top: 5px;
  flex-wrap: wrap;
}
.dchip {
  font-size: 12px;
  color: var(--muted);
  font-family: var(--mono);
}
.dchip b {
  color: var(--text);
}
.ev-right {
  text-align: right;
  white-space: nowrap;
}
.ev-room {
  font-size: 13px;
  color: var(--text);
  font-variant-numeric: tabular-nums;
}
.ev-time {
  font-size: 11px;
  color: var(--muted);
  font-family: var(--mono);
  margin-top: 4px;
}

/* row transitions */
.row-enter-active {
  transition: all 0.45s cubic-bezier(0.22, 1, 0.36, 1);
}
.row-enter-from {
  opacity: 0;
  transform: translateY(-10px);
}
.row-move {
  transition: transform 0.4s ease;
}

.foot {
  margin-top: 24px;
  text-align: center;
  color: var(--muted);
  font-size: 12px;
}

@media (max-width: 880px) {
  .hero,
  .grid-2 {
    grid-template-columns: 1fr;
  }
  .kpis {
    grid-template-columns: repeat(2, 1fr);
  }
  .count-big {
    font-size: 60px;
  }
}
</style>
