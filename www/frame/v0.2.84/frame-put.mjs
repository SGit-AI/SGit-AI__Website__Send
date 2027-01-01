#!/usr/bin/env node
/* frame-put.mjs (Issues__Send #941): the bar and the foot of send.sgit.ai, put into another site of Send at its build. Node 18 or later, nothing else.
 *
 *   node frame-put.mjs [folder of the site]            puts the frame that send-frame.json pins into each page that has the marks
 *   node frame-put.mjs --check [folder of the site]    says whether send.sgit.ai has a newer frame; exit code 1 when it has
 *   --from <folder or address>                         where the frames are, instead of https://send.sgit.ai/frame/ (a copy, for a test)
 *
 * send-frame.json, in the folder of the site:
 *   { "version": "v0.2.61", "hash": "<sha256 of the frame, from its manifest.json>",
 *     "kind": "skill" | "demo" | "tool", "name": { "en": "Meeting notes, encrypted", "pt": "Notas de reunião, encriptadas" },
 *     "address": "meeting-notes.skill.send.sgit.ai", "here": "https://send.sgit.ai/skills/", "langs": ["en"] or ["en", "pt"], "dark": false }
 *   dark: true only for a site that has a dark look of its own: then the bar and the foot follow the device too; else they stay light.
 *   Every class of the frame begins with sf-, so that the classes of the site and of the frame never meet.
 *
 * A page takes the frame where it has these marks; what stands between a mark and its end is written again at each run:
 *   <!--send:head--><!--/send:head-->   in <head>: the styles and the menu, from the site's own copy (/_send-frame/<version>/)
 *   <!--send:bar--><!--/send:bar-->     right after <body>
 *   <!--send:foot--><!--/send:foot-->   before </body>
 * The language of a page is its <html lang>. Nothing is loaded from send.sgit.ai when somebody reads the site: the files are copied here, and each one
 * is checked against the sha256 in the manifest, and the manifest against the pinned hash. A version that is out never changes; latest.json only
 * says that a newer one is there. */
import { createHash } from 'node:crypto'
import { readFile, writeFile, mkdir, readdir, stat } from 'node:fs/promises'
import path from 'node:path'

const HOST = 'https://send.sgit.ai'
const SAY = {
    en: { kind: { skill: 'Skill', demo: 'Demo', tool: 'Tool' }, all: { skill: 'All skills', demo: 'All demos', tool: 'All tools' }, made: '<b>A demo.</b> Everything in it is made up.', lang: 'Language' },
    pt: { kind: { skill: 'Skill', demo: 'Demo', tool: 'Ferramenta' }, all: { skill: 'Todas as skills', demo: 'Todas as demos', tool: 'Todas as ferramentas' }, made: '<b>Uma demo.</b> Tudo o que está aqui é inventado.', lang: 'Língua' },
}
const ALL = { skill: '/skills/#sites', demo: '/demos/', tool: '/tools/' }
const FILES = ['bar.en.inc', 'bar.pt.inc', 'foot.en.inc', 'foot.pt.inc', 'frame.css', 'menu.js', 'frame-put.mjs']
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const sha = b => createHash('sha256').update(b).digest('hex')
const stop = text => { console.error(`frame-put: ${text}`); process.exit(2) }

/** One file of the frames, from send.sgit.ai or from a folder. */
async function get(from, name) {
    if (!/^https?:/.test(from)) return readFile(path.join(from, name))
    const r = await fetch(new URL(name, from.endsWith('/') ? from : from + '/'), { redirect: 'error' })
    if (!r.ok) stop(`${name}: ${r.status} from ${from}`)
    return Buffer.from(await r.arrayBuffer())
}

