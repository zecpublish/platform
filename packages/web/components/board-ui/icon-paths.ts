import { shieldPath } from './shield-path'

const paths: Record<string, string> = {
  chevron: 'M4 8l8 8 8-8',
  copy: 'M8 8h12v13H8z M16 5V3H4v14h2',
  check: 'M3 12l6 6L21 6',
  shield: shieldPath,
  heart: 'M20.5 4.9a5.3 5.3 0 0 0-7.5 0L12 6l-1-1.1A5.3 5.3 0 1 0 3.5 12L12 21l8.5-9a5.3 5.3 0 0 0 0-7.1Z',
  reply: 'm9 5-6 6 6 6 M3 11h10a7 7 0 0 1 7 7v1',
  share: 'M12 15V3m-5 5 5-5 5 5 M4 13v7h16v-7',
}

export function boardIconPath(name: string) {
  if (!paths[name]) throw new Error('Unknown board icon ' + name)
  return paths[name]
}
