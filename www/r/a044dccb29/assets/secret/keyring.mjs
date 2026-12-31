/* secret/keyring.mjs, with its comments: website/assets/secret/keyring.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
export const FORMAT = 'send.sgit.ai/keyring', V = 1
export const RP_ID = 'send.sgit.ai'          // the name the passkeys are tied to: Dinis decides; until then this one constant
export const ITERATIONS = 600_000, WORDS = 8, DAY = 86_400_000, YEAR = 365 * DAY, AWAY = 90 * DAY, SOFT_LIMIT = 1024 * 1024
const enc = new TextEncoder(), dec = new TextDecoder()
const subtle = () => globalThis.crypto.subtle

export const use = { random: n => globalThis.crypto.getRandomValues(new Uint8Array(n)) }


export const b64u = bytes => { let s = ''; for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') }
export const unb64u = text => { if (typeof text !== 'string' || !/^[A-Za-z0-9_-]*$/.test(text)) throw fault('damaged'); const s = atob(text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - text.length % 4) % 4)); return Uint8Array.from(s, c => c.charCodeAt(0)) }
const uuid = () => { const b = use.random(16); b[6] = b[6] & 0x0f | 0x40; b[8] = b[8] & 0x3f | 0x80; const h = [...b].map(x => x.toString(16).padStart(2, '0')).join(''); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}` }
const wipe = bytes => { if (bytes) new Uint8Array(bytes.buffer ?? bytes).fill(0) }
function fault(code, message = code) { return Object.assign(new Error(message), { code }) }
export function canonical(value) {
    if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`
    if (value && typeof value === 'object') return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`
    return JSON.stringify(value)
}
const clone = value => JSON.parse(JSON.stringify(value))


export function makeWords(list, n = WORDS) {
    if (!Array.isArray(list) || list.length < 256) throw fault('words', 'a list of words is needed')
    const limit = Math.floor(65536 / list.length) * list.length, out = []
    while (out.length < n) { const b = use.random(2), x = b[0] << 8 | b[1]; if (x < limit) out.push(list[x % list.length]) }
    return out.join(' ')
}
export const normalWords = text => String(text ?? '').toLowerCase().trim().split(/\s+/).filter(Boolean).join(' ')

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
export function makeRecovery() {
    const bytes = use.random(16); let bits = '', text = ''
    for (const b of bytes) bits += b.toString(2).padStart(8, '0')
    bits += '00'
    for (let i = 0; i < bits.length; i += 5) text += B32[parseInt(bits.slice(i, i + 5), 2)]
    return { bytes, text: text.match(/.{1,4}/g).join('-') }
}
export function readRecovery(text) {
    const clean = String(text ?? '').toUpperCase().replace(/[\s-]/g, '').replace(/0/g, 'O').replace(/1/g, 'I').replace(/8/g, 'B')
    if (clean.length !== 26 || [...clean].some(c => !B32.includes(c))) throw fault('mistyped', 'That recovery code does not look right: check each character.')
    let bits = ''; for (const c of clean) bits += B32.indexOf(c).toString(2).padStart(5, '0')
    if (bits.slice(128) !== '00') throw fault('mistyped', 'That recovery code does not look right: check each character.')
    return Uint8Array.from({ length: 16 }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8), 2))
}

export async function prfInput(prfSalt) {
    const salt = typeof prfSalt === 'string' ? unb64u(prfSalt) : prfSalt
    return new Uint8Array(await subtle().digest('SHA-256', new Uint8Array([...enc.encode(`${FORMAT}/v1/prf`), ...salt])))
}

export function makeOptions({ rpId = RP_ID, rpName = 'Send', userId, name, displayName = name, challenge = use.random(32) }) {
    if (!(userId instanceof Uint8Array) || userId.length < 16) throw fault('user', 'a random user id of at least 16 bytes is needed')
    return { rp: { id: rpId, name: rpName }, user: { id: userId, name, displayName }, challenge, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { residentKey: 'required', userVerification: 'required' }, extensions: { prf: {} } }
}
export async function getOptions({ rpId = RP_ID, prfSalt, credentialIds = [], challenge = use.random(32) }) {
    return { rpId, challenge, userVerification: 'required', allowCredentials: credentialIds.map(id => ({ type: 'public-key', id: unb64u(id) })), extensions: { prf: { eval: { first: await prfInput(prfSalt) } } } }
}


const lockAad = (file, way) => enc.encode(JSON.stringify([FORMAT, V, file.id, file.gen, way.id, way.kind, way.credentialId ?? '', way.salt ?? '', way.iterations ?? 0]))
const bodyAad = file => enc.encode(JSON.stringify([FORMAT, V, file.id, file.gen, file.rev]))

async function wayKey(file, way, secret) {
    if (secret.kind !== way.kind) throw fault('wrong-way')
    const hkdf = async (ikm, info) => subtle().deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: unb64u(file.prfSalt), info: enc.encode(info) },
        await subtle().importKey('raw', ikm, 'HKDF', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
    if (way.kind === 'passkey') {
        if (secret.credentialId !== way.credentialId) throw fault('wrong-way')
        const prf = new Uint8Array(secret.prf); if (prf.length !== 32) throw fault('no-prf', 'This passkey gave no key: it cannot open the file.')
        return hkdf(prf, `${FORMAT}/v1/passkey|${way.credentialId}`)
    }
    if (way.kind === 'recovery') return hkdf(secret.code instanceof Uint8Array ? secret.code : readRecovery(secret.code), `${FORMAT}/v1/recovery`)
    if (way.kind === 'words') {
        const n = way.iterations; if (!Number.isInteger(n) || n < 1000 || n > 10_000_000) throw fault('damaged')
        const words = normalWords(secret.words); if (words.split(' ').length !== WORDS) throw fault('wrong', 'Those are not the words of this file.')
        return subtle().deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64u(way.salt), iterations: n },
            await subtle().importKey('raw', enc.encode(words), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
    }
    throw fault('damaged')
}
function wayEntry(spec, iterations) {
    if (spec.kind === 'passkey') { if (typeof spec.credentialId !== 'string' || !spec.credentialId) throw fault('way'); return { id: `pk-${spec.credentialId}`, kind: 'passkey', credentialId: spec.credentialId } }
    if (spec.kind === 'words') return { id: `words-${b64u(use.random(6))}`, kind: 'words', salt: b64u(use.random(16)), iterations }
    if (spec.kind === 'recovery') return { id: `recovery-${b64u(use.random(6))}`, kind: 'recovery' }
    throw fault('way')
}
async function lock(file, way, secret, dataKeyBytes) {
    const iv = use.random(12), key = await wayKey(file, way, secret)
    return { ...way, iv: b64u(iv), ct: b64u(await subtle().encrypt({ name: 'AES-GCM', iv, additionalData: lockAad(file, way) }, key, dataKeyBytes)) }
}
async function unlockBytes(file, way, secret) {
    const key = await wayKey(file, way, secret)
    try { return new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv: unb64u(way.iv), additionalData: lockAad(file, way) }, key, unb64u(way.ct))) }
    catch { throw fault('wrong', way.kind === 'words' ? 'Those are not the words of this file.' : way.kind === 'recovery' ? 'That recovery code does not open this file.' : 'This passkey does not open this file.') }
}
const dataKeyOf = bytes => subtle().importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt'])
const findWay = (file, secret) => file.ways.find(w => w.kind === secret.kind && (w.kind !== 'passkey' || w.credentialId === secret.credentialId))


const outerOf = file => { const { body, ...rest } = file; return clone(rest) }
function checkShape(file) {
    if (!file || typeof file !== 'object' || file.format !== FORMAT) throw fault('not-a-keyring', 'This is not a Send keyring.')
    if (file.v !== V) throw fault('version', `This keyring is version ${JSON.stringify(file.v)}, which this page cannot read. Nothing was changed.`)
    const ok = typeof file.id === 'string' && Number.isInteger(file.rev) && file.rev >= 0 && Number.isInteger(file.gen) && file.gen >= 1 && typeof file.prfSalt === 'string'
        && Array.isArray(file.ways) && file.ways.length >= 1 && file.ways.length <= 64 && file.body && typeof file.body.iv === 'string' && typeof file.body.ct === 'string'
        && file.ways.every(w => w && typeof w.id === 'string' && ['passkey', 'words', 'recovery'].includes(w.kind) && typeof w.iv === 'string' && typeof w.ct === 'string')
        && new Set(file.ways.map(w => w.id)).size === file.ways.length
    if (!ok) throw fault('damaged', 'This keyring is damaged.')
    return file
}
async function sealBody(file, body, dataKey) {
    const iv = use.random(12), text = enc.encode(JSON.stringify({ ...body, outer: outerOf(file) }))
    try { const ct = await subtle().encrypt({ name: 'AES-GCM', iv, additionalData: bodyAad(file) }, dataKey, text); return { ...file, body: { iv: b64u(iv), ct: b64u(ct) } } }
    finally { wipe(text) }          // the plain body, overwritten once it is encrypted
}
async function openBody(file, dataKey) {
    let body, plain = null
    try { plain = new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv: unb64u(file.body.iv), additionalData: bodyAad(file) }, dataKey, unb64u(file.body.ct))); body = JSON.parse(dec.decode(plain)) }
    catch { throw fault('damaged', 'This keyring is damaged.') }
    finally { wipe(plain) }          // the decrypted bytes, overwritten once read
    if (canonical(body.outer) !== canonical(outerOf(file))) throw fault('changed', 'The readable part of this keyring was changed by someone without a way in. Nothing in it was used.')
    const { outer, ...rest } = body
    return rest
}


export const tick = (now, seen = 0) => Math.max(Math.floor(now) * 1000, seen + 1)
const capOf = now => (Math.floor(now) + YEAR) * 1000          // an hlc beyond a year from now is damage, wherever it is found (security round 125)
const highest = (body, now = Date.now()) => Math.max(0, ...[...Object.values(body.items ?? {}).flat().map(i => i.hlc ?? 0), ...(body.devices ?? []).map(d => d.lastSeen ?? 0)].filter(t => t <= capOf(now)))
function stamp(session, now, device) {
    const t = tick(now, Math.max(highest(session.body, now), Math.min(session.clock ?? 0, capOf(now)))); session.clock = t
    if (device) { const d = session.body.devices.find(x => x.id === device.id); if (d) { d.lastSeen = t; if (device.name) d.name = device.name } else session.body.devices.push({ id: device.id, name: device.name ?? '', lastSeen: t }) }
    return t
}


export async function create({ ways, device, items = {}, now = Date.now(), iterations = ITERATIONS }) {
    if (!Array.isArray(ways) || ways.length < 2 || !ways.some(w => w.kind === 'recovery') || ways.filter(w => w.kind === 'recovery').length > 1 || ways.filter(w => w.kind === 'words').length > 1) throw fault('ways', 'A keyring needs the recovery code and at least one more way in, with at most one set of words.')
    if (!device?.id) throw fault('device')
    const dataKeyBytes = use.random(32)
    try {
        let file = { format: FORMAT, v: V, id: uuid(), rev: 0, gen: 1, prfSalt: b64u(use.random(32)), ways: [], body: { iv: '', ct: '' } }
        const meta = []
        for (const spec of ways) { const entry = wayEntry(spec, iterations); file.ways.push(await lock(file, entry, spec, dataKeyBytes)); meta.push({ id: entry.id, kind: entry.kind, name: String(spec.name ?? ''), createdAt: new Date(now).toISOString(), by: device.id }) }
        const session = { file, dataKey: await dataKeyOf(dataKeyBytes), body: { ways: meta, devices: [], removedWays: [], toLockAgain: [], items: {} }, clock: 0 }
        const t = stamp(session, now, device)
        for (const [kind, list] of Object.entries(items)) session.body.items[kind] = list.map(item => ({ ...item, id: item.id ?? uuid(), hlc: t, by: device.id }))
        session.file = await sealBody(file, session.body, session.dataKey)
        return session
    } finally { wipe(dataKeyBytes) }
}

export async function open(file, secret, { memory = null, now = Date.now() } = {}) {
    checkShape(file)
    if (memory && memory.id === file.id && (file.gen < memory.gen || file.gen === memory.gen && file.rev < memory.rev)) throw fault('older', 'This keyring is older than one this device has already seen. It may have been put back by someone else.')
    const way = findWay(file, secret)
    if (!way) throw fault(secret.kind === 'passkey' ? 'needs-other-way' : 'wrong-way', secret.kind === 'passkey' ? 'This device needs your words or your recovery code once.' : 'This keyring has no such way in.')
    const bytes = await unlockBytes(file, way, secret)
    try {
        const dataKey = await dataKeyOf(bytes), { body, warnings } = mergeBodies(await openBody(file, dataKey), { items: {} }, { now })          // the same cap and rules as a merge
        return { file, dataKey, body, clock: highest(body, now), warnings }
    } finally { wipe(bytes) }
}

export async function save(session, { now = Date.now(), device } = {}) {
    stamp(session, now, device)
    const next = { ...outerOf(session.file), rev: session.file.rev + 1, body: { iv: '', ct: '' } }
    session.file = await sealBody(next, session.body, session.dataKey)
    if (JSON.stringify(session.file).length > SOFT_LIMIT) session.big = true
    return session.file
}

export function put(session, kind, item, { now = Date.now(), device } = {}) {
    if (!device?.id) throw fault('device')
    const t = stamp(session, now, device), list = session.body.items[kind] ??= [], i = list.findIndex(x => x.id === item.id)
    const next = { ...item, id: item.id ?? uuid(), hlc: t, by: device.id }
    if (i >= 0) list[i] = next; else list.push(next)
    return next
}
export function remove(session, kind, id, { now = Date.now(), device } = {}) { return put(session, kind, { id, deleted: true }, { now, device }) }


export async function addWay(session, secret, spec, { now = Date.now(), device, iterations = ITERATIONS } = {}) {
    const file = session.file, way = findWay(file, secret); if (!way) throw fault('wrong-way')
    if (spec.kind === 'recovery' && file.ways.some(w => w.kind === 'recovery')) throw fault('ways', 'There is a recovery code already.')
    if (spec.kind === 'words' && file.ways.some(w => w.kind === 'words')) throw fault('ways', 'There are words already: one set of words for each keyring.')          // findWay tries the first of a kind (security round 125, info 1)
    const entry = wayEntry(spec, iterations)
    if (spec.kind === 'passkey' && (session.body.removedWays.includes(entry.id))) throw fault('removed', 'This passkey was removed. Make a new one.')
    if (file.ways.some(w => w.id === entry.id)) throw fault('ways', 'This way is there already.')
    const bytes = await unlockBytes(file, way, secret)
    try {
        session.file = { ...file, ways: [...file.ways, await lock(file, entry, spec, bytes)] }
        session.body.ways.push({ id: entry.id, kind: entry.kind, name: String(spec.name ?? ''), createdAt: new Date(now).toISOString(), by: device?.id ?? '' })
        session.body.toLockAgain = session.body.toLockAgain.filter(w => w.id !== entry.id)
    } finally { wipe(bytes) }
    return save(session, { now, device })
}

export async function removeWay(session, wayId, present = [], { now = Date.now(), device, newRecovery = null, dropDevice = null } = {}) {
    const file = session.file, gone = wayId === null ? null : file.ways.find(w => w.id === wayId)
    if (wayId !== null && !gone) throw fault('wrong-way')
    const kept = [], toLockAgain = [...session.body.toLockAgain]
    for (const way of file.ways) {
        if (way.id === wayId) continue
        const secret = way.kind === 'recovery' && newRecovery ? null : present.find(s => findWay({ ways: [way] }, s))
        if (way.kind === 'recovery' && !newRecovery && !secret) throw fault('needs-recovery', 'To remove a way, type your recovery code, or make a new one.')
        if (way.kind === 'words' && !secret) throw fault('needs-words', 'To remove a way, type your words again.')
        if (secret) kept.push({ way, secret })
        else if (way.kind === 'passkey') { const m = session.body.ways.find(x => x.id === way.id); toLockAgain.push({ id: way.id, credentialId: way.credentialId, name: m?.name ?? '' }) }
    }
    for (const { way, secret } of kept) await unlockBytes(file, way, secret).then(wipe)          // each secret given must really open its lock now
    const recoveryWay = newRecovery ? { kind: 'recovery', code: newRecovery } : null
    if (kept.length + (recoveryWay ? 1 : 0) < 2) throw fault('ways', 'A keyring keeps at least two ways in.')
    const dataKeyBytes = use.random(32)
    try {
        const next = { ...outerOf(file), gen: file.gen + 1, rev: file.rev + 1, ways: [], body: { iv: '', ct: '' } }
        for (const { way, secret } of kept) { const { iv, ct, ...entry } = way; next.ways.push(await lock(next, entry, secret, dataKeyBytes)) }
        if (recoveryWay) {
            const old = file.ways.find(w => w.kind === 'recovery'), entry = wayEntry(recoveryWay, 0); next.ways.push(await lock(next, entry, recoveryWay, dataKeyBytes))
            session.body.ways = session.body.ways.filter(w => w.id !== old?.id); session.body.ways.push({ id: entry.id, kind: 'recovery', name: '', createdAt: new Date(now).toISOString(), by: device?.id ?? '' })
            if (old && old.id !== wayId) session.body.removedWays.push(old.id)
        }
        if (wayId !== null) session.body.removedWays = [...new Set([...session.body.removedWays, wayId])]
        session.body.ways = session.body.ways.filter(w => w.id !== wayId && !toLockAgain.some(t => t.id === w.id))
        session.body.toLockAgain = toLockAgain.filter(t => !session.body.removedWays.includes(t.id))
        if (dropDevice) session.body.devices = session.body.devices.filter(d => d.id !== dropDevice)
        session.dataKey = await dataKeyOf(dataKeyBytes); session.file = next
        stamp(session, now, device)
        session.file = await sealBody(next, session.body, session.dataKey)
        return session.file
    } finally { wipe(dataKeyBytes) }
}

export const changeKey = (session, present, options) => removeWay(session, null, present, options)

export async function lockAgain(session, opener, passkey, { now = Date.now(), device } = {}) {
    const id = `pk-${passkey.credentialId}`
    if (session.body.removedWays.includes(id)) throw fault('removed', 'This passkey was removed. Make a new one.')
    const waiting = session.body.toLockAgain.find(w => w.id === id); if (!waiting) throw fault('not-waiting')
    return addWay(session, opener, { kind: 'passkey', credentialId: passkey.credentialId, prf: passkey.prf, name: waiting.name }, { now, device })
}


export function mergeBodies(a, b, { now = Date.now() } = {}) {
    const warnings = [], limitWarn = (now + DAY) * 1000, limitRefuse = (now + YEAR) * 1000
    const removedWays = [...new Set([...(a.removedWays ?? []), ...(b.removedWays ?? [])])].sort()
    const byId = (x, y, pick) => { const m = new Map(); for (const v of [...x, ...y]) { const was = m.get(v.id); m.set(v.id, was ? pick(was, v) : v) } return [...m.values()].sort((p, q) => p.id < q.id ? -1 : p.id > q.id ? 1 : 0) }
    const later = (p, q) => (q.hlc ?? 0) > (p.hlc ?? 0) || (q.hlc ?? 0) === (p.hlc ?? 0) && String(q.by ?? '') > String(p.by ?? '') ? q : p
    const sane = list => list.filter(i => { if ((i.hlc ?? 0) > limitRefuse) { warnings.push('refused'); return false } if ((i.hlc ?? 0) > limitWarn) warnings.push('clock'); return true })
    const saneDevices = list => list.map(d => { if ((d.lastSeen ?? 0) > limitRefuse) { warnings.push('refused'); return { ...d, lastSeen: 0 } } if ((d.lastSeen ?? 0) > limitWarn) warnings.push('clock'); return d })
    const first = (p, q) => canonical(p) >= canonical(q) ? p : q          // a choice that does not depend on which side came first
    const devices = byId(saneDevices(a.devices ?? []), saneDevices(b.devices ?? []), (p, q) => (p.lastSeen ?? 0) !== (q.lastSeen ?? 0) ? ((p.lastSeen ?? 0) > (q.lastSeen ?? 0) ? p : q) : first(p, q))
    const items = {}
    for (const kind of [...new Set([...Object.keys(a.items ?? {}), ...Object.keys(b.items ?? {})])].sort()) {
        const joined = byId(sane(a.items?.[kind] ?? []), sane(b.items?.[kind] ?? []), later)
        const oldestSeen = devices.length ? Math.min(...devices.map(d => d.lastSeen ?? 0)) : 0
        items[kind] = joined.filter(i => !(i.deleted && i.hlc <= oldestSeen && devices.length > 1))          // a tombstone goes once every device has been seen at or after it
    }
    const ways = byId(a.ways ?? [], b.ways ?? [], first).filter(w => !removedWays.includes(w.id))
    const toLockAgain = byId(a.toLockAgain ?? [], b.toLockAgain ?? [], first).filter(w => !removedWays.includes(w.id) && !ways.some(x => x.id === w.id))
    return { body: { ways, devices, removedWays, toLockAgain, items }, warnings: [...new Set(warnings)] }
}

export async function mergeFiles(session, remote, { now = Date.now(), device } = {}) {
    checkShape(remote)
    if (remote.id !== session.file.id) throw fault('other-file', 'This is another keyring.')
    if (remote.gen > session.file.gen) return { needsUnlock: true }
    if (remote.gen < session.file.gen) return { file: session.file, warnings: ['older'] }
    const theirs = await openBody(remote, session.dataKey), mine = new Set(session.file.ways.map(w => w.id))
    const { body, warnings } = mergeBodies(session.body, theirs, { now })
    const words = body.ways.filter(w => w.kind === 'words').sort((x, y) => String(x.createdAt).localeCompare(String(y.createdAt)) || String(x.id).localeCompare(String(y.id)))
    if (words.length > 1) {          // two devices each added words at the same gen: findWay tries only the first of a kind, so the later set stays (security round 126, info)
        const drop = words.slice(0, -1).map(w => w.id)
        body.removedWays = [...new Set([...body.removedWays, ...drop])]; body.ways = body.ways.filter(w => !drop.includes(w.id)); warnings.push('words-dropped')
    }
    const newWays = remote.ways.filter(w => !mine.has(w.id) && !body.removedWays.includes(w.id)).map(w => { const m = body.ways.find(x => x.id === w.id); return { id: w.id, kind: w.kind, name: m?.name ?? '', by: body.devices.find(d => d.id === m?.by)?.name ?? m?.by ?? '' } })          // for "A new way in was added"
    if (newWays.length) warnings.push('new-way')
    const away = body.devices.filter(d => d.id !== device?.id && d.lastSeen && d.lastSeen < (now - AWAY) * 1000 && !session.body.devices.some(x => x.id === d.id && x.lastSeen === d.lastSeen))
    if (away.length) warnings.push('away')
    const ways = [...session.file.ways]; for (const w of remote.ways) if (!ways.some(x => x.id === w.id) && !body.removedWays.includes(w.id)) ways.push(w)
    session.body = body
    session.file = { ...outerOf(session.file), rev: Math.max(session.file.rev, remote.rev), ways: ways.filter(w => !body.removedWays.includes(w.id)), body: { iv: '', ct: '' } }
    session.clock = Math.max(Math.min(session.clock ?? 0, capOf(now)), highest(body, now))
    const file = await save(session, { now, device })
    return { file, warnings, newWays }
}

export const memoryOf = file => ({ id: file.id, gen: file.gen, rev: file.rev })
export const waysOf = session => session.file.ways.map(w => ({ id: w.id, kind: w.kind, name: session.body.ways.find(m => m.id === w.id)?.name ?? '' }))
export function lockSession(session) { if (session) { session.dataKey = null; session.body = null; session.file = null } }
