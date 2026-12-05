import { boardIconPath } from './icon-paths'

export function boardIcon(name: string, size: number, color: string) {
  const angular = name === 'check' || name === 'copy' || name === 'chevron'
  return <svg aria-hidden="true" focusable="false" width={size} height={size} viewBox="0 0 24 24">
    <path d={boardIconPath(name)} strokeLinecap={angular ? 'butt' : 'round'} fill="none" stroke={color} strokeWidth={name === 'check' ? 2 : 1.5} strokeLinejoin={angular ? 'miter' : 'round'} />
  </svg>
}
