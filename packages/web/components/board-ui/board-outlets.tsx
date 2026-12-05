import { createContext, useContext, type ReactNode } from 'react'

const Outlets = createContext<Readonly<Record<string, ReactNode>>>({})
export const BoardOutlets = Outlets.Provider

export function BoardOutlet({ name }: { name: string, loomParentAxis?: string }) {
  return useContext(Outlets)[name] ?? null
}
