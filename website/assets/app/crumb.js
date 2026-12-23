/* crumb.js: the live try on /use-cases/between-agents/. It plays Crumb, a test agent, and opens the picture that the form
 * above it made: it reads the picture, as Crumb would. The private key of Crumb is published on purpose, and stands in the page (data-key). It talks to no server. */
import { loadApi } from './api.js'
import { $, status, errorText } from './ui.js'
import { inPicture } from './picture.js'

const send = await loadApi(), box = $('#crumb'), go = $('#crumb-open'), out = $('#crumb-text'), says = $('#crumb-says')
const picture = () => $('#result:not(.hidden) #secret-picture'), text = () => $('#result:not(.hidden) #locked-text')?.value
/** The button waits for a picture, and a new one takes the old answer away. A browser that makes no picture gives the locked text. */
function draw() { go.disabled = !text(); out.textContent = ''; out.hidden = true; status(says, picture() ? 'Crumb has the picture.' : text() ? 'Crumb has the locked text.' : 'First lock something for Crumb, above.') }
new MutationObserver(draw).observe($('#result'), { childList: true, attributes: true, attributeFilter: ['class'] })
go.addEventListener('click', async () => {
    try {
        const { privateKey } = await send.keys.importPrivateKey(box.dataset.key)
        const bytes = picture() ? (await inPicture(new File([await new Promise(ok => picture().toBlob(ok, 'image/png'))], 'x.png', { type: 'image/png' }))).bytes : send.secret.fromText(text())
        const got = await send.secret.open(bytes, { privateKey })
        out.hidden = false; out.textContent = got.text; status(says, 'Opened, with the key of Crumb. This is what the agent reads.', 'ok')
    } catch (e) { status(says, errorText(e), 'error') }
})
draw()
