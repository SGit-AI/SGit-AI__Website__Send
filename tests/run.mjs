/* run.mjs: runs the parts of the tests that tests/parts.json lists, one after another, each in a process of its own (Issues__Send #534).
 *
 *   node tests/run.mjs                       everything
 *   node tests/run.mjs home tools:look       the parts of a suite, or one part
 *   node tests/run.mjs secret:back --where /secret/       only on this page, for a part that runs on two. Never with --group (cg-1.send.design, Issues__Send #535)
 *   node tests/run.mjs --go-on               shows all that fails. Without it the first failure ends the run
 *   node tests/run.mjs --at-once 2           several at the same time. A busy machine gives time-outs that are no faults
 *   node tests/run.mjs google --in usual,/path/to/chrome     each part once in each of these browsers. `usual` is the one that the tests take by themselves. Two versions can differ: 153 remembers for ever that an
 *                                            import() failed, and 158 asks again. The first line of a run says the version, and when it is not the one of GitHub (`chromium` in parts.json)
 *   node tests/run.mjs --go-on --later 30    the same tests, thirty days from now: a date that somebody wrote into a test or into a stored file shows itself before its day (later.cjs). Needs `faketime`, for Python
 *   node tests/run.mjs --short               before a push, about ten minutes: the gate, and the parts that found most in the red runs until now (found.json, quick.mjs). --short 15 takes fifteen. All parts still run at GitHub
 *   node tests/run.mjs home --late 1500      the code of each page comes 1.5 seconds late, as on a slow machine: a test that looks too early is red every time, and not now and then (chromium.mjs)
 *   node tests/run.mjs --group 3/10          what machine 3 of 10 runs: ci.yml. Every part is in exactly one group
 *   node tests/run.mjs --list                only says what would run;  --pip  says what it needs from Python
 *   node tests/run.mjs --install <folder>    puts there what each part needs from Python, apart for each set; run again with TOOLS=<folder>. A part then finds
 *                                            what its own line in parts.json names, and nothing that is there for another part. Without TOOLS it finds what this machine has
 *
 * The last thing that a run says is every red line, of every part. It draws with the letters of GitHub and in UTC: same.mjs.
 * SEND_API and AXE as in browser.mjs. A part that skips, that ran no test, or that takes five times as long as it does at GitHub (never under three minutes), or that holds more than 3 GB of memory (memory.mjs), is a failure. So is a list that is not complete: it is checked first, each time. */
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync, chmodSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { watch } from './memory.mjs'
import { nearLimit, progress, redList, reds, tooLong } from './progress.mjs'
import { key, quick, unknown } from './quick.mjs'
import { same } from './same.mjs'

const HERE = import.meta.dirname, end = why => { console.error(`::error::${why}`); process.exit(1) }
const { parts: all, apart, chromium: AT_GITHUB } = JSON.parse(readFileSync(path.join(HERE, 'parts.json'), 'utf8'))
const { reds: BEFORE } = JSON.parse(readFileSync(path.join(HERE, 'found.json'), 'utf8'))
const name = p => [p.file, p.part, p.where].filter(Boolean).join(', ')

/** The folder with the Python tools of a part, below TOOLS. A part that names none gets one that does not exist, so that a test never changes with the parts beside it. */
const toolsOf = (p, top) => path.join(path.resolve(top), p.pip?.length ? createHash('sha256').update(JSON.stringify([...p.pip].sort())).digest('hex').slice(0, 12) : 'none')
const alone = p => { if (!process.env.TOOLS) return {}; const at = toolsOf(p, process.env.TOOLS); return { PATH: `${path.join(at, 'bin')}${path.delimiter}${process.env.PATH}` } }
function install(parts, top) {
    for (const [at, pip] of new Map(parts.filter(p => p.pip?.length).map(p => [toolsOf(p, top), p.pip]))) {
        const run = (...c) => { if (spawnSync(c[0], c.slice(1), { stdio: 'inherit' }).status !== 0) end(`could not install ${pip.join(' ')}`) }          // a venv, because it needs PATH alone: some tests start a program with nothing else
        run('python3', '-m', 'venv', at); run(path.join(at, 'bin/python3'), '-m', 'pip', 'install', '--quiet', '--disable-pip-version-check', ...pip)
        writeFileSync(path.join(at, 'installed'), pip.join('\n'))
        console.log(`${pip.join(' ')}  for  ${parts.filter(p => toolsOf(p, top) === at).map(name).join('; ')}`)
    }
}

