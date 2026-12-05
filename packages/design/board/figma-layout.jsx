import { createElement } from 'react'
import { css, html as host } from 'board-figma-host'
import { normalize } from 'board-figma-normalize'

export { css }

// Figma has no CSS cascade. Use the authored fallback for the terminal artboards.
export function figmaColor(value) {
  return typeof value === 'string' ? value.replace(/^var\(--board-[\w-]+, (#[a-f\d]+|transparent)\)$/i, '$1') : value
}

// Carry the authored layout through Yoga. The plugin needs the axis and sizing
// intent to rebuild editable native frames after headless rendering.
const layers = new Map()
export const html = Object.fromEntries(Object.entries(host).map(([tag, Component]) => [
  tag, function Layer(props) {
    const key = 'zpublish-layout-' + layers.size
    const style = Object.fromEntries(Object.entries(normalize(props.style)).map(([key, value]) => [key, figmaColor(value)]))
    if (style.fontFamily?.includes('--font-mono')) style.fontFamily = 'IBM Plex Mono'
    if (style.textAlign === 'end') style.textAlign = 'right'
    if (style.textAlign === 'start') style.textAlign = 'left'
    layers.set(key, { tag, style, addressLine: props['data-address-ellipsis'] !== undefined, name: props['aria-label'] || props.id || tag })
    // A flex label wraps form controls and must be an auto-layout frame in Figma.
    const element = tag === 'label' && style.display === 'flex' ? host.div : Component
    return createElement(element, { ...props, style, 'aria-label': key })
  },
]))

const alignment = { center: 'CENTER', 'flex-end': 'MAX', 'space-between': 'SPACE_BETWEEN' }

export function withNativeLayout(render) {
  layers.clear()
  const snapshot = render()

  function visit(node, parent) {
    const layer = layers.get(node.name)
    const style = layer?.style || {}
    const text = node.type === 'TEXT'
    const frame = node.type === 'FRAME'
    if (layer) node.name = layer.name === 'div' && style.flexDirection
      ? (style.flexDirection === 'row' ? 'HStack' : 'VStack') : layer.name
    if (!layer && !parent && !text) {
      node.children?.forEach(child => visit(child))
      return
    }

    // The Figma importer doesn't paint CSS text-overflow. Fit the editable
    // prefix to this frame using the IBM Plex Mono advance and the fixed suffix.
    if (layer?.addressLine) {
      const [head, tail] = node.children
      const advance = head.style.fontSize * 0.6
      const suffixWidth = Math.ceil(tail.characters.length * advance)
      const capacity = Math.max(0, Math.floor((node.width - suffixWidth) / advance))
      if (head.characters.length > capacity) {
        head.characters = capacity ? head.characters.slice(0, capacity - 1) + '…' : ''
        head.characterStyleOverrides = head.characterStyleOverrides?.slice(0, capacity)
      }
    }

    if (text && ['span', 'h1', 'h3', 'input value', 'textarea value'].includes(node.name))
      node.name = node.characters.split('\n')[0].slice(0, 60) || 'Text'
    const row = (style.flexDirection || (style.display === 'flex' ? 'row' : 'column')) === 'row'
    // Keep wrapping toolbars and the image behind the address in their measured
    // positions. The live importer supports non-wrapping native stacks.
    const absoluteChild = node.children?.some(child => layers.get(child.name)?.style.position === 'absolute')
    const stack = frame && layer && !absoluteChild && style.flexWrap !== 'wrap'
    function sizing(axis) {
      const value = style[axis]
      if (typeof value === 'number' || (typeof value === 'string' && value !== '100%' && value !== 'auto')) return 'FIXED'
      if (!parent) return axis === 'height' && stack && !style.minHeight ? 'HUG' : 'FIXED'
      const main = (axis === 'width') === parent.row
      if (value === '100%' || (main && style.flexGrow > 0)) return 'FILL'
      if (!main && parent[axis] !== 'HUG' && (style.alignSelf || parent.align) === 'stretch') return 'FILL'
      if (style[axis === 'width' ? 'minWidth' : 'minHeight'] > 0) return 'FIXED'
      return stack || text ? 'HUG' : 'FIXED'
    }
    const width = sizing('width')
    const height = text ? 'HUG' : sizing('height')
    const layout = { width, height }
    if (text) layout.textAutoResize = width === 'HUG' ? 'WIDTH_AND_HEIGHT' : 'HEIGHT'
    if (stack) {
      const inset = side => style['padding' + side] ?? style.padding ?? 0
      Object.assign(layout, {
        mode: row ? 'HORIZONTAL' : 'VERTICAL',
        gap: (row ? style.columnGap : style.rowGap) ?? style.gap ?? 0,
        padding: { top: inset('Top'), right: inset('Right'), bottom: inset('Bottom'), left: inset('Left') },
        primaryAlign: alignment[style.justifyContent] || 'MIN',
        counterAlign: alignment[style.alignItems] || 'MIN',
      })
    }
    node.liveLayout = layout
    const context = stack ? { row, width, height, align: style.alignItems || 'stretch' } : undefined
    node.children?.forEach(child => visit(child, context))
  }

  visit(snapshot.file.document)
  return snapshot
}
