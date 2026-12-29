/* talks.mjs: what may each page reach, and what did it reach while the tests ran? A report, and never a failure: a talk that no test uses can still be needed (Issues__Send #535, asked by cl-1.security.semgrep).
 *   TALKS=/some/new-file node tests/run.mjs          then
 *   node tools/talks.mjs /some/new-file
 * The left side is website/data/page-kinds.json and HOSTS in tools/sitekit.py, the right side what the browsers of the tests asked for. */
import { readFileSync } from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..'), { pages } = JSON.parse(readFileSync(path.join(root, 'website/data/page-kinds.json'), 'utf8'))
const hosts = Object.fromEntries([...readFileSync(path.join(root, 'tools/sitekit.py'), 'utf8').match(/HOSTS = \{([\s\S]*?)\}/)[1].matchAll(/'([\w-]+)':\s+'https:\/\/([^']+)'/g)].map(([, name, at]) => [name, at])), box = hosts.notes.slice(hosts.notes.indexOf('/'))
/** Our own servers: the two that a page may choose, and the one behind the lanes. */
const SERVERS = new Set(['send.sgraph.ai', 'api.send.sgit.ai', 'dev.send.sgraph.ai'])
/** The name of what was asked for, as page-kinds.json says it. */
const named = host => ['server', 'drive', 'drive-sign-out'].includes(host) ? host : host.endsWith(box) ? 'notes' : host.endsWith(hosts.feedback.slice(hosts.feedback.indexOf('/'))) ? 'feedback' : host.endsWith('.amazonaws.com') ? 'vault-files'
    : Object.keys(hosts).find(n => !['notes', 'feedback'].includes(n) && hosts[n].split('/')[0] === host) ?? (SERVERS.has(host) ? 'server' : host)
const seen = {}; for (const line of readFileSync(process.argv[2], 'utf8').split('\n').filter(Boolean)) { const [at, , host] = line.split('\t'), page = at.replace(/^\/|\/(index\.html)?$/g, ''); (seen[page] ??= new Set()).add(named(host)) }
const rows = Object.entries(pages).map(([page, { talks, closed }]) => { const did = seen[page] ?? new Set(); return { page: `/${page}${page && '/'}`, talks, closed, unused: talks.filter(t => !did.has(t)), more: [...did].filter(t => !talks.includes(t) && t !== 'notes') } })
console.log('page\tmay reach\tno test used\tasked for more'); for (const r of rows) if (r.talks.length || r.more.length) console.log([r.page, r.talks.join(' ') || '-', r.unused.join(' ') || '-', r.more.join(' ') || '-'].join('\t'))
console.log(`\n${rows.filter(r => r.unused.length).length} of ${rows.length} pages may reach something that no test used.`)
