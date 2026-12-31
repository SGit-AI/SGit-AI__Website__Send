/* persona-paint.js, with its comments: website/assets/persona-paint.js of github.com/SGit-AI/SGit-AI__Website__Send */
(function () {
    'use strict'
    var READS = { tab: 'send.sgit.ai.acct.tab', chosen: 'send.sgit.ai.acct.chosen', out: 'send.sgit.ai.acct.out', here: 'send.sgit.ai.acct.here', look: 'send.sgit.ai.acct.{id}/look' }
    var COLOURS = ['teal', 'amber', 'violet', 'blue', 'rose', 'green', 'slate'], MODES = ['day', 'night'], LANGS = ['en', 'pt']
    function get(store, key) { try { var v = store.getItem(key); return typeof v === 'string' ? v : null } catch (e) { return null } }
    function json(text) { try { return JSON.parse(text) } catch (e) { return null } }
    function fine(id) { return typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id) ? id : null }
    function short(text) { if (typeof text !== 'string' || text.length > 16) return ''; var all = Array.from(text); return all.length >= 1 && all.length <= 2 && all.every(function (c) { return /^\p{L}$|^\p{N}$/u.test(c) }) ? text : '' }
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
    function back() { mine = false; var t = window.SGTheme && window.SGTheme.browser(); if (MODES.indexOf(t) >= 0) root.setAttribute('data-theme', t) }
    function wear() {
        now = look()
        if (now && now.lang) root.setAttribute('data-persona-lang', now.lang); else root.removeAttribute('data-persona-lang')          // lang-first.js, lang.js and secret/start.mjs take it
        if (!now) { root.removeAttribute('data-persona'); if (mine) back(); return }
        root.setAttribute('data-persona', now.colour); if (now.mode) { root.setAttribute('data-theme', now.mode); mine = true } else if (mine) back()
    }
    function letters() { var spots = document.querySelectorAll('[data-persona-letters]'); for (var i = 0; i < spots.length; i++) spots[i].textContent = now ? now.letters : '' }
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