/** --later <days>. A test starts programs with nothing but a PATH, so `node` and `python3` stand at its front, and each gives its program the later date. Python has it from faketime. Node does not, and hands no faketime on:
 *  with a false clock below it the browser never comes to rest, and what node starts would be later twice. */
const quoted = s => `'${s.replaceAll("'", "'\\''")}'`, places = new Map()
function later(days, env) {
    if (!days) return env
    const where = env.PATH ?? ''; if (!places.has(where)) {
        const at = mkdtempSync(path.join(tmpdir(), 'later-')), find = n => spawnSync('sh', ['-c', `command -v ${n}`], { encoding: 'utf8', env }).stdout.trim(), python = find('python3'), faketime = find('faketime')
        if (!faketime) end('--later needs faketime, for the Python programs: apt-get install faketime')
        const put = (n, lines) => { writeFileSync(path.join(at, n), `#!/bin/sh\n${lines}\n`); chmodSync(path.join(at, n), 0o755) }
        put('node', `unset LD_PRELOAD FAKETIME\nexport LATER=${days}\nexec ${quoted(process.execPath)} --require ${quoted(path.join(HERE, 'later.cjs'))} "$@"`)
        put('python3', `export NO_FAKE_STAT=1\nexec ${quoted(faketime)} -m -f +${days}d ${quoted(python)} "$@"`); places.set(where, at)
    }
    return { ...env, LATER: String(days), NODE_OPTIONS: `${env.NODE_OPTIONS ?? ''} --require ${JSON.stringify(path.join(HERE, 'later.cjs'))}`.trim(), PATH: `${places.get(where)}${path.delimiter}${where}` }
}

/** The page that a part runs on, for a part that the list has for more than one page. */
const page = p => p.where ?? (all.some(x => x.where && x.file === p.file && x.part === p.part) ? `/${p.file}/` : undefined)
const again = p => `node tests/run.mjs ${p.file}${p.part ? `:${p.part}` : ''}${page(p) ? ` --where ${page(p)}` : ''}`

