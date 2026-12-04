/**
 * Svelte action enabling click-and-drag 2D panning on a scrollable container while preserving
 * normal clicks on interactive SVG nodes and buttons via a small pointer-movement threshold.
 * @param {HTMLElement} node
 */
export function dragScroll(node) {
  /** @type {number | null} */
  let activePointerId = null
  let dragging = false
  let startX = 0
  let startY = 0
  let scrollLeft = 0
  let scrollTop = 0
  let suppressClick = false

  function finishDrag() {
    activePointerId = null
    if (dragging) {
      dragging = false
      delete node.dataset.dragging
      setTimeout(() => { suppressClick = false }, 0)
    }
  }

  /** @param {PointerEvent} event */
  function onDown(event) {
    if (event.button !== 0 || event.pointerType === 'touch') return
    activePointerId = event.pointerId
    dragging = false
    startX = event.clientX
    startY = event.clientY
    scrollLeft = node.scrollLeft
    scrollTop = node.scrollTop
  }

  /** @param {PointerEvent} event */
  function onMove(event) {
    if (activePointerId === null || event.pointerId !== activePointerId) return
    // Cancel if the primary button was released outside the window.
    if ((event.buttons & 1) === 0) {
      finishDrag()
      return
    }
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

  /** @param {PointerEvent} event */
  function onUp(event) {
    if (activePointerId === null || event.pointerId !== activePointerId) return
    finishDrag()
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
  window.addEventListener('blur', finishDrag)
  node.addEventListener('click', onClickCapture, true)

  return {
    destroy() {
      node.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      window.removeEventListener('blur', finishDrag)
      node.removeEventListener('click', onClickCapture, true)
    },
  }
}
