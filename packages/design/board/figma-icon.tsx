import { figmaColor } from './figma-layout'
import { Svg } from 'react-figmaapp'
import { boardIconPath } from '../../web/components/board-ui/icon-paths'

export function boardIcon(name: string, size: number, color: string) {
  const angular = name === 'check' || name === 'copy' || name === 'chevron'
  return <Svg name={name[0].toUpperCase() + name.slice(1)} width={size} height={size} viewBox="0 0 24 24">
    <Svg.Path d={boardIconPath(name)} fill="none" stroke={figmaColor(color)} strokeWidth={name === 'check' ? 2 : 1.5} strokeLinejoin={angular ? 'miter' : 'round'} />
  </Svg>
}
