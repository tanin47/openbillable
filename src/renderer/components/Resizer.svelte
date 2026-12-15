<script lang="ts">
  let {
    width = $bindable(),
    min,
    max,
    edge,
    defaultWidth,
    storageKey,
    testid,
  }: {
    width: number
    min: number
    max: number
    edge: 'left' | 'right'
    defaultWidth: number
    storageKey: string
    testid: string
  } = $props()

  let dragging = $state(false)
  let startX = 0
  let startWidth = 0

  $effect(() => {
    document.body.classList.toggle('select-none', dragging)
    document.body.classList.toggle('cursor-col-resize', dragging)
  })

  const clamp = (w: number) => Math.round(Math.min(max, Math.max(min, w)))

  function save() {
    try {
      localStorage.setItem(storageKey, String(width))
    } catch {}
  }

  function onpointerdown(e: PointerEvent) {
    e.preventDefault()
    e.currentTarget instanceof Element && e.currentTarget.setPointerCapture(e.pointerId)
    dragging = true
    startX = e.clientX
    startWidth = width
  }

  function onpointermove(e: PointerEvent) {
    if (!dragging) return
    const delta = e.clientX - startX
    width = clamp(startWidth + (edge === 'right' ? delta : -delta))
  }

  function onpointerup() {
    if (!dragging) return
    dragging = false
    save()
  }

  function ondblclick() {
    width = defaultWidth
    save()
  }
</script>

<div class="relative w-0 shrink-0 z-10">
  <div
    class={['absolute inset-y-0 -left-1 w-2 cursor-col-resize transition-colors hover:bg-base-content/15', dragging && 'bg-base-content/20']}
    title="Drag to resize, double-click to reset"
    style="-webkit-app-region: no-drag"
    data-testid={testid}
    {onpointerdown}
    {onpointermove}
    {onpointerup}
    onpointercancel={onpointerup}
    {ondblclick}
  ></div>
</div>
