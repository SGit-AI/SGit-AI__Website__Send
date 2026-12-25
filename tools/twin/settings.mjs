/* settings.mjs: /twin/, what goes wrong in the trial copy when somebody wants to see it. */
import { SETTINGS, chosen } from './door.mjs'
const form = document.getElementById('twin-set'), says = document.getElementById('twin-says'), now = chosen()
for (const x of form.elements) if (x.type === 'checkbox') x.checked = !!now[x.name]; else if (x.name) x.value = now[x.name] ?? '0'
form.addEventListener('change', () => {
    if (window.SEND_TRIAL !== true) return
    const next = {}; for (const x of form.elements) if (x.name && (x.type === 'checkbox' ? x.checked : x.value !== '0')) next[x.name] = x.type === 'checkbox' || x.value
    localStorage.setItem(SETTINGS, JSON.stringify(next)); says.textContent = Object.keys(next).length ? 'Chosen. It counts on the next page that you open.' : 'All as usual again, from the next page on.'
})