/** The list against the test files: every suite, and every part that a suite declares with parts() of stop.mjs. */
function complete() {
    const wrong = [], names = all.map(name), files = readdirSync(HERE).map(f => f.match(/^test_(\w+)\.mjs$/)?.[1]).filter(Boolean)
    for (const n of new Set(names)) if (names.filter(x => x === n).length > 1) wrong.push(`${n} is there twice`)
    for (const p of all) if (!(p.seconds > 0)) wrong.push(`${name(p)} has no seconds`)
    for (const f of files) {
        const listed = new Set(all.filter(p => p.file === f && !p.where).map(p => p.part))
        if (!listed.size) { if (!apart[f]) wrong.push(`tests/test_${f}.mjs is not in the list`); continue }
        const call = readFileSync(path.join(HERE, `test_${f}.mjs`), 'utf8').match(/\bparts\(([^)]*)\)/)
        if (!call) continue
        const declared = new Set([...call[1].matchAll(/'([^']+)'/g)].map(m => m[1]))
        for (const d of declared) if (!listed.has(d)) wrong.push(`${f} has the part "${d}", and the list has not`)
        for (const l of listed) if (!declared.has(l)) wrong.push(`the list has "${f}, ${l}", and ${f} has no such part`)
    }
    // a comment in the middle of a long line switches off all that follows, and nothing else tells: it happened twice (Issues__Send #534)
    for (const f of readdirSync(HERE).filter(f => f.endsWith('.mjs'))) readFileSync(path.join(HERE, f), 'utf8').split('\n').forEach((l, i) => { if (/(?:^|\s)\/\/ .*[;)] *(?:await [\w.]+\(|assert[.(])/.test(l.replace(/"(?:[^"\\]|\\.)*"/g, '""'))) wrong.push(`tests/${f}:${i + 1}: a check stands behind a comment and does not run`) })
    for (const f of [...new Set(all.map(p => p.file)), ...Object.keys(apart)]) if (!files.includes(f)) wrong.push(`there is no tests/test_${f}.mjs`)
    for (const k of unknown(all, BEFORE)) wrong.push(`tests/found.json names ${k}, and there is no such part`)
    if (wrong.length) end(`tests/parts.json: ${wrong.join('; ')}`)
}
/** The longest first, each to the machine that has the least to do. The same list gives the same groups on every machine. */
function groups(n) {
    const g = Array.from({ length: n }, () => ({ seconds: 0, parts: [] }))
    for (const p of [...all].sort((a, b) => b.seconds - a.seconds || (name(a) < name(b) ? -1 : 1))) { const to = g.reduce((a, b) => b.seconds < a.seconds ? b : a); to.parts.push(p); to.seconds += p.seconds }
    if (g.some(x => !x.parts.length) || g.flatMap(x => x.parts).length !== all.length) end('the groups do not hold every part once')
    return g.map(x => x.parts.reverse())          // the short ones first: a failure among them is then known in seconds, and the whole takes as long as before
}
function chosen(args) {
    const want = [], o = { atOnce: 1 }
    for (let i = 0; i < args.length; i++) {
        const a = args[i]
        if (a === '--go-on') o.goOn = true
        else if (a === '--short') { o.short = /^\d+$/.test(args[i + 1] ?? '') ? Number(args[++i]) : 10; if (o.short < 3) end('--short needs at least 3 minutes: the gate alone takes more than one') }
        else if (a === '--list') o.list = true
        else if (a === '--pip') o.pip = true
        else if (a === '--where') { o.where = args[++i]; if (!o.where?.startsWith('/')) end('--where needs a page like /secret/') }
        else if (a === '--install') { o.install = args[++i]; if (!o.install || o.install.startsWith('-')) end('--install needs a folder') }
        else if (a === '--in') { o.in = (args[++i] ?? '').split(',').filter(Boolean); if (!o.in.length || o.in.some(b => b !== 'usual' && !existsSync(b))) end('--in needs browsers with a comma between them: usual, or the path of one') }
        else if (a === '--later') { o.later = Number(args[++i]); if (!(Number.isInteger(o.later) && o.later > 0)) end('--later needs a number of days') }
        else if (a === '--late') { o.late = Number(args[++i]); if (!(Number.isInteger(o.late) && o.late > 0)) end('--late needs a number of milliseconds, like 1500') }
        else if (a === '--at-once') { o.atOnce = Number(args[++i]); if (!(o.atOnce >= 1)) end('--at-once needs a number') }
        else if (a === '--group') { const m = /^(\d+)\/(\d+)$/.exec(args[++i] ?? ''); if (!m || +m[1] < 1 || +m[1] > +m[2]) end('--group needs a number like 3/10'); o.parts = groups(+m[2])[m[1] - 1] }
        else if (a.startsWith('-')) end(`${a} is not known`)
        else { const [f, p] = a.split(':'), found = all.filter(x => x.file === f && (!p || x.part === p)); if (!found.length) end(`there is no part ${a}`); want.push(...found) }
    }
    if (o.parts && (want.length || o.where)) end('--group runs all of its parts: no names and no --where with it')
    if (o.short) {
        if (o.parts || want.length || o.where) end('--short chooses the parts by itself: no names, no --where and no --group with it')
        const set = quick(all, BEFORE, (o.short * 60 - GATE) * 2); o.parts = set.parts; o.goOn = true; o.atOnce = Math.max(2, o.atOnce)
        o.says = `The short set: the gate, and ${set.parts.length} of ${all.length} parts. It has a part that was red in ${set.found} of the ${set.of} red runs of tests/found.json. The next fault is often in another part, so this is a look before a push and takes the place of nothing: all parts run at GitHub`
    }
    const parts = (o.parts ?? (want.length ? [...new Set(want)] : all)).filter(p => !o.where || page(p) === o.where)
    if (!parts.length) end(`nothing of that runs on ${o.where}`)
    return { ...o, parts }
}
/** For --short: the seconds of the gate, measured on 31 December 2026. */
const GATE = 80
const running = new Set(), ALIKE = same()
/** The version of a browser, '' when there is none: asked in a process of its own, as each part starts it. */
function versionOf(browser) {
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', `const { launch } = await import(${JSON.stringify(new URL('chromium.mjs', import.meta.url).href)}); const b = await launch(); process.stdout.write('VERSION ' + b.version()); await b.close()`], { encoding: 'utf8', timeout: 60000, env: { ...process.env, ...browser !== 'usual' && { ONLY_CHROMIUM: browser } } })
    return /VERSION ([\d.]+)/.exec(r.stdout ?? '')?.[1] ?? ''
}
function run(p) {
    return new Promise(ok => {
        const began = Date.now(), env = later(days, { ...process.env, ...ALIKE.env, ...alone(p), PART: p.part, WHERE: p.where ?? '', ...late && { LATE: String(late) }, ...p.browser && p.browser !== 'usual' && { ONLY_CHROMIUM: p.browser } }), notes = path.join(mkdtempSync(path.join(tmpdir(), 'part-')), 'notes'); let out = ''
        const child = spawn(process.execPath, ['--test', '--test-reporter=tap', '--test-reporter-destination=stdout', `--test-reporter=${new URL('progress.mjs', import.meta.url).href}`, `--test-reporter-destination=${notes}`, path.join('tests', `test_${p.file}.mjs`)], { cwd: path.join(HERE, '..'), env, detached: true })
        const stop = () => { try { process.kill(-child.pid, 'SIGKILL') } catch { /* it has ended */ } }, limit = Math.max(180, 5 * p.seconds) * (late ? 2 : 1), clock = setTimeout(() => { over = true; stop() }, limit * 1000); let over = false, heavy = ''
        const unwatch = watch(child.pid, held => { heavy = held; stop() })
        running.add(stop); child.stdout.on('data', d => { out += d }); child.stderr.on('data', d => { out += d })
        child.on('close', code => {
            clearTimeout(clock); unwatch(); running.delete(stop)
            const count = w => Number(out.match(new RegExp(`^# ${w} (\\d+)`, 'm'))?.[1] ?? 0), skip = out.match(/^(?:# )?SKIP.*/m)?.[0], noted = existsSync(notes) ? readFileSync(notes, 'utf8') : '', did = progress(noted), red = reds(noted), seconds = Math.round((Date.now() - began) / 1000); rmSync(path.dirname(notes), { recursive: true, force: true })
            const why = heavy ? `it was stopped, because it held ${heavy} of memory, and a machine of GitHub ends when it has no more` : over ? tooLong(did, limit, p.seconds) : skip ? `it skipped: ${skip}` : code !== 0 ? (out.match(/^ *not ok \d+ - .*/m)?.[0].trim() ?? `it ended with ${code}`) : count('pass') < 1 ? 'no test ran' : ''
            ok({ name: `${name(p)}${p.version ? `, Chromium ${p.version}` : ''}`, again: `${again(p)}${p.browser ? ` --in ${p.browser}` : ''}${days ? ` --later ${days}` : ''}${late ? ` --late ${late}` : ''}`, why, reds: why ? red : [], stopped: over || !!heavy, out, pass: over || heavy ? did.ended : count('pass'), seconds, near: why ? '' : nearLimit(seconds, limit, p.seconds) })
        })
    })
}

complete()
let { parts, list, pip, goOn, atOnce, install: folder, in: browsers, later: days, late, short, says } = chosen(process.argv.slice(2))
if (pip) console.log([...new Set(parts.flatMap(p => p.pip ?? []))].join(' '))
else if (folder) install(parts, folder)
else if (list) for (const p of parts) console.log(name(p))
else await runAll()

async function runAll() {
    const gate = []
    if (process.env.TOOLS) for (const p of parts) if (p.pip?.length && !existsSync(path.join(toolsOf(p, process.env.TOOLS), 'installed'))) end(`${name(p)} needs ${p.pip.join(' ')}: first node tests/run.mjs --install ${process.env.TOOLS}`)
    const versions = (browsers ?? ['usual']).map(b => [b, versionOf(b)]); for (const [b, v] of versions) console.log(!v ? `No Chromium was found${b === 'usual' ? '' : ` at ${b}`}` : `Chromium ${v}${v === AT_GITHUB ? ', as at GitHub' : `, and GitHub tests with ${AT_GITHUB}: a test can end in another way there`}`)
    if (process.env.GITHUB_ACTIONS && versions[0][1] && versions[0][1] !== AT_GITHUB) console.log(`::warning::GitHub tests with Chromium ${versions[0][1]} now: write it at "chromium" in tests/parts.json`)
    if (browsers) { if (versions.some(([, v]) => !v)) end('one of the browsers of --in does not start'); parts = parts.flatMap(p => versions.map(([browser, version]) => ({ ...p, browser, version }))) }
    if (ALIKE.says) console.log(ALIKE.says)
    if (says) console.log(says)
    if (late) console.log(`The code of each page comes ${late} ms late`)
    if (days) console.log(`For the tests it is ${new Date(Date.now() + days * 86400000).toUTCString()}`)
    const todo = [...parts], done = []; let stopped = false
    if (short) for (const c of [['tools/check.py'], ['tools/good.py', '.', '--limits', 'tools/limits.json']]) {          // before the tests and not beside them, because the gate looks at the built pages too
        const began = Date.now(), g = spawnSync('python3', c, { cwd: path.join(HERE, '..'), encoding: 'utf8', env: { ...process.env, ...ALIKE.env }, maxBuffer: 1 << 28 }), lines = `${g.stdout}\n${g.stderr}`.split('\n').filter(l => /^(FAIL|gate: FAILED|Traceback|\w*Error)/.test(l)), seconds = Math.round((Date.now() - began) / 1000)
        console.log(`${g.status === 0 ? 'ok' : 'FAILED'}  python3 ${c.join(' ')}  (${seconds} s)`); if (g.status !== 0) gate.push({ name: c[0], why: `it ended with ${g.status}`, reds: lines.map(l => ({ name: l, says: '', at: '' })), again: `python3 ${c.join(' ')}` })
    }
    for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { for (const stop of running) stop(); process.exit(1) })
    await Promise.all(Array.from({ length: atOnce }, async (_, lane) => {
        while (todo.length && !stopped) {
            const r = await run(lane === 0 && atOnce > 1 ? todo.pop() : todo.shift());          // the first of several takes the longest part that is left, the others the shortest: they end together, and a quick failure still shows soon
            if (stopped && r.why) continue
            done.push(r); console.log(`::group::${r.why ? 'FAILED' : 'ok'}  ${r.name}  (${r.pass} tests, ${r.seconds} s)\n${r.out}\n::endgroup::`)
            if (r.near && process.env.GITHUB_ACTIONS) console.log(`::warning title=${r.name}::${r.near}`)          // a machine of one's own is often slower, and says nothing about it
            if (r.why) { console.log(`::error title=${r.name}::${r.why.replace(/%/g, '%25')}${r.reds.length > 1 ? `  And ${r.reds.length - 1} more red in this part: the end of the run has all.` : ''}  Again, on your own machine: ${r.again}`); if (!goOn) { stopped = true; for (const stop of running) stop() } }
        }
    }))
    const bad = done.filter(r => r.why), rest = parts.length - done.length
    const table = ['| | Part | Tests | Seconds |', '|---|---|---|---|', ...done.map(r => `| ${r.why ? 'FAILED' : 'ok'} | ${r.name} | ${r.pass} | ${r.seconds} |`)].join('\n')
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${table}\n\n${rest ? `Not run after the first failure: ${rest}\n` : ''}`)
    console.log(`\n${done.length - bad.length} of ${parts.length} parts are good${bad.length ? `, ${bad.length} failed: ${bad.map(r => r.name).join('; ')}` : ''}${rest ? `, ${rest} not run` : ''}`)
    const list = redList([...gate, ...bad]); if (list) { console.log(`\n${list}`); if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\n~~~~text\n${list}\n~~~~\n`) }
    if (bad.length || gate.length || rest || !done.length) process.exitCode = 1
}
