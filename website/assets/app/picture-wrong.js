/* picture-wrong.js: why nothing was read in a picture, in words (issues 209 and 722). picture.js loads it only then, because the home page is light. */
/** What the reader could not do, in words. Everything else it says means that it found nothing of ours. */
const UNSURE = {
    EDAMAGED: 'There may be a code in this picture, but we could not read it.',
    ESMALL: 'This picture is very small, so we could not read it.',
    ENEWER: 'This picture was made with a newer version of our page. Load this page again, and try once more.',
    ETWO: 'There is more than one card in this picture. Tap one of them first, so that you see it alone, and take the screenshot then.',
    EMORE: 'There may be more than one code in this picture. Tap one of the pictures first, so that you see it alone, and take the screenshot then.',
    ESLOW: 'It took too long to look for a secret in this picture.',
    ELARGE: 'This picture is too large for us to look for a secret in it.',
    ELOAD: 'A part of this page did not arrive, so we could not look for every kind of secret in this picture. Load the page again.',
    EKIND: 'We cannot look for a secret in this kind of picture.',
    EBROKEN: 'This picture is not complete, so we could not look for a secret in it.',
}
/** Why nothing was read, for the person. nothing: what we looked for. It may be ours, cut off (#722). */
export const unread = (e, nothing = 'no secret') => UNSURE[e.code] || (/^E/.test(e.code || '') ? `We found ${nothing} in this picture. A part of it may be missing, or it is not one of ours.` : 'We could not look for a secret in this picture.')
