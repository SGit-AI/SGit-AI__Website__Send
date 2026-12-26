/* sg-component.js: ours, in place of components/base/v1/v1.0/v1.0.0/sg-component.js (Issues__Send #416, security round 118). The same class for the
 * three components of the copy, with one difference: the template and the styles of a component come from known.js and are never fetched. The
 * styles become a constructed sheet of the shadow root, and the template comes through the policy 'recorder'. An error is written with textContent. */
import { fragment } from 'recorder/markup.js'
import { TEMPLATES } from 'recorder/known.js'

const sheets = new Map()
const sheetOf = name => { if (!sheets.has(name)) { const s = new CSSStyleSheet(); s.replaceSync(TEMPLATES[name].css); sheets.set(name, s) } return sheets.get(name) }

class SgComponentPaths {
    static resolve(jsUrl, componentName) { const base = jsUrl.substring(0, jsUrl.lastIndexOf('/') + 1); return { html: base + componentName + '.html', css: base + componentName + '.css' } }
    static resolveShared(jsUrl, relativePath) { return new URL(relativePath, jsUrl.substring(0, jsUrl.lastIndexOf('/') + 1)).href }
}

class SgComponent extends HTMLElement {
    constructor() { super(); this.attachShadow({ mode: 'open' }); this._eventListeners = []; this._isReady = false; this._resourcesLoaded = false }
    async connectedCallback() {
        try {
            await this.loadResources(); this.bindElements(); this.setupEventListeners(); this._isReady = true; this.onReady()
            this.emit('component-ready', { component: this.tagName.toLowerCase() })
        } catch (error) { this.showError(`Failed to load component: ${error.message}`) }
    }
    disconnectedCallback() { this.cleanup() }
    onReady() {}
    bindElements() {}
    setupEventListeners() {}
    get resourceName() { return this.tagName.toLowerCase() }
    get sharedCssPaths() { return [] }
    async loadResources() {
        if (this._resourcesLoaded) return
        const name = this.resourceName; if (!Object.hasOwn(TEMPLATES, name)) throw new Error(`no template for ${name}`)
        this.shadowRoot.adoptedStyleSheets = [sheetOf(name)]; this.shadowRoot.replaceChildren(fragment(TEMPLATES[name].html))          // the template as it is in the copy: the policy gives out its version without inline styles; this._resourcesLoaded = true
    }
    _resolveJsUrl() { return this.constructor.jsUrl || import.meta.url }
    emit(eventName, detail = {}) { this.dispatchEvent(new CustomEvent(eventName, { detail, bubbles: true, composed: true })) }
    addTrackedListener(target, eventType, handler, options = {}) { const bound = handler.bind(this); target.addEventListener(eventType, bound, options); this._eventListeners.push({ target, eventType, handler: bound, options }) }
    $(selector) { return this.shadowRoot.querySelector(selector) }
    $$(selector) { return this.shadowRoot.querySelectorAll(selector) }
    showError(message) {
        const box = document.createElement('div'), title = document.createElement('div'), words = document.createElement('div')
        box.className = 'sg-component-error'; title.className = 'sg-component-error__title'; title.textContent = 'Component Error'; words.textContent = message
        box.style.cssText = 'padding:20px;border:1px solid rgba(233,69,96,0.2);border-radius:8px;color:#E94560;font-family:system-ui,sans-serif'; box.append(title, words)
        this.shadowRoot.replaceChildren(box)
    }
    cleanup() { for (const { target, eventType, handler, options } of this._eventListeners) target.removeEventListener(eventType, handler, options); this._eventListeners = []; this._isReady = false }
    get isReady() { return this._isReady }
    whenReady(timeout = 5000) {
        if (this._isReady) return Promise.resolve()
        return new Promise((resolve, reject) => { const timer = setTimeout(() => reject(new Error(`Component ${this.tagName} ready timeout`)), timeout); this.addEventListener('component-ready', () => { clearTimeout(timer); resolve() }, { once: true }) })
    }
}

export { SgComponent, SgComponentPaths }
