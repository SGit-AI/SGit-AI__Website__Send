/* open-first.js: the first script on /open/. With something after the # the page is about that one thing, from the first moment: assets/open.css
 * hides the box for a picture and the rest. open.js looks at what it is. Nothing of it is read or kept here. */
if (location.hash.length > 1) document.documentElement.classList.add('o-link')
