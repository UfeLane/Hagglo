// Leaflet 通过 CDN 注入到 window.L，给 TS 一个最小声明就够用了
declare global {
  interface Window {
    L: any
  }
}
export {}
