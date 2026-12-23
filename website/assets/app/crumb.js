/* crumb.js: the live try on /use-cases/between-agents/. It plays Crumb, a test agent, and opens the link that the form above it
 * made. The private key of Crumb is published on purpose, and stands in the page (data-key). It talks to no server. */
import { loadApi } from './api.js'
import { $, status, errorText } from './ui.js'

const send = await loadApi(), box = $('#crumb'), go = $('#crumb-open'), out = $('#crumb-text'), says = $('#crumb-says')
const link = () => $('#result:not(.hidden) .link a')?.href
/** The button waits for a link, and a new link takes the old answer away. */
function draw() { go.disabled = !link(); out.textContent = ''; out.hidden = true; status(says, link() ? 'Crumb has the link.' : 'First lock something for Crumb, above.') }
new MutationObserver(draw).observe($('#result'), { childList: true, attributes: true, attributeFilter: ['class'] })
go.addEventListener('click', async () => {
    try {
        const { privateKey } = await send.keys.importPrivateKey(box.dataset.key)
        const { text } = await send.secret.open(send.secret.fromText(send.link.findSecret(link())), { privateKey })
        out.hidden = false; out.textContent = text; status(says, 'Opened, with the key of Crumb. This is what the agent reads.', 'ok')
    } catch (e) { status(says, errorText(e), 'error') }
})
draw()
