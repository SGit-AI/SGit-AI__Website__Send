/* app/place-drive.mjs, with its comments: website/assets/app/place-drive.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
const KEPT = 'send-kept', FIELDS = 'id,size,createdTime,modifiedTime,headRevisionId,sha256Checksum,trashed,appProperties', MB = 1024 * 1024
export const LIMITS = Object.freeze({ largest: 100 * MB, list: 5 * MB, page: 500, ids: 20 })
export class PlaceFault extends Error { constructor(code, words = '') { super(`drive: ${code}`); this.name = 'PlaceFault'; this.code = code; this.words = words } }
const CODES = { 'signed-out': 'ESIGNEDOUT', offline: 'EOFFLINE', later: 'EBUSY', busy: 'EBUSY', full: 'EROOM', large: 'ETOOLARGE', gone: 'ENOTFOUND', id: 'ENOTFOUND', stopped: 'EABORT', damaged: 'EDAMAGED', changed: 'ECHANGED' }
const faultOf = e => e instanceof PlaceFault ? e : new PlaceFault(e?.name === 'AbortError' ? 'EABORT' : CODES[e?.why] ?? 'ECANNOT', e?.why ? e.message : '')
const no = (code, words) => { throw new PlaceFault(code, words) }
const hashOf = async bytes => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join('')
const bytesOf = async blob => new Uint8Array(await blob.arrayBuffer())

export function drivePlace({ google, own, at, sealed = () => false }) {
    const { call, file, asJson, isFileId, isSignedIn } = google, ids = []
    const guarded = f => async (...a) => { try { return await f(...a) } catch (e) { throw faultOf(e) } }
    const entryOf = f => ({ id: f.id, place: 'drive', size: Number(f.size ?? 0), made: f.createdTime, changed: f.modifiedTime, version: f.headRevisionId, ...isFileId(f.appProperties?.from) && { from: f.appProperties.from } })
    const json = async (url, init) => (await call(url, init)).json()
    async function about(id, { signal, binned = false } = {}) { const f = await json(`${file(id)}?fields=${FIELDS}`, { signal }); if (f.appProperties?.kind !== KEPT || !!f.trashed !== binned) no('ENOTFOUND'); return f }
    const encrypted = async blob => { const bytes = await bytesOf(blob); if (!await sealed(bytes)) no('ECANNOT', 'Only what is encrypted goes to Google Drive.'); return bytes }

    const place = {
        id: 'drive',
        can: () => ({ write: isSignedIn(), rename: false, move: false, folders: null, bin: true, versions: false, notices: 'looks-first', readers: 'you and Google', key: 'persona', room: null, largest: LIMITS.largest,
            stays: { bin: { where: 'the bin of Google Drive', days: 30 }, remove: { where: 'older versions at Google', days: null } } }),
        room: guarded(async () => { const q = await own.roomLeft(); return q ? { used: Number(q.usage ?? 0), free: q.limit ? Math.max(0, Number(q.limit) - Number(q.usage ?? 0)) : null } : null }),

        async * list({ signal } = {}) {
            for (let page = ''; ;) {
                let r; try { r = await json(`${at.drive}/files?` + new URLSearchParams({ q: `appProperties has { key='kind' and value='${KEPT}' } and trashed = false`, fields: `nextPageToken,files(${FIELDS})`, orderBy: 'createdTime desc', pageSize: String(LIMITS.page), ...page && { pageToken: page } }), { signal }) } catch (e) { throw faultOf(e) }
                const files = (r.files ?? []).filter(f => isFileId(f.id) && f.appProperties?.kind === KEPT).map(entryOf); if (files.length) yield files
                if (!(page = r.nextPageToken)) return
            }
        },
        newId: guarded(async () => { if (!ids.length) ids.push(...((await json(`${at.drive}/files/generateIds?` + new URLSearchParams({ count: String(LIMITS.ids), space: 'drive', type: 'files' }))).ids ?? []).filter(isFileId)); return ids.pop() ?? no('EBUSY') }),

        write: guarded(async (blob, { id, from, signal, progress } = {}) => {
            if (blob.size > LIMITS.largest) no('ETOOLARGE'); if (from !== undefined && !isFileId(from) || id !== undefined && !isFileId(id)) no('ECANNOT')
            const bytes = await encrypted(blob); id ??= await place.newId()
            try { await google.put(bytes, { signal, onProgress: (n, all) => progress?.(n, all), as: { id, mark: { kind: KEPT, v: '1', ...from && { from } } } }) }
            catch (e) {
                if (['stopped', 'damaged', 'signed-out', 'full', 'large'].includes(e.why)) throw e
                const there = await about(id).catch(() => null); if (!there) throw e
                if (there.sha256Checksum !== await hashOf(bytes)) no('ECHANGED'); return entryOf(there)
            }
            return entryOf(await about(id))
        }),

        read: guarded(async (id, { signal, progress } = {}) => {
            const f = await about(id, { signal }), all = Number(f.size ?? 0); if (all > LIMITS.largest + MB) no('ETOOLARGE')
            const r = await call(`${file(id)}?alt=media`, { signal }), parts = []; let have = 0
            try { for (const reader = r.body.getReader(); ;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); have += value.length; if (have > all) { reader.cancel().catch(() => {}); no('EDAMAGED') } progress?.(have, all) } }
            catch (e) { if (e instanceof PlaceFault) throw e; no(signal?.aborted ? 'EABORT' : 'EOFFLINE') }
            const blob = new Blob(parts, { type: 'application/octet-stream' }); if (!f.sha256Checksum || await hashOf(await bytesOf(blob)) !== f.sha256Checksum) no('EDAMAGED')
            return blob
        }),

        replace: guarded(async (id, blob, { if: version, signal } = {}) => {
            if (typeof version !== 'string' || !version) no('ECANNOT'); if (blob.size > LIMITS.list) no('ETOOLARGE')
            const bytes = await encrypted(blob); if ((await about(id, { signal })).headRevisionId !== version) no('ECHANGED')
            const f = await json(`${at.upload}/files/${id}?uploadType=media&fields=${FIELDS}`, { method: 'PATCH', headers: { 'Content-Type': 'application/octet-stream' }, body: bytes, signal })
            if (f.sha256Checksum !== await hashOf(bytes)) no('EDAMAGED'); return entryOf(f)
        }),

        bin: guarded(async id => { await about(id); await own.bin(id, true); return { undo: guarded(async () => { await about(id, { binned: true }); await own.bin(id, false); return entryOf(await about(id)) }) } }),
        remove: guarded(async id => { await about(id).catch(e => about(id, { binned: true }).catch(() => { throw e })); await call(file(id), { method: 'DELETE' }); return {} })
    }
    return Object.freeze(place)
}
