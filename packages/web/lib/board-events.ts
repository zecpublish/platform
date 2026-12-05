// Public invalidation flags. Wallet data and payment instructions never travel over this channel.
export interface BoardUpdate {
  tip: boolean
  pending: boolean
  confirmed: boolean
}

export const livePath = '/board-live'
export const updateEvent = 'board:update'
