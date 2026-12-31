/* persona-lang.mjs: the language that a person chose at the top of a page stays with the persona of this tab (Issues__Send #74). lang.js loads it at that press only.
 * It is a part of the look, so it goes where the look goes: this browser, the file of the persona, and its copy in Google Drive.
 *   keep(lang)     false when it is not one of ours, or when there is no persona here any more */
import { current, setLook } from './accounts.mjs'
import { tidyLook, letters, LANGS } from './persona-look.mjs'

export function keep(lang) {
    const here = current(); if (!here?.look || !Object.hasOwn(LANGS, lang)) return false
    setLook(here.id, tidyLook({ ...here.look, lang }), letters(here.name)); return true
}
