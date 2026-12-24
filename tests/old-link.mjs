/* old-link.mjs: a file is handed over as a picture since issue 418, and the link with everything in it is only made when somebody asks for it under "More choices". The tests that are about something
 * else still use that link. oldLink opens it, and gives it. A file in a vault has its link at once, as before. */
export async function oldLink(page, timeout = 60000) {
    await page.waitForSelector('#result:not(.hidden) :is(.link a, #file-card)', { state: 'attached', timeout })
    if (await page.locator('#more-ways').count()) await page.evaluate(() => { for (const at of ['#more-ways', '#old-link']) document.querySelector(at).open = true })
    await page.waitForSelector('#result .link a', { timeout }); return page.$eval('#result .link a', a => a.href)
}
