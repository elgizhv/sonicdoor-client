import { ref, onMounted, onUnmounted, type Ref } from 'vue'

/** Tracks an element's content width (px) via ResizeObserver — for pixel-perfect SVG. */
export function useElementWidth(el: Ref<HTMLElement | null>, fallback = 600) {
  const width = ref(fallback)
  let ro: ResizeObserver | undefined

  onMounted(() => {
    if (!el.value) return
    ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width
      if (w && w > 0) width.value = w
    })
    ro.observe(el.value)
    width.value = el.value.clientWidth || fallback
  })
  onUnmounted(() => ro?.disconnect())

  return width
}
