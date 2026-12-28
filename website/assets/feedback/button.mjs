/* button.mjs: "Messages", at the bottom right of every page, only in a browser where feedback is set up (Issues__Send #228; nav.js loads this
 * when the flag of setup.mjs is there). It sends nothing: it leads to /feedback/ with the path of this page, and nothing else of it. */
if (location.pathname !== '/feedback/' && !document.getElementById('fb-button')) {
    const a = document.createElement('a'); a.id = 'fb-button'; a.className = 'fb-button'; a.href = '/feedback/?on=' + encodeURIComponent(location.pathname); a.textContent = 'Messages'
    document.body.append(a)
}
