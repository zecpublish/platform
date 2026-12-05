import { Generated, Insertable, Selectable, Updateable } from 'kysely'

export interface VotesTable {
  block_height?: number | null;
    id: Generated<number>;
    txid?: string | null;
    poll_id: number;
    poll_txid: string;
    option: number;
}

export type VotesRow = Selectable<VotesTable>
export type InsertableVotes = Insertable<VotesTable>
export type UpdateableVotes = Updateable<VotesTable>
