import { Database } from 'bun:sqlite'
import { readFileSync, readdirSync } from 'node:fs'

/** A D1-shaped wrapper over an in-memory SQLite database with the site's schema. */
export function d1() {
  const db = new Database(':memory:')
  db.exec('PRAGMA foreign_keys = ON')
  const dir = new URL('../migrations/', import.meta.url)
  for (const file of readdirSync(dir).sort()) db.exec(readFileSync(new URL(file, dir), 'utf8'))
  const statement = (/** @type {string} */ sql, /** @type {unknown[]} */ args = []) => ({
    bind: (/** @type {unknown[]} */ ...values) => statement(sql, values),
    first: async () => db.query(sql).get(.../** @type {any[]} */ (args)) ?? null,
    all: async () => ({ results: db.query(sql).all(.../** @type {any[]} */ (args)) }),
    run: async () => { const done = db.query(sql).run(.../** @type {any[]} */ (args)); return { meta: { changes: done.changes } } },
  })
  return { db, binding: /** @type {any} */ ({ prepare: (/** @type {string} */ sql) => statement(sql), batch: async (/** @type {any[]} */ list) => Promise.all(list.map(item => item.run())) }) }
}

