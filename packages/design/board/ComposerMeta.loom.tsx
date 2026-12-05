import { Text, VStack } from '@loom/primitives'

export interface ComposerMetaProps { label: string }
export const loom = { id: 'cmp_zpublish_composer_meta', version: '1.0.0' } as const

export function ComposerMeta({ label }: ComposerMetaProps) {
  return <VStack>
    <Text typography="bidAmount" color="priceText">{label}</Text>
  </VStack>
}
