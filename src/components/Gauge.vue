<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    value: number
    max: number
    label?: string
    unit?: string
    color?: string
    size?: number
  }>(),
  { color: '#38e8c6', size: 168, unit: '' },
)

// 270° sweep gauge (gap at the bottom).
const START = 135
const SWEEP = 270
const R = computed(() => props.size / 2 - 14)
const C = computed(() => props.size / 2)

const frac = computed(() => Math.max(0, Math.min(1, props.max ? props.value / props.max : 0)))

function polar(angleDeg: number) {
  const a = (angleDeg * Math.PI) / 180
  return { x: C.value + R.value * Math.cos(a), y: C.value + R.value * Math.sin(a) }
}

function arc(fromFrac: number, toFrac: number): string {
  const a0 = START + SWEEP * fromFrac
  const a1 = START + SWEEP * toFrac
  const p0 = polar(a0)
  const p1 = polar(a1)
  const large = a1 - a0 > 180 ? 1 : 0
  return `M ${p0.x.toFixed(2)} ${p0.y.toFixed(2)} A ${R.value} ${R.value} 0 ${large} 1 ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`
}

const trackPath = computed(() => arc(0, 1))
const valuePath = computed(() => arc(0, frac.value))
</script>

<template>
  <div class="gauge" :style="{ width: size + 'px' }">
    <svg :viewBox="`0 0 ${size} ${size}`" :width="size" :height="size">
      <path :d="trackPath" class="track" fill="none" stroke-width="12" stroke-linecap="round" />
      <path
        :d="valuePath"
        fill="none"
        :stroke="color"
        stroke-width="12"
        stroke-linecap="round"
        class="value"
      />
    </svg>
    <div class="readout">
      <div class="num" :style="{ color }">{{ Math.round(value).toLocaleString() }}</div>
      <div class="unit">{{ unit }}</div>
      <div v-if="label" class="lbl">{{ label }}</div>
    </div>
  </div>
</template>

<style scoped>
.gauge {
  position: relative;
  aspect-ratio: 1;
}
svg {
  display: block;
}
.track {
  stroke: var(--grid);
}
.value {
  transition: stroke-dasharray 0.6s ease, d 0.6s ease;
  filter: drop-shadow(0 0 6px currentColor);
}
.readout {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
}
.num {
  font-size: 34px;
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}
.unit {
  font-size: 12px;
  color: var(--muted);
  font-family: var(--mono);
}
.lbl {
  font-size: 11px;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 0.5px;
  margin-top: 4px;
}
</style>
