/* access-box.js: "I have an access key" on /send/ and on the home page (Issues__Send #838). The key is given where it is needed, typed, pasted or as its picture, and the file that was chosen stays.
 * It loads only at that press. Nothing is kept before the server said that the key works; then it is kept as Settings keeps it (setToken), and goes to its own server only. It is never shown again, only its last letters. */
import { settings, setToken, canBeKey, keyWorks } from './api.js'
import { h, button, row, status, failed } from './ui.js'

/** place: an empty box for all of it. kept(): the key is in this browser now. */
export function accessBox({ send, place, kept = () => {} }) {
    const { endpoint } = settings(send), host = new URL(endpoint).host, says = h('p', { class: 'progress', role: 'status', id: 'key-says' })
    const field = h('input', { id: 'key-here-field', type: 'password', autocomplete: 'off', spellcheck: 'false', 'aria-describedby': 'key-here-note key-says' })
    const file = h('input', { type: 'file', id: 'key-here-file', accept: 'image/png,image/jpeg,image/webp,image/gif', 'aria-label': 'The picture with your access key', tabindex: '-1', hidden: '' }), picture = h('div', { id: 'key-here-picture', class: 'hidden' })
    let round = 0
    const done = () => { const { token } = settings(send); field.value = ''; place.replaceChildren(h('p', { class: 'key-works', role: 'status', id: 'key-works' }, h('strong', {}, 'Your access key works.'), ` It is kept in this browser, and goes only to ${host}.`)); if (token) kept() }
    const go = button('Use this key', async () => {
        const mine = ++round, key = field.value.trim(), wrong = !key ? 'Paste your access key first.' : canBeKey(key) ? '' : 'Your access key has a letter or a sign that cannot be right. Paste the whole key again.'
        field.toggleAttribute('aria-invalid', !!wrong); if (wrong) { status(says, wrong, 'error'); return field.focus() }
        go.disabled = true; status(says, 'Asking the server if this key works…')
        try {
            const works = await keyWorks(new send.SendTransfers({ endpoint, accessToken: key })); if (mine !== round) return
            if (!works) { status(says, `${host} does not know this key. Copy the whole key again. Nothing was kept.`, 'error'); return field.focus() }
            if (settings(send).endpoint !== endpoint) return status(says, 'The server was changed in Settings. Nothing was kept.', 'error')
            setToken(send, endpoint, key); done()
        } catch (e) { if (mine === round) failed(says, e, 'We could not ask the server if this key works, so we did not keep it yet.') } finally { go.disabled = false }
    }, '', { id: 'key-here-go' })
    field.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go.click() } })          // the box stands in the form that sends
    file.addEventListener('change', async () => {
        const mine = ++round, [one] = file.files; file.value = ''; if (!one) return
        status(says, 'Reading the picture, in this browser…'); const { look, isPicture } = await import('./picture.js'), found = isPicture(one) ? await look(one) : null; if (mine !== round) return
        if (found?.kind !== 'access-key') return status(says, 'There is no access key in this picture. Nothing was kept.', 'error')
        status(says, ''); (await import('./access-take.js')).takeAccess({ send, box: picture, sealed: found.sealed, current: () => mine === round, kept: done, ways: () => '' }).catch(e => failed(says, e))
    })
    place.replaceChildren(h('label', { for: field.id }, 'Your access key'), field, row(go, button('Choose its picture', () => file.click(), 'secondary', { id: 'key-here-choose' })), file, says, picture,
        h('p', { class: 'muted', id: 'key-here-note' }, `It goes only to ${host}, when you send. `, document.querySelector('#token-notice a[href*="get-a-key"]')?.cloneNode(true) ?? ''))
    place.classList.remove('hidden'); field.focus()
}
