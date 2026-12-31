/* app/google-identity.mjs, with its comments: website/assets/app/google-identity.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { GOOGLE } from './google-config.js'
import { call, asJson, file, fail, isFileId } from './google.js'


const IDENTITY = 'send-identity'
export async function identityFiles() {
    const r = await call(`${GOOGLE.drive}/files?` + new URLSearchParams({ q: `appProperties has { key='kind' and value='${IDENTITY}' } and trashed = false`, fields: 'files(id,name,createdTime)', pageSize: '100' }))
    return ((await r.json()).files ?? []).filter(f => isFileId(f.id))
}
export async function readIdentity(fileId) {
    const meta = await (await call(file(fileId) + '?fields=headRevisionId,appProperties')).json()
    if (meta.appProperties?.kind !== IDENTITY) fail('kind', 'This file in your Drive is not a persona of Send.')
    return { text: await (await call(file(fileId) + '?alt=media')).text(), revision: meta.headRevisionId }
}
const content = async (fileId, text) => (await (await call(`${GOOGLE.upload}/files/${file(fileId).split('/files/')[1]}?uploadType=media&fields=headRevisionId`, { method: 'PATCH', headers: { 'Content-Type': 'text/plain; charset=utf-8' }, body: text })).json()).headRevisionId
export async function createIdentity(text, { name }) {
    const id = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('')
    const made = await (await call(`${GOOGLE.drive}/files?fields=id`, asJson('POST', { name, mimeType: 'text/plain', appProperties: { kind: IDENTITY, v: '1', id } }))).json()
    if (!isFileId(made.id)) fail('id', 'Google did not give the file an id.')
    try { return { fileId: made.id, revision: await content(made.id, text) } }
    catch (e) { await call(file(made.id), { method: 'DELETE' }).catch(() => {}); throw e }
}
export async function deleteIdentity(fileId) { try { await call(file(fileId), { method: 'DELETE' }) } catch (e) { if (e.why !== 'gone') throw e } }
export async function writeIdentity(fileId, text, revision) {
    const now = (await (await call(file(fileId) + '?fields=headRevisionId')).json()).headRevisionId
    if (now !== revision) fail('changed', 'Your persona in Google Drive was changed on another device in the meantime.')
    return content(fileId, text)
}


export async function listMine() {
    const all = []; let page = ''
    do {
        const r = await (await call(`${GOOGLE.drive}/files?` + new URLSearchParams({ q: 'trashed = false', fields: 'nextPageToken,files(id,name,size,createdTime,shared,appProperties)', orderBy: 'createdTime desc', pageSize: '1000', ...page && { pageToken: page } }))).json()
        all.push(...r.files ?? []); page = r.nextPageToken ?? ''
    } while (page)
    return all.filter(f => isFileId(f.id))
}
export async function listAll() {
    const all = []; let page = ''
    do {
        const r = await (await call(`${GOOGLE.drive}/files?` + new URLSearchParams({ fields: 'nextPageToken,files(id,name,size,createdTime,modifiedTime,mimeType,shared,trashed,appProperties,properties)', orderBy: 'createdTime desc', pageSize: '1000', ...page && { pageToken: page } }))).json()
        all.push(...r.files ?? []); page = r.nextPageToken ?? ''
    } while (page)
    return all.filter(f => isFileId(f.id))
}
export async function peek(fileId, most, ask = call) {
    const r = await ask(file(fileId) + '?alt=media', { headers: { Range: `bytes=0-${most - 1}` } }), reader = r.body.getReader(), parts = []; let got = 0, over = false
    while (got <= most) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; if (got > most) { over = true; reader.cancel().catch(() => {}); break } }
    const bytes = new Uint8Array(await new Blob(parts).arrayBuffer()).slice(0, most), all = /\/(\d+)$/.exec(r.headers.get('Content-Range') ?? '')?.[1]
    return { bytes, whole: !over && (all ? Number(all) === bytes.length : r.status !== 206 || bytes.length < most) }
}
export const fetchAll = async (fileId, ask = call) => (await ask(file(fileId) + '?alt=media')).blob()
export const bin = (fileId, trashed) => call(`${file(fileId)}?fields=id`, asJson('PATCH', { trashed }))

export const roomLeft = async () => (await (await call(`${GOOGLE.drive}/about?` + new URLSearchParams({ fields: 'storageQuota(limit,usage,usageInDriveTrash)' }))).json()).storageQuota ?? null
