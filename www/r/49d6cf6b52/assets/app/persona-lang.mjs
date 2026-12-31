/* app/persona-lang.mjs, with its comments: website/assets/app/persona-lang.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
import { current, setLook } from './accounts.mjs'
import { tidyLook, letters, LANGS } from './persona-look.mjs'

export function keep(lang) {
    const here = current(); if (!here?.look || !Object.hasOwn(LANGS, lang)) return false
    setLook(here.id, tidyLook({ ...here.look, lang }), letters(here.name)); return true
}
