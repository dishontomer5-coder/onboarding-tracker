import * as React from "react"

const MOBILE_BREAKPOINT = 768

const media = () => window.matchMedia(`(width < ${MOBILE_BREAKPOINT}px)`)
function subscribe(onChange) {
  const query = media()
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}
export function useIsMobile() {
  return React.useSyncExternalStore(subscribe, () => media().matches, () => false)
}