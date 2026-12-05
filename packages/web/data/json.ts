'use server'
// import { FETCH_POSTS_LIMIT } from "./contants";
import { JSONFilePreset } from 'lowdb/node';
import SqliteDB from 'better-sqlite3';
import { Low } from 'lowdb';
import path from 'path';


export type Data = {
  posts: {
    [key: string]: any,
  },
  users: {
    [key: string]: any,
  },
  profiles?: {
    [key: string]: any,
  },
  tweets?: {
    [key: string]: any,
  },
  conversations?: {
    [key: string]: any,
  },
};


export async function getDb() {
  const db = await JSONFilePreset<Data>(process.env.ARCHIVE_DB_PATH || path.resolve('data/db.json'), { posts: [], users: [] });

  return db;
}