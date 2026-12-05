import { Fragment, type ReactNode } from 'react'
import { css, html } from 'react-strict-dom'
import { boardIcon } from './board-icon'
import { BoardMenuOption } from './loom/BoardMenuOption'

const styles = css.create({
  menu: { backgroundColor: 'var(--board-surface, #060908)', borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--board-border, #376748)' },
})

export const boardLabel = (name: string) => name ? '# ' + name : 'All boards'

export function BoardChoices({ names, current, renderItem }: {
  names: string[], current: string, renderItem?: (name: string, row: ReactNode) => ReactNode,
}) {
  return <html.div style={styles.menu}>{names.map(name => {
    const selected = name === current
    const row = <BoardMenuOption label={boardLabel(name)} selected={selected} loomIcon={boardIcon} />
    return <Fragment key={name}>{renderItem ? renderItem(name, row) : row}</Fragment>
  })}</html.div>
}
