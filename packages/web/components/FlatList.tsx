import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useWindowVirtualizer } from '@tanstack/react-virtual'

type FlatListProps<T> = {
  data: T[]
  renderItem: (row: { item: T, index: number }) => ReactNode
  loadingRow: ReactNode
  hasNextPage: boolean
  isLoading: boolean
  isFetching: boolean
  isFetchingNextPage: boolean
  isFetchNextPageError: boolean
  fetchNextPage: () => Promise<unknown>
}

export default function FlatList<T>({
  data, renderItem, loadingRow, hasNextPage, isLoading, isFetching,
  isFetchingNextPage, isFetchNextPageError, fetchNextPage,
}: FlatListProps<T>) {
  const listRef = useRef<HTMLDivElement>(null)
  const [scrollMargin, setScrollMargin] = useState(0)

  useEffect(() => {
    const list = listRef.current
    if (!list) return
    const measureOrigin = () => setScrollMargin(list.getBoundingClientRect().top + window.scrollY)
    measureOrigin()
    // The composer and pending posts can expand above a window-scrolled feed.
    const observer = new ResizeObserver(measureOrigin)
    observer.observe(document.body)
    if (list.parentElement) observer.observe(list.parentElement)
    return () => observer.disconnect()
  }, [])

  const virtualizer = useWindowVirtualizer({
    count: data.length,
    scrollMargin,
    estimateSize: () => 100,
    overscan: 5,
  })
  const rows = virtualizer.getVirtualItems()
  const lastIndex = rows[rows.length - 1]?.index ?? -1

  useEffect(() => {
    if (hasNextPage && lastIndex >= data.length - 1 && !isFetching && !isFetchNextPageError) {
      void fetchNextPage()
    }
  }, [hasNextPage, lastIndex, data.length, isFetching, isFetchNextPageError, fetchNextPage])

  return <div ref={listRef} className="List">
    <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
      {rows.map(row => <div key={row.index} data-index={row.index} ref={virtualizer.measureElement}
        style={{ position: 'absolute', top: 0, width: '100%', transform: `translateY(${row.start - scrollMargin}px)` }}>
        {renderItem({ item: data[row.index], index: row.index })}
      </div>)}
    </div>
    {(isLoading || isFetchingNextPage) && loadingRow}
    {isFetchNextPageError && <button type="button" onClick={() => void fetchNextPage()}>Retry loading more</button>}
  </div>
}
