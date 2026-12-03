/**
 * Svelte action enabling click-and-drag 2D panning on a scrollable container while preserving
 * normal clicks on interactive SVG nodes and buttons via a small pointer-movement threshold.
 * @param {HTMLElement} node
 */
export function dragScroll(node) {
  let down = false
  let dragging = false
  let startX = 0
  let startY = 0
  let scrollLeft = 0
  let scrollTop = 0
  let suppressClick = false

  /** @param {PointerEvent} event */
  function onDown(event) {
    if (event.button !== 0 || event.pointerType === 'touch') return
    down = true
    dragging = false
    startX = event.clientX
    startY = event.clientY
    scrollLeft = node.scrollLeft
    scrollTop = node.scrollTop
  }

  /** @param {PointerEvent} event */
  function onMove(event) {
    if (!down) return
    const dx = event.clientX - startX
    const dy = event.clientY - startY
    if (!dragging && Math.hypot(dx, dy) > 5) {
      dragging = true
      suppressClick = true
      node.dataset.dragging = 'true'
    }
    if (!dragging) return
    node.scrollLeft = scrollLeft - dx
    node.scrollTop = scrollTop - dy
  }

  function onUp() {
    if (!down) return
    down = false
    if (dragging) {
      dragging = false
      delete node.dataset.dragging
      setTimeout(() => { suppressClick = false }, 0)
    }
  }

  /** @param {MouseEvent} event */
  function onClickCapture(event) {
    if (!suppressClick) return
    event.preventDefault()
    event.stopPropagation()
    suppressClick = false
  }

  node.addEventListener('pointerdown', onDown)
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onUp)
  node.addEventListener('click', onClickCapture, true)

  return {
    destroy() {
      node.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      node.removeEventListener('click', onClickCapture, true)
    },
  }
}
