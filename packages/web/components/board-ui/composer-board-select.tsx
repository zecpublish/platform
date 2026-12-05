'use client'

import * as Select from '@radix-ui/react-select'
import { boardIcon } from './board-icon'
import { BoardDestination } from './loom/BoardDestination'

export const newBoardOption = '$new'
const general = '$general'

export function ComposerBoardSelect({ boards, selected, onSelect }: {
  boards: string[], selected: string, onSelect: (name: string) => void,
}) {
  const options = [
    { value: general, label: 'General' },
    ...boards.map(name => ({ value: name, label: '# ' + name })),
    { value: newBoardOption, label: 'New board…' },
  ]
  const value = selected || general
  const label = options.find(option => option.value === value)!.label
  return <Select.Root value={value} onValueChange={name => onSelect(name === general ? '' : name)}>
    <Select.Trigger className="board-destination" aria-label={'Board: ' + label}>
      <BoardDestination loomIcon={boardIcon} value={label} />
    </Select.Trigger>
    <Select.Portal>
      <Select.Content position="popper" sideOffset={3} collisionPadding={8} className="board-destinations">
        <Select.Viewport>{options.map(option =>
          <Select.Item key={option.value} value={option.value} textValue={option.label} className="board-destination-option">
            <Select.ItemText>{option.label}</Select.ItemText><Select.ItemIndicator>{boardIcon('check', 16, 'currentColor')}</Select.ItemIndicator>
          </Select.Item>
        )}</Select.Viewport>
      </Select.Content>
    </Select.Portal>
  </Select.Root>
}
