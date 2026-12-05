export const announcementFloor = 10_000_000
const zatsPerSecond = 5
const maxBidZats = 21_000_000 * 100_000_000

// The original auction decays by one zatoshi every 200 milliseconds.
export function decayedAmount(amount: number, timestampSeconds: number, now: number) {
  return Math.round(amount - (now - timestampSeconds * 1000) / (1000 / zatsPerSecond))
}

export function announcementBid(winningScore?: number) {
  return Math.max(announcementFloor, (winningScore ?? 0) + 1)
}

// A suggested payment gives the next bidder a 0.01 ZEC margin over the leader.
export function suggestedPinBid(minimum: number, winningScore?: number, existingScore = 0) {
  if (winningScore === undefined) return minimum
  const step = 1_000_000
  return Math.max(minimum, Math.ceil((winningScore + step - existingScore) / step) * step)
}

// Parse the input as decimal digits so a one-zatoshi outbid stays exact.
export function parseBidZats(input: string) {
  const match = /^(\d*)(?:\.(\d{0,8}))?$/.exec(input.trim())
  if (!match || !(match[1] || match[2])) return null
  const zats = Number(match[1] + (match[2] ?? '').padEnd(8, '0'))
  return Number.isSafeInteger(zats) && zats > 0 && zats <= maxBidZats ? zats : null
}

export function extendPinBid(amount: number, days: 1 | 7) {
  const bid = amount + days * 86_400 * zatsPerSecond
  return bid <= maxBidZats ? bid : null
}

export function pinDecayEstimate(score: number, postMinimum: number) {
  const floorBid = Math.max(postMinimum, announcementBid())
  return {
    floorBid,
    toFloorSeconds: Math.max(0, score - floorBid + 1) / zatsPerSecond,
    toZeroSeconds: Math.max(0, score) / zatsPerSecond,
  }
}

export function zecAmount(zats: number) {
  if (!Number.isSafeInteger(zats) || zats < 1) throw new Error('Invalid board price')
  const digits = String(zats).padStart(9, '0')
  const fraction = digits.slice(-8).replace(/0+$/, '')
  return digits.slice(0, -8) + (fraction ? '.' + fraction : '')
}

export function parsePoll(memo: string) {
  memo = memo.replace(/^BOARD::\s*\w+\s+/i, '')
  if (!/^POLL::/i.test(memo)) return null
  try {
    const poll = JSON.parse(memo.slice(6))
    if (typeof poll?.q !== 'string' || !poll.q.trim()) return null
    const options: { number: number, label: string }[] = []
    for (let number = 1; number <= 4; number++) {
      const label = poll['o' + number]
      if (label == null || label === '') continue
      if (typeof label !== 'string' || !label.trim()) return null
      options.push({ number, label: label.trim() })
    }
    if (options.length < 2 || new Set(options.map(o => o.label)).size !== options.length) return null
    return { question: poll.q.trim(), options }
  } catch {
    return null
  }
}

export function paymentUri(address: string, memo: string, amountZats: number, secondAddress?: string, authorZats = amountZats) {
  const bytes = new TextEncoder().encode(memo)
  if (!address || !memo.trim() || bytes.length > 512) throw new Error('Invalid board payment')
  const encoded = btoa(String.fromCharCode(...Array.from(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  const postPrice = zecAmount(amountZats)
  const params = new URLSearchParams({ amount: postPrice, memo: encoded })
  if (secondAddress) {
    params.set('address.1', secondAddress)
    params.set('amount.1', zecAmount(authorZats))
    params.set('memo.1', encoded)
  }
  return 'zcash:' + address + '?' + params
}
