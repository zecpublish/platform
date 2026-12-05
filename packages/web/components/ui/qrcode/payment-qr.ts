import genMatrix from './genMatrix'
import transformMatrixIntoPath from './transformMatrixIntoPath'

// Keep the gradient inside the modules and a four-module quiet zone on every side.
export function paymentQrSvg(uri: string) {
  const matrix = genMatrix(uri, 'M')
  const size = matrix.length
  const extent = size + 8
  const { path } = transformMatrixIntoPath(matrix, size)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${extent}" height="${extent}" viewBox="-4 -4 ${extent} ${extent}" shape-rendering="crispEdges">
    <defs><linearGradient id="ink" x2="100%" y2="100%"><stop stop-color="#194D39"/><stop offset="1" stop-color="#092B27"/></linearGradient></defs>
    <rect x="-4" y="-4" width="${extent}" height="${extent}" fill="white"/>
    <path d="${path}" fill="none" stroke="url(#ink)" stroke-width="1"/>
  </svg>`
}
