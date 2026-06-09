<script setup lang="ts">
import { computed } from 'vue'

export interface Bar {
  /** Short axis label (e.g. clock time). */
  label: string
  value: number
  color: string
  /** Tooltip / secondary detail. */
  title?: string
}

const props = withDefaults(
  defineProps<{ bars: Bar[]; unit?: string; height?: number }>(),
  { unit: '', height: 150 },
)

const max = computed(() => Math.max(1, ...props.bars.map((b) => b.value)) * 1.1)
</script>

<template>
  <div class="bars" :style="{ height: height + 'px' }">
    <div v-if="bars.length === 0" class="empty">hələ insan yoxdur</div>
    <div
      v-for="(b, i) in bars"
      :key="i"
      class="bar-col"
      :title="b.title ?? `${b.value} ${unit}`"
    >
      <div class="val">{{ Math.round(b.value) }}</div>
      <div class="track">
        <div
          class="fill"
          :style="{ height: (b.value / max) * 100 + '%', background: b.color }"
        />
      </div>
      <div class="axis">{{ b.label }}</div>
    </div>
  </div>
</template>

<style scoped>
.bars {
  display: flex;
  align-items: stretch;
  gap: 6px;
  width: 100%;
}
.empty {
  margin: auto;
  color: var(--muted);
  font-family: var(--mono);
  font-size: 13px;
}
.bar-col {
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}
.val {
  font-size: 10px;
  font-family: var(--mono);
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.track {
  flex: 1;
  width: 100%;
  display: flex;
  align-items: flex-end;
  border-radius: 5px;
  overflow: hidden;
  background: var(--grid);
}
.fill {
  width: 100%;
  border-radius: 5px 5px 0 0;
  transition: height 0.5s cubic-bezier(0.22, 1, 0.36, 1);
  min-height: 2px;
}
.axis {
  font-size: 9px;
  font-family: var(--mono);
  color: var(--muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}
</style>
