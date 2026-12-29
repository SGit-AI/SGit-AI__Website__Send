/* live-time.js: when the newest version went live, on /versions/. A build cannot know the time of its own deploy, but the server says when it
 * got this page (Last-Modified, the same moment for every file of a deploy), and the browser has that already: nothing is asked. Without it
 * the browser gives the time of now, so a time from the last minute is not shown, and the day of the build stays. */
const at = new Date(document.lastModified), place = document.querySelector('main tbody td:nth-child(2)')          // the first row is the newest version
if (/^\d{4}-\d\d-\d\d$/.test(place?.textContent) && at > 0 && Date.now() - at > 60e3) place.textContent = at.toISOString().slice(0, 16).replace('T', ', ')
