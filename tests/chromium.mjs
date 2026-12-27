/* chromium.mjs: finds Playwright, and starts Chromium. One place for every test (Issues__Send #535). Playwright is here for the project or for the whole machine; Chromium is the one of
 * Playwright, or the one at CHROMIUM_PATH. When one of the two is missing it says SKIP and fails: stop.mjs. */
import { execSync } from 'node:child_process'
import path from 'node:path'
import { stop } from './stop.mjs'

export const { chromium } = await import('playwright').catch(() => import(path.join(execSync('npm root -g').toString().trim(), 'playwright/index.mjs'))).catch(() => stop('playwright is not installed'))
export const launch = () => chromium.launch().catch(() => chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' })).catch(() => stop('chromium is not available'))
