/* page-kinds.mjs: website/data/page-kinds.json for the tests: every page that has a policy, and what it may do (Issues__Send #535). */
import { readFileSync } from 'node:fs'
import path from 'node:path'
export const { pages: KINDS, wide: WIDE } = JSON.parse(readFileSync(path.resolve(import.meta.dirname, '../website/data/page-kinds.json'), 'utf8'))
export const PAGES = Object.keys(KINDS), CLOSED = PAGES.filter(p => KINDS[p].closed)
