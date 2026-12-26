/* stop.mjs: what every test does when something that it needs is not here. Nothing was tested then, so it ends with an error and says what is missing (Issues__Send #289).
 * A skip that is meant: MAY_SKIP=yes node --test tests/test_X.mjs. At GitHub nobody sets that, and ci.yml looks for the word SKIP as well.
 * tools/check.py refuses a test that ends well in a way of its own. */
export const stop = why => {
    const meant = process.env.MAY_SKIP === 'yes'
    console.log(`SKIP: ${why}${meant ? '' : '. Nothing was tested, so this is a failure. Is that meant? Set MAY_SKIP=yes'}`)
    process.exit(meant ? 0 : 1)
}
/** The parts of a suite. PART=<name> runs one, and a name that is not in the list ends here, because it would run nothing and look well. In the suite:
 *  const { skip } = parts('make', 'take')  and then  describe('…', { skip: skip('make') }, …), or run('make') where that reads better. */
export function parts(...known) {
    const want = process.env.PART
    if (want && !known.includes(want)) stop(`there is no part "${want}" in this suite, only ${known.join(', ')}`)
    const run = part => { if (!known.includes(part)) throw new Error(`"${part}" is not in the list of parts of this suite`); return !want || want === part }
    return { run, skip: part => !run(part) }
}
