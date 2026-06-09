<script setup lang="ts">
import { computed, ref } from 'vue'
import { useElementWidth } from '../useElementWidth'

const props = withDefaults(
  defineProps<{
    values: number[]
    height?: number
    color?: string
    /** Force a fixed y-max; otherwise auto-scales to the data (with headroom). */
    max?: number
    /** Optional horizontal reference line value (e.g. a capacity threshold). */
    reference?: number
    unit?: string
    /** Quantize the upper bound to "nice" steps so gridlines read cleanly. */
    stepHint?: number
  }>(),
  { height: 120, color: '#38e8c6', unit: '' },
)

const host = ref<HTMLElement | null>(null)
const width = useElementWidth(host, 600)

const PAD = { t: 12, r: 12, b: 16, l: 34 }
const uid = Math.round(Math.random() * 1e9).toString(36)

const innerW = computed(() => Math.max(10, width.value - PAD.l - PAD.r))
const innerH = computed(() => Math.max(10, props.height - PAD.t - PAD.b))

const yMax = computed(() => {
  const dataMax = Math.max(props.max ?? 0, props.reference ?? 0, ...props.values, 1)
  if (props.max) return props.max
  const step = props.stepHint ?? niceStep(dataMax)
  return Math.max(step, Math.ceil((dataMax * 1.15) / step) * step)
})

function niceStep(v: number): number {
  const pow = Math.pow(10, Math.floor(Math.log10(v || 1)))
  const n = v / pow
  const base = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10
  return base * pow
}

function x(i: number, n: number): number {
  if (n <= 1) return PAD.l + innerW.value
  return PAD.l + (i / (n - 1)) * innerW.value
}
function y(v: number): number {
  return PAD.t + innerH.value * (1 - v / yMax.value)
}

const linePath = computed(() => {
  const v = props.values
  if (v.length === 0) return ''
  return v.map((val, i) => `${i === 0 ? 'M' : 'L'} ${x(i, v.length).toFixed(1)} ${y(val).toFixed(1)}`).join(' ')
})

const areaPath = computed(() => {
  const v = props.values
  if (v.length === 0) return ''
  const base = y(0).toFixed(1)
  const start = `${x(0, v.length).toFixed(1)} ${base}`
  const end = `${x(v.length - 1, v.length).toFixed(1)} ${base}`
  return `M ${start} L ${linePath.value.slice(2)} L ${end} Z`
})

const last = computed(() => props.values[props.values.length - 1])
const lastX = computed(() => x(props.values.length - 1, props.values.length))
const lastY = computed(() => (last.value == null ? 0 : y(last.value)))

const gridLines = computed(() => {
  const lines: { y: number; label: string }[] = []
  for (let i = 0; i <= 2; i++) {
    const val = (yMax.value / 2) * i
    lines.push({ y: y(val), label: fmt(val) })
  }
  return lines
})

const refY = computed(() => (props.reference == null ? null : y(props.reference)))

function fmt(v: number): string {
  if (v >= 1000) return `${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k`
  return Math.round(v).toString()
}
</script>

<template>
  <div ref="host" class="area-chart">
    <svg :viewBox="`0 0 ${width} ${height}`" :width="width" :height="height" role="img">
      <defs>
        <linearGradient :id="`grad-${uid}`" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" :stop-color="color" stop-opacity="0.45" />
          <stop offset="100%" :stop-color="color" stop-opacity="0" />
        </linearGradient>
      </defs>

      <!-- gridlines + y labels -->
      <g class="grid">
        <line
          v-for="(g, i) in gridLines"
          :key="i"
          :x1="PAD.l"
          :x2="width - PAD.r"
          :y1="g.y"
          :y2="g.y"
        />
        <text v-for="(g, i) in gridLines" :key="`t${i}`" :x="PAD.l - 6" :y="g.y + 3" class="ylabel">
          {{ g.label }}
        </text>
      </g>

      <!-- reference threshold -->
      <line
        v-if="refY != null"
        class="ref"
        :x1="PAD.l"
        :x2="width - PAD.r"
        :y1="refY"
        :y2="refY"
      />

      <path :d="areaPath" :fill="`url(#grad-${uid})`" />
      <path :d="linePath" fill="none" :stroke="color" stroke-width="2" vector-effect="non-scaling-stroke" />

      <g v-if="last != null">
        <circle :cx="lastX" :cy="lastY" r="5" :fill="color" class="pulse" />
        <circle :cx="lastX" :cy="lastY" r="3" fill="#fff" />
      </g>
    </svg>
  </div>
</template>

<style scoped>
.area-chart {
  width: 100%;
}
svg {
  display: block;
}
.grid line {
  stroke: var(--grid);
  stroke-width: 1;
}
.ylabel {
  fill: var(--muted);
  font-size: 10px;
  font-family: var(--mono);
  text-anchor: end;
}
.ref {
  stroke: var(--warn);
  stroke-width: 1;
  stroke-dasharray: 4 4;
  opacity: 0.7;
}
.pulse {
  animation: pulse 1.6s ease-out infinite;
  transform-box: fill-box;
  transform-origin: center;
}
@keyframes pulse {
  0% {
    opacity: 1;
  }
  100% {
    opacity: 0.4;
  }
}
</style>
