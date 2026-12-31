// #1046. Run with node --test tests/test_vault_list.mjs. Only display metadata.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { vaultRows } from '../website/assets/app/vault-list.mjs'

const kinds = { VAULT_KEY: 'edit', READ_KEY: 'view' }
const owner = Object.freeze({ label: 'Drawings', kind: 'edit', endpoint: 'one', vaultId: 'a' })
const reader = Object.freeze({ ...owner, label: 'Drawings (read)', kind: 'view' })
const other = Object.freeze({ ...owner, vaultId: 'b' })
test('one row where the pair began, with the original two choices in the same order either way', () => {
    for (const list of [[owner, other, reader], [reader, other, owner]]) {
        const rows = vaultRows(Object.freeze(list), kinds)
        assert.deepEqual(rows, [[owner, reader], [other]])
        assert.equal(rows[0][0], owner)
        assert.equal(rows[0][1], reader)
    }
})
test('no guess from a shared name or an incomplete or ambiguous pair', () => {
    for (const list of [[], [reader], [owner], [other, reader], [owner, { ...reader, endpoint: 'two' }],
        [owner, { ...reader, label: 'My copy' }], [owner, { ...owner }], [reader, owner, { ...reader }],
        [owner, reader].map(e => ({ ...e, endpoint: '' })), [owner, reader].map(e => ({ ...e, vaultId: '' }))]) {
        assert.deepEqual(vaultRows(list, kinds), list.map(e => [e]))
    }
})