/** The manifest of the pinned version, and each file, checked. */
async function frame(from, version, hash) {
    if (!/^v\d+\.\d+\.\d+$/.test(version) || !/^[0-9a-f]{64}$/.test(hash)) stop('send-frame.json needs "version" (as v0.2.61) and "hash" (64 hex)')
    const m = JSON.parse(await get(from, `${version}/manifest.json`))
    const sums = Object.keys(m.files ?? {}).sort().map(n => `${n} ${m.files[n]}\n`).join('')
    if (m.version !== version || sha(sums) !== m.hash || m.hash !== hash) stop(`the frame ${version} is not the one that send-frame.json pins: do not take it, and ask why`)
    const files = {}
    for (const n of FILES) { if (!m.files[n]) stop(`the frame ${version} has no ${n}`); const b = await get(from, `${version}/${n}`); if (sha(b) !== m.files[n]) stop(`${n} of ${version} is not the one in its manifest`); files[n] = b }
    return files
}

/** The switch of languages, for a site in both: the same page in the other language, as on Send (pt under /pt/). */
function switcher(lang, at) {
    const bare = at.replace(/^\/pt(\/|$)/, '/'), to = { en: bare, pt: '/pt' + bare }
    const a = (l, label) => `<a href="${esc(to[l])}" lang="${l}" hreflang="${l}" translate="no" aria-label="${label}" title="${label}"${l === lang ? ' aria-current="true"' : ''}>${l.toUpperCase()}</a>`
    return `<div class="sf-sg-lang" role="group" aria-label="${SAY[lang].lang}">${a('en', 'English')}${a('pt', 'Português')}</div>`
}

