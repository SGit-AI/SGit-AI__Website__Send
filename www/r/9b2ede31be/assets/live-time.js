/* live-time.js, with its comments: website/assets/live-time.js of github.com/SGit-AI/SGit-AI__Website__Send */
const at = new Date(document.lastModified), place = document.querySelector('main tbody td:nth-child(2)')          // the first row is the newest version
if (/^\d{4}-\d\d-\d\d$/.test(place?.textContent) && at > 0 && Date.now() - at > 60e3) place.textContent = at.toISOString().slice(0, 16).replace('T', ', ')
