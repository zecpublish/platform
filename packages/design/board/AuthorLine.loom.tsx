import { HStack, Icon, Text, VStack } from '@loom/primitives'

export interface AuthorLineProps { name: string, detail: string, glyph?: 'shield' }
export const loom = { id: 'cmp_zpublish_author_line', version: '1.0.0' } as const

export function AuthorLine({ name, detail, glyph = 'shield' }: AuthorLineProps) {
  return <HStack width="fill" gap={2} align="center">
    <Icon name={glyph} size={17} color="shield" />
    <VStack width="fill">
      <Text typography="meta" color="byline">{name}</Text>
      {detail && <Text typography="small" color="textMuted">{detail}</Text>}
    </VStack>
  </HStack>
}
