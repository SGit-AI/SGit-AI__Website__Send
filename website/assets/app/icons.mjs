/* icons.mjs: the drawings of things, in one line with one amber mark (Issues__Send #606, drawn by cl-2.send.conductor). A thing has the mark; a
 * doing, as the pencil, has none. Built with no markup parsed, as the policy of the site asks. Each icon stands beside its words and is not read out. */
const mark = (x, y, size, over) => ['rect', { class: over ? 'mark over' : 'mark', x, y, width: size, height: size, rx: +(size * .22).toFixed(2) }], line = d => ['path', { d }]
const box = (x, y, width, height, rx) => ['rect', { x, y, width, height, rx }]
const ICONS = {
    file: [line('M13.5 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5z'), line('M13.5 3v3.5a2 2 0 0 0 2 2H19'), mark(8.6, 12, 5)],
    secret: [box(2.5, 6.5, 19, 11, 3.2), line('M6.7 12h.01'), line('M10.6 12h.01'), mark(13.6, 9.7, 4.6)],
    letter: [box(2.5, 5, 19, 14, 2.6), line('M3.4 7.2 12 13l8.6-5.8'), mark(9.7, 14.1, 4.6, true)],
    card: [box(4.5, 2.5, 15, 19, 2.6), line('M8 18h8'), box(7.6, 6.2, 3.6, 3.6, .8), box(12.8, 11.2, 3.6, 3.6, .8), box(7.6, 11.2, 3.6, 3.6, .8), mark(12.4, 5.8, 4.4)],
    open: [line('M3 10.4V18.5A2.5 2.5 0 0 0 5.5 21h13a2.5 2.5 0 0 0 2.5-2.5v-8.1'), line('M3 10.6l9 5.8 9-5.8'), line('M3 10.5 6.8 7.4'), line('M21 10.5l-3.8-3.1'), mark(9.4, 5.2, 5.2), line('M12 2.7V1.9'), line('M7.4 4.2l-.6-.6'), line('M16.6 4.2l.6-.6')],
    people: [['circle', { cx: 8.6, cy: 8.2, r: 3.4 }], line('M2.6 19.6c.4-3.7 2.9-5.6 6-5.6s5.6 1.9 6 5.6'), line('M17.2 14.3c2.5.3 3.9 2 4.2 4.8'), mark(15.1, 5.7, 4.6)],
    key: [['circle', { cx: 7.4, cy: 12, r: 4.9 }], line('M12.3 12h8.9v3.6'), line('M17.4 12v2.8'), mark(5.6, 10.2, 3.6)],
    browser: [box(2.5, 4, 19, 16, 2.6), line('M2.9 9h18.2'), mark(9.8, 12.2, 4.6)],
    drive: [line('M7.2 18.5h10.1a4 4 0 0 0 .7-7.94A6.1 6.1 0 0 0 6.3 9.1a4.75 4.75 0 0 0 .9 9.4z'), mark(9.9, 11.4, 4.4)],
    tab: [line('M13 4H6.5A2.5 2.5 0 0 0 4 6.5v11A2.5 2.5 0 0 0 6.5 20h11a2.5 2.5 0 0 0 2.5-2.5V11'), line('M15.5 4H20v4.5'), line('M20 4l-8 8')],
    look: [['circle', { cx: 12, cy: 12, r: 8.7 }], line('M12 3.3v17.4'), line('M12 7.5l6.5-1.5M12 12h8.7M12 16.5l6.5 1.5')],
    leave: [line('M14 4H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7'), line('M10.5 12H21'), line('M17.3 8.2 21 12l-3.7 3.8')],
    enter: [line('M10 4h7a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-7'), line('M3 12h10.5'), line('M9.8 8.2 13.5 12l-3.7 3.8')], before: [line('M14.5 6 8.5 12l6 6')], used: [line('M5 20v-6'), line('M12 20V4'), line('M19 20V9')], you: [['circle', { cx: 12, cy: 9, r: 3.6 }], line('M5.5 19.2c1.2-3 3.6-4.4 6.5-4.4s5.3 1.4 6.5 4.4')],
    plus: [line('M12 5v14'), line('M5 12h14')], check: [line('M5 12.5l4.6 4.5L19 7.5')], down: [line('M6.5 9.5 12 15l5.5-5.5')], close: [line('M6.5 6.5l11 11'), line('M17.5 6.5l-11 11')],
    bin: [line('M4 6.8h16'), line('M9 6.8V5.2A1.7 1.7 0 0 1 10.7 3.5h2.6A1.7 1.7 0 0 1 15 5.2v1.6'), line('M6 6.8l.9 11.9a2 2 0 0 0 2 1.8h6.2a2 2 0 0 0 2-1.8L18 6.8'), mark(9.7, 11.4, 4.6)],
    find: [['circle', { cx: 10.7, cy: 10.7, r: 6.7 }], line('M15.7 15.7 20.5 20.5')],
    pencil: [line('M4 20l1-4.2L16.3 4.5a1.9 1.9 0 0 1 2.7 0l.5.5a1.9 1.9 0 0 1 0 2.7L8.2 19z'), line('M14.3 6.5l3.2 3.2')],
}
export function icon(name) {
    const make = (tag, set) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(set)) e.setAttribute(k, v); return e }
    const svg = make('svg', { class: 'icon', viewBox: '0 0 24 24', 'aria-hidden': 'true' }); svg.append(...ICONS[name].map(([tag, set]) => make(tag, set))); return svg
}