/** The bar for one page: the place marked, the switch, the line under the bar, and the notice of a demo. */
function barFor(template, cfg, lang, at) {
    let bar = template.toString('utf8')
    const here = esc(cfg.here || HOST + ALL[cfg.kind].replace(/#.*/, ''))
    bar = bar.replace(`<a class="sf-sl" href="${here}">`, `<a class="sf-sl sf-here" href="${here}">`)
    for (const group of groups(bar))          // the entry of the menu that holds the place, in its own group and no other (cl-1.send.design: a tool marked Open)
        if (group.includes(`href="${here}"`)) { bar = bar.replace(group, group.replace('<a class="sf-nl"', '<a class="sf-nl sf-here"')); break }
    const pre = lang === 'pt' ? '/pt' : '', words = SAY[lang], name = cfg.name?.[lang] ?? cfg.name?.en ?? cfg.name
    const site = `<div class="sf-at-site"><div class="sf-at-in"><span class="sf-at-kind">${words.kind[cfg.kind]}</span> <b>${esc(name)}</b> <span class="sf-at-ad">${esc(cfg.address)}</span><a href="${HOST}${pre}${ALL[cfg.kind]}" aria-label="${words.all[cfg.kind]}"><span class="sf-at-all-s">${words.all[cfg.kind].split(' ')[0]}</span><span class="sf-at-all-l">${words.all[cfg.kind]}</span></a></div></div>`          // on a phone the first word alone, so the name keeps its room (cl-1.send.design)
    if (cfg.dark === true) bar = bar.replace('<header class="sf-sg-header">', '<header class="sf-sg-header sf-dark">')
    return bar.replace('<!--send:made-->', cfg.kind === 'demo' ? `<p class="sf-at-made">${words.made}</p>` : '')
        .replace('<!--send:lang-->', (cfg.langs ?? ['en']).length > 1 ? switcher(lang, at) : '').replace('<!--send:site-->', site)
}

/** Each group of the menu, whole: from <div class="sf-ni ..."> to the end of that div, with the divs inside it. */
function groups(bar) {
    const out = [], open = /<div class="sf-ni[ "]/g
    for (let m; (m = open.exec(bar));) {
        let depth = 0
        for (const t of bar.slice(m.index).matchAll(/<div\b|<\/div>/g)) { depth += t[0] === '<div' ? 1 : -1; if (!depth) { out.push(bar.slice(m.index, m.index + t.index + t[0].length)); break } }
    }
    return out
}
const footFor = (template, cfg) => { const f = template.toString('utf8'); return cfg.dark === true ? f.replace('<footer class="sf-sg-footer">', '<footer class="sf-sg-footer sf-dark">') : f }

const between = (page, name, inside) => {
    const re = new RegExp(`<!--send:${name}-->[\\s\\S]*?<!--/send:${name}-->|<!--send:${name}-->`)
    return re.test(page) ? page.replace(re, () => `<!--send:${name}-->${inside}<!--/send:${name}-->`) : page
}
async function pages(dir, skip) {
    const out = []
    for (const e of await readdir(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name)
        if (e.isDirectory() && p !== skip && !e.name.startsWith('.') && e.name !== 'node_modules') out.push(...await pages(p, skip))
        else if (e.isFile() && e.name.endsWith('.html')) out.push(p)
    }
    return out
}

async function put(site, from) {
    const cfg = JSON.parse(await readFile(path.join(site, 'send-frame.json'), 'utf8'))
    if (!Object.hasOwn(ALL, cfg.kind ?? '') || !cfg.address || !cfg.name) stop('send-frame.json needs "kind" (skill, demo or tool), "name" and "address"')
    if (cfg.langs !== undefined && (!Array.isArray(cfg.langs) || !cfg.langs.length || cfg.langs.some(l => !Object.hasOwn(SAY, l)))) stop('"langs" in send-frame.json is ["en"], ["pt"] or ["en", "pt"]')
    if (cfg.dark !== undefined && typeof cfg.dark !== 'boolean') stop('"dark" in send-frame.json is true or false')
    const files = await frame(from, cfg.version, cfg.hash), into = path.join(site, '_send-frame', cfg.version)
    await mkdir(into, { recursive: true })
    for (const n of ['frame.css', 'menu.js']) await writeFile(path.join(into, n), files[n])
    const head = `<link rel="stylesheet" href="/_send-frame/${cfg.version}/frame.css"><script src="/_send-frame/${cfg.version}/menu.js" defer></script>`
    let n = 0, all = 0
    for (const file of await pages(site, path.join(site, '_send-frame'))) {
        const page = await readFile(file, 'utf8'); if (!page.includes('<!--send:bar-->')) continue
        all++
        const lang = /<html[^>]*\blang=["']?pt/i.test(page) && (cfg.langs ?? []).includes('pt') ? 'pt' : 'en', at = '/' + path.relative(site, file).split(path.sep).join('/').replace(/(^|\/)index\.html$/, '$1')
        const done = between(between(between(page, 'head', head), 'bar', barFor(files[`bar.${lang}.inc`], cfg, lang, at)), 'foot', footFor(files[`foot.${lang}.inc`], cfg))
        if (done !== page) { await writeFile(file, done); n++ }
    }
    console.log(`frame-put: the frame ${cfg.version} of send.sgit.ai is in ${all} page(s) of ${site}, ${n} changed`)
}

async function check(site, from) {
    const cfg = JSON.parse(await readFile(path.join(site, 'send-frame.json'), 'utf8')), latest = JSON.parse(await get(from, 'latest.json'))
    if (latest.version === cfg.version && latest.hash === cfg.hash) return console.log(`frame-put: up to date (${cfg.version})`)
    console.log(`frame-put: behind. send.sgit.ai has the frame ${latest.version} (hash ${latest.hash}); this site pins ${cfg.version}. Put the new version and hash in send-frame.json after a look at it.`)
    process.exit(1)
}

const args = process.argv.slice(2), flag = n => { const i = args.indexOf(n); if (i < 0) return null; const v = args[i + 1]; args.splice(i, 2); return v }
const from = flag('--from') ?? `${HOST}/frame/`, checking = args.includes('--check'), site = path.resolve(args.filter(a => a !== '--check')[0] ?? '.')
if (!(await stat(path.join(site, 'send-frame.json')).catch(() => null))) stop(`${site} has no send-frame.json`)
await (checking ? check(site, from) : put(site, from))
