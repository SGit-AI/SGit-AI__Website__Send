// persona-paint.js: the colour of the persona of this tab, and light or dark, before the first paint (Issues__Send #665). It runs after theme.js, on
// every page, the closed ones too. It reads only the keys in READS, through getItem, and nothing else of a persona: no name, no list, no key.
// What it reads is not trusted (security, plan of #665): the colour must be one of COLOURS by name, the mode day or night, the language (#74) one of LANGS, the letters one or two
// letters, put in with textContent. Anything else: the page stays as it is, with the look of the browser. The id is not a credential.
(function () {
    'use strict'
    var READS = { tab: 'send.sgit.ai.acct.tab', chosen: 'send.sgit.ai.acct.chosen', out: 'send.sgit.ai.acct.out', here: 'send.sgit.ai.acct.here', look: 'send.sgit.ai.acct.{id}/look' }
    var COLOURS = ['teal', 'amber', 'violet', 'blue', 'rose', 'green', 'slate'], MODES = ['day', 'night'], LANGS = ['en', 'pt']
    function get(store, key) { try { var v = store.getItem(key); return typeof v === 'string' ? v : null } catch (e) { return null } }
    function json(text) { try { return JSON.parse(text) } catch (e) { return null } }
    function fine(id) { return typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id) ? id : null }
    function short(text) { if (typeof text !== 'string' || text.length > 16) return ''; var all = Array.from(text); return all.length >= 1 && all.length <= 2 && all.every(function (c) { return /^\p{L}$|^\p{N}$/u.test(c) }) ? text : '' }
    /** Which persona this tab is, as accounts.mjs current() decides it, and where its look is kept. */
    function which() {
        var session = window.sessionStorage, local = window.localStorage, tab = json(get(session, READS.tab))
        if (tab && fine(tab.id)) return { id: tab.id, store: session }
        var id = fine(get(session, READS.chosen)) || (get(session, READS.out) ? null : fine(get(local, READS.here)))
        return id ? { id: id, store: local } : null
    }
    function look() {
        var who; try { who = which() } catch (e) { return null }
        var l = who && json(get(who.store, READS.look.replace('{id}', who.id)))
        if (!l || typeof l !== 'object' || COLOURS.indexOf(l.colour) < 0) return null
        return { colour: l.colour, mode: MODES.indexOf(l.mode) >= 0 ? l.mode : '', lang: LANGS.indexOf(l.lang) >= 0 ? l.lang : '', letters: short(l.letters) }
    }
    var root = document.documentElement, now = null, mine = false          // mine: the mode on the page is the persona's, not the browser's
    /** The look of the browser again, as theme.js has it, when the persona of this tab is gone or has no mode. */
    function back() { mine = false; var t = window.SGTheme && window.SGTheme.browser(); if (MODES.indexOf(t) >= 0) root.setAttribute('data-theme', t) }
    function wear() {
        now = look()
        // the language: lang-first.js, lang.js and secret/start.mjs take it from here
        if (now && now.lang) root.setAttribute('data-persona-lang', now.lang); else root.removeAttribute('data-persona-lang')
        if (!now) { root.removeAttribute('data-persona'); if (mine) back(); return }
        root.setAttribute('data-persona', now.colour); if (now.mode) { root.setAttribute('data-theme', now.mode); mine = true } else if (mine) back()
    }
    function letters() { var spots = document.querySelectorAll('[data-persona-letters]'); for (var i = 0; i < spots.length; i++) spots[i].textContent = now ? now.letters : '' }
    /** The icon of the tab in the colour of the persona: one of seven files of this site, chosen by the name from COLOURS, with no letters (security). */
    var icon = null, plain = null
    function tabIcon() {
        icon = icon || document.querySelector('link[rel="icon"]'); if (!icon) return
        if (plain === null) plain = icon.getAttribute('href')
        icon.setAttribute('href', now ? '/assets/persona/icon-' + now.colour + '.svg' : plain)
    }
    wear()
    document.addEventListener('DOMContentLoaded', function () { wear(); letters(); tabIcon() })          // after theme.js has put the look of the browser back
    window.addEventListener('storage', function () { wear(); letters(); tabIcon() })          // a look changed in another tab, or a theme chosen there
}())
