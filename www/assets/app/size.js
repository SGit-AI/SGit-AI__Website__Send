/* size.js: how much the Send server takes at once, and how several files go into a vault within that.

Tried on the real server on 23 December 2026 (Issues__Send 277): a file of 4.3 MB went into a vault, and one of 4.6 MB did
not. The library puts every file it is given into one request, so three files that are small enough each did not go in
together either. Here they go in groups, and the vault is published once, by the caller, after the last one. */

/** The most bytes of one file, for a link and for a vault. The name and the lock go with it. */
export const most = send => send.DIRECT_UPLOAD_LIMIT - 4096

/** The first file that is too large, or undefined. limit: when it is lower than that, for a free file. */
export const tooLarge = (send, files, limit = Infinity) => files.find(f => f.size > Math.min(limit, most(send)))

/** files: [{ path, file }], path with its folders. In groups that each fit into one request, in the order they were chosen. */
export function groups(files, limit) {
    const out = []
    let size = 0
    for (const f of files) {
        if (!out.length || size + f.file.size > limit) { out.push([]); size = 0 }
        out.at(-1).push(f); size += f.file.size
    }
    return out
}

/** files: such pairs, or only files. */
export async function writeAll(send, vault, files) {
    const done = { added: 0, updated: 0 }
    for (const group of groups(files.map(f => f.file ? f : { path: f.name, file: f }), most(send))) {
        const w = await send.vault.writeFiles(vault, await Promise.all(group.map(async ({ path, file }) => ({ folder: '/' + path.split('/').slice(0, -1).join('/'), name: path.split('/').at(-1), data: new Uint8Array(await file.arrayBuffer()) }))))
        done.added += w.added; done.updated += w.updated
    }
    return done
}
