/* google-identity.mjs: a persona kept in the person's own Google Drive, the part that talks to Google (Issues__Send #605 piece E). Apart from google.js, so that a page that only sends or opens a file does not carry it.
 * login-drive.js puts both together. */
import { GOOGLE } from './google-config.js'
import { call, asJson, file, fail, isFileId } from './google.js'

// --- an identity kept in Drive (#605 piece E): one text file, piece F's, with appProperties { kind, v, id } and nothing else in them (security) ----

const IDENTITY = 'send-identity'
/** The identity files of Send in this Drive: { id, name, createdTime }. */
export async function identityFiles() {
    const r = await call(`${GOOGLE.drive}/files?` + new URLSearchParams({ q: `appProperties has { key='kind' and value='${IDENTITY}' } and trashed = false`, fields: 'files(id,name,createdTime)', pageSize: '100' }))
    return ((await r.json()).files ?? []).filter(f => isFileId(f.id))
}
/** Its text and the revision that was read. A file that is not an identity of Send is refused before its bytes are fetched. */
export async function readIdentity(fileId) {
    const meta = await (await call(file(fileId) + '?fields=headRevisionId,appProperties')).json()
    if (meta.appProperties?.kind !== IDENTITY) fail('kind', 'This file in your Drive is not a persona of Send.')
    return { text: await (await call(file(fileId) + '?alt=media')).text(), revision: meta.headRevisionId }
}
const content = async (fileId, text) => (await (await call(`${GOOGLE.upload}/files/${file(fileId).split('/files/')[1]}?uploadType=media&fields=headRevisionId`, { method: 'PATCH', headers: { 'Content-Type': 'text/plain; charset=utf-8' }, body: text })).json()).headRevisionId
/** A new identity file: its name holds no secret and no fingerprint (piece F's rule). Gives { fileId, revision }. */
export async function createIdentity(text, { name }) {
    const id = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('')
    const made = await (await call(`${GOOGLE.drive}/files?fields=id`, asJson('POST', { name, mimeType: 'text/plain', appProperties: { kind: IDENTITY, v: '1', id } }))).json()
    if (!isFileId(made.id)) fail('id', 'Google did not give the file an id.')
    try { return { fileId: made.id, revision: await content(made.id, text) } }
    catch (e) { await call(file(made.id), { method: 'DELETE' }).catch(() => {}); throw e }          // no empty identity file stays behind, which no sync could ever write over (security round 250)
}
/** Deletes an identity file for good, not into the bin: what is in the bin can still be read (#605 piece E). Gone already is fine. */
export async function deleteIdentity(fileId) { try { await call(file(fileId), { method: 'DELETE' }) } catch (e) { if (e.why !== 'gone') throw e } }
/** Writes only if the file is still at the revision that was read: else GoogleError 'changed', and the caller reads and merges again. Gives the new revision. */
export async function writeIdentity(fileId, text, revision) {
    const now = (await (await call(file(fileId) + '?fields=headRevisionId')).json()).headRevisionId
    if (now !== revision) fail('changed', 'Your persona in Google Drive was changed on another device in the meantime.')
    return content(fileId, text)
}

// --- the files, for a page that lists them (#657): here too, so that a page that sends does not carry it ----

/** Every file in this Drive that was made with this sign-in, the newest first, all pages of it: { id, name, size, createdTime, shared, appProperties }. drive.file shows only those, and also those of
 *  other sites of ours that share the sign-in: which are of Send is for drive-list.mjs to say (#657). */
export async function listMine() {
    const all = []; let page = ''
    do {
        const r = await (await call(`${GOOGLE.drive}/files?` + new URLSearchParams({ q: 'trashed = false', fields: 'nextPageToken,files(id,name,size,createdTime,shared,appProperties)', orderBy: 'createdTime desc', pageSize: '1000', ...page && { pageToken: page } }))).json()
        all.push(...r.files ?? []); page = r.nextPageToken ?? ''
    } while (page)
    return all.filter(f => isFileId(f.id))
}
/** The same with what is in the bin, and more of each file, for /drive/ (#509): modifiedTime, mimeType, trashed, and properties, where a large file names its preview. */
export async function listAll() {
    const all = []; let page = ''
    do {
        const r = await (await call(`${GOOGLE.drive}/files?` + new URLSearchParams({ fields: 'nextPageToken,files(id,name,size,createdTime,modifiedTime,mimeType,shared,trashed,appProperties,properties)', orderBy: 'createdTime desc', pageSize: '1000', ...page && { pageToken: page } }))).json()
        all.push(...r.files ?? []); page = r.nextPageToken ?? ''
    } while (page)
    return all.filter(f => isFileId(f.id))
}
/** The first bytes of a file, at most `most`: { bytes, whole }. Google is asked for no more than that; should it send all the same, the rest is not taken. */
export async function peek(fileId, most, ask = call) {          // ask: that of google-hidden.mjs, for a file in the hidden folder
    const r = await ask(file(fileId) + '?alt=media', { headers: { Range: `bytes=0-${most - 1}` } }), reader = r.body.getReader(), parts = []; let got = 0, over = false
    while (got <= most) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; if (got > most) { over = true; reader.cancel().catch(() => {}); break } }
    const bytes = new Uint8Array(await new Blob(parts).arrayBuffer()).slice(0, most), all = /\/(\d+)$/.exec(r.headers.get('Content-Range') ?? '')?.[1]
    return { bytes, whole: !over && (all ? Number(all) === bytes.length : r.status !== 206 || bytes.length < most) }
}
/** A whole file, as Google has it. */
export const fetchAll = async (fileId, ask = call) => (await ask(file(fileId) + '?alt=media')).blob()
/** Into the bin of the Drive, and out of it (#509). What is shared stays shared: a file of Send goes through remove() of google.js, which ends that first. */
export const bin = (fileId, trashed) => call(`${file(fileId)}?fields=id`, asJson('PATCH', { trashed }))

/** How much room the whole Google account has, as Google says it: { limit, usage, usageInDriveTrash }, numbers as text; no limit when there is none (#490). It is asked for by /sent/used/ only. */
export const roomLeft = async () => (await (await call(`${GOOGLE.drive}/about?` + new URLSearchParams({ fields: 'storageQuota(limit,usage,usageInDriveTrash)' }))).json()).storageQuota ?? null
