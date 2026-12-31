// #1046. A newly made vault has two entries. Show the pair where the first one was,
// keeping both choices. Leave renamed, incomplete or ambiguous entries as they are.
export function vaultRows(entries, kinds) {
    const groups = new Map(), rows = entries.map(e => [e])
    for (const [index, e] of entries.entries()) {
        if (!e.endpoint || !e.vaultId) continue
        const id = JSON.stringify([e.endpoint, e.vaultId])
        if (!groups.has(id)) groups.set(id, [])
        groups.get(id).push(index)
    }
    for (const indices of groups.values()) {
        if (indices.length !== 2) continue
        const group = indices.map(i => entries[i])
        const owner = group.find(e => e.kind === kinds.VAULT_KEY), reader = group.find(e => e.kind === kinds.READ_KEY)
        if (!owner?.label || reader?.label !== `${owner.label} (read)`) continue
        rows[indices[0]] = [owner, reader]
        rows[indices[1]] = null
    }
    return rows.filter(Boolean)
}
