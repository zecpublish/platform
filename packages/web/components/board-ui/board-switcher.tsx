'use client'

import * as Menu from '@radix-ui/react-dropdown-menu'
import { boardIcon } from './board-icon'
import { BoardPicker } from './loom/BoardPicker'
import { boardLabel, BoardChoices } from './board-choices'

export function BoardSwitcher({ board = '', boards, onBoard }: {
  board?: string, boards: string[], onBoard: (name: string) => void,
}) {
  const names = [...new Set(['', board, ...boards])]
  const label = boardLabel(board)
  if (names.length === 1) return <BoardPicker label={label} expandable={false} loomIcon={boardIcon} />

  return <Menu.Root modal={false}>
    <Menu.Trigger className="board-menu-trigger" aria-label={'Switch board, current board: ' + label}>
      <BoardPicker label={label} expandable={true} loomIcon={boardIcon} />
    </Menu.Trigger>
    <Menu.Portal>
      <Menu.Content className="board-menu-content" align="start" sideOffset={4} collisionPadding={8} aria-label="Boards">
        <Menu.RadioGroup value={board} onValueChange={name => { if (name !== board) onBoard(name) }}>
          <BoardChoices names={names} current={board} renderItem={(name, row) =>
            <Menu.RadioItem value={name} textValue={boardLabel(name)} aria-label={boardLabel(name)}>{row}</Menu.RadioItem>} />
        </Menu.RadioGroup>
      </Menu.Content>
    </Menu.Portal>
  </Menu.Root>
}
