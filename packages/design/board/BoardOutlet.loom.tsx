import { VStack } from '@loom/primitives'

export interface BoardOutletProps { name: string }
export const loom = { id: 'cmp_zpublish_outlet', version: '1.0.0' } as const

// The Strict DOM target binds this insertion point to a form control, link or child view.
export function BoardOutlet({ name }: BoardOutletProps) {
  return <VStack label={name} />
}
