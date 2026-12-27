/* app/size.js, with its comments: website/assets/app/size.js of github.com/SGit-AI/SGit-AI__Website__Send */

export const most = send => send.DIRECT_UPLOAD_LIMIT - 4096

export const tooLarge = (send, files, limit = Infinity) => files.find(f => f.size > Math.min(limit, most(send)))

export function groups(files, limit) {
    const out = []
    let size = 0
    for (const f of files) {
        if (!out.length || size + f.file.size > limit) { out.push([]); size = 0 }
        out.at(-1).push(f); size += f.file.size
    }
    return out
}

export async function writeAll(send, vault, files, { signal, done: tell = () => {} } = {}) {
    let n = 0; const all = files.reduce((n, f) => n + (f.file ?? f).size, 0)
    const done = { added: 0, updated: 0 }
    for (const group of groups(files.map(f => f.file ? f : { path: f.name, file: f }), most(send))) {
        if (signal?.aborted) break
        const w = await send.vault.writeFiles(vault, await Promise.all(group.map(async ({ path, file }) => ({ folder: '/' + path.split('/').slice(0, -1).join('/'), name: path.split('/').at(-1), data: new Uint8Array(await file.arrayBuffer()) }))))
        done.added += w.added; done.updated += w.updated
        tell(n += group.reduce((n, { file }) => n + file.size, 0), all)
    }
    return done
}
