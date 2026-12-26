// wide.js: a table or a piece of code that is wider than the screen scrolls in itself. A finger can do that, and here the keyboard too: it can be reached with Tab
// while it is too wide, and the arrow keys move it. What fits is no stop on the way. The build adds this only to a page that has one.
(function () {
    function look() { document.querySelectorAll('main table, main pre').forEach(function (x) { if (x.scrollWidth > x.clientWidth + 1) x.tabIndex = 0; else if (x.tabIndex === 0) x.removeAttribute('tabindex') }) }
    look(); addEventListener('resize', look); addEventListener('load', look)
}())
