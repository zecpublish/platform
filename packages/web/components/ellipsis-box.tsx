'use client'

import { AddressEllipsis } from './board-ui/address-ellipsis'

export interface TruncateProps {
  text: string
  width?: number
  offset?: number
  ellipsis?: string
  className?: string
}

export default function EllipsisBox({ width, className, ...props }: TruncateProps) {
  return <div className={className} style={{ width: width || '100%', minWidth: 0 }}>
    <AddressEllipsis {...props} />
  </div>
}
