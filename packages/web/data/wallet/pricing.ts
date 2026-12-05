import policies from '../../public/board-policy.json'

export interface PriceEpoch { height: number, zats: number }

export function boardPolicy(address: string) {
  if (address.startsWith('uregtest1')) return { ...policies.regtest, viewingKey: null }
  if (address.startsWith('utest1')) return { ...policies.testnet, viewingKey: null }
  if (address.startsWith('u1')) return policies.mainnet
  throw new Error('Unrecognized board address network')
}

export function validatePrices(epochs: PriceEpoch[]) {
  if (!Array.isArray(epochs) || epochs[0]?.height !== 0) throw new Error('Price schedule must start at height zero')
  let previous = -1
  for (const { height, zats } of epochs) {
    if (!Number.isSafeInteger(height) || height <= previous || !Number.isSafeInteger(zats) || zats < 1 || zats > 21000000 * 100000000)
      throw new Error('Invalid height or amount in board price schedule')
    previous = height
  }
  return epochs
}

export function priceAt(epochs: PriceEpoch[], height: number) {
  let price = epochs[0].zats
  for (const epoch of epochs) {
    if (epoch.height > height) break
    price = epoch.zats
  }
  return price
}

export function scheduleThrough(epochs: PriceEpoch[], height: number) {
  return JSON.stringify(epochs.filter(epoch => epoch.height <= height).map(({ height, zats }) => ({ height, zats })))
}
