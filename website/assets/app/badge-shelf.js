/* badge-shelf.js: how the badges look: one quiet line on the page where one was earned, and the shelf on /keys/ (issue 316). */
import { h, button, row, sure } from './ui.js'
import { BADGES, badge, drawing } from './badges.js'
import { kept, turn, removeBadges, KEY } from './badge-keep.js'

const FIVE = 5, words = ['no', 'one', 'two', 'three', 'four', 'five', 'six']
/** The names, in bold, with "and" before the last one. */
const and = names => names.flatMap((n, i) => [i ? (i === names.length - 1 ? ' and ' : ', ') : '', h('strong', {}, n)])
const date = day => new Date(`${day}T12:00:00`).toLocaleDateString('en-GB', { dateStyle: 'long' })

/** A place for the line, right after `after`: below what the person made, and never in front of it. It is there and empty from the start, so that
 *  a screen reader says the words when they come, and does not stop for them. Gives a function: a list of new badges, or nothing to empty it.
 *  shelf: where the shelf is. On another page it opens in a new tab, because what stands on this one could be lost. */
export function quietLine(after, { shelf = '/keys/#badges', line = null } = {}) {          // line: one that the page put there itself, so that this file comes only when it is needed
    const here = shelf.startsWith('#'); if (!line) { line = h('p', { class: 'badge-line', role: 'status' }); after.after(line) }
    return (ids = []) => {
        const got = ids.map(badge)
        line.replaceChildren(...!got.length ? [] : [drawing(got[0]),
            h('span', {}, got.length === 1 ? 'New badge: ' : `${words[got.length].replace(/^./, c => c.toUpperCase())} new badges: `, and(got.map(b => b.name)), got.length === 1 ? `. ${got[0].did} ` : '. ',
                h('a', { href: shelf, target: here ? null : '_blank', rel: here ? null : 'noopener' }, 'See your badges'))])
    }
}

/** The shelf, in `box`. When this browser lets us keep nothing, `section` is hidden: there is nothing to say. Gives a function that draws it again. */
export function shelf(box, section) {
    const says = h('p', { class: 'progress', role: 'status', id: 'badge-says' }), list = h('div')
    const collect = h('input', { type: 'checkbox', role: 'switch', id: 'badges-on', autocomplete: 'off', onchange: () => { turn(collect.checked); says.textContent = ''; draw() } })
    const remove = button('Remove my badges', () => {
        if (!sure('Remove your badges from this browser?\n\nYour keys and your contacts stay. You can earn badges again.')) return
        says.textContent = removeBadges() ? 'Removed. This browser keeps no badges for you now.' : 'This browser did not let us remove them.'
        draw(); collect.focus()
    }, 'danger', { id: 'remove-badges' })
    box.replaceChildren(list, h('div', { class: 'badge-control' }, h('label', {}, collect, ' Note my badges in this browser'), row(remove)), says)

    const item = (b, day, more) => h('li', { 'data-badge': b.id, class: day ? 'badge' : 'badge badge--next' }, drawing(b),
        h('div', {}, h('h4', {}, b.name), day ? [h('p', {}, b.did), h('p', { class: 'muted' }, `Earned on ${date(day)}`)] : h('p', {}, `${b.how} `, h('a', { href: b.at[0] }, b.at[1]), '.', more && ` ${more}`)))
    const soFar = s => !s ? '' : s.count < FIVE ? `You have ${words[s.count]} so far.` : 'You have five, all in one minute. Encrypt one more a little later.'

    function draw() {
        const now = kept()
        section.classList.toggle('hidden', !now)
        if (!now) return
        const have = BADGES.filter(b => now.earned[b.id]), next = BADGES.filter(b => !now.earned[b.id]), some = have.length > 0 || !!now.secrets
        collect.checked = !now.off
        remove.classList.toggle('hidden', !some)
        list.replaceChildren(...now.off ? [h('p', { id: 'badges-off' }, `Badges are off. This browser notes nothing new.${some ? ' What it noted before is still here, until you remove it.' : ''}`)] : [
            h('h3', {}, 'You have'), have.length ? h('ul', { class: 'badges', id: 'badges-have' }, have.map(b => item(b, now.earned[b.id]))) : h('p', { id: 'badges-have' }, 'None yet. There is no hurry.'),
            ...next.length ? [h('h3', {}, 'You can still get'), h('ul', { class: 'badges', id: 'badges-next' }, next.map(b => item(b, null, b.id === 'five-secrets' && soFar(now.secrets))))] : [h('p', {}, 'That is all of them. Thank you for trying so much of it.')]])
    }
    addEventListener('storage', e => { if (e.key === KEY || e.key === null) draw() })          // earned or removed in another tab
    addEventListener('pageshow', e => { if (e.persisted) draw() })
    draw()
    return draw
}
