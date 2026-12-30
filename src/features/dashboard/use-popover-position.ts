import { useLayoutEffect, type RefObject } from 'react'

export function usePopoverPosition(open: boolean, trigger: RefObject<HTMLElement | null>, panel: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    if (!open) return
    const node = panel.current!
    // Clamp to the visible screen, including when a phone keyboard opens.
    function place() {
      const rect = trigger.current!.getBoundingClientRect()
      const view = window.visualViewport
      const top = view?.offsetTop ?? 0
      const height = view?.height ?? window.innerHeight
      // Leave room for the Save / Discard bar on phones when space permits.
      const bottom = top + height - (window.innerWidth <= 700 && height >= 540 ? 104 : 0)
      const width = view?.width ?? window.innerWidth
      node.style.setProperty('max-height', Math.max(0, height - 20) + 'px')
      const roomBelow = bottom - rect.bottom
      const below = roomBelow >= node.offsetHeight + 16 || roomBelow >= rect.top - top
      const y = below ? rect.bottom + 6 : rect.top - node.offsetHeight - 6
      node.style.setProperty('top', Math.max(top + 10, Math.min(y, bottom - node.offsetHeight - 10)) + 'px')
      const left = view?.offsetLeft ?? 0
      const edge = left + width - node.offsetWidth - 10
      const x = rect.left <= edge ? rect.left : rect.right - node.offsetWidth
      node.style.setProperty('left', Math.max(left + 10, Math.min(x, edge)) + 'px')
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(node)
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    window.visualViewport?.addEventListener('resize', place)
    window.visualViewport?.addEventListener('scroll', place)
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
      window.visualViewport?.removeEventListener('resize', place)
      window.visualViewport?.removeEventListener('scroll', place)
    }
  }, [open, trigger, panel])
}
