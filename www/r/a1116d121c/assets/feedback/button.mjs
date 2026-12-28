/* feedback/button.mjs, with its comments: website/assets/feedback/button.mjs of github.com/SGit-AI/SGit-AI__Website__Send */
if (location.pathname !== '/feedback/' && !document.getElementById('fb-button')) {
    const a = document.createElement('a'); a.id = 'fb-button'; a.className = 'fb-button'; a.href = '/feedback/?on=' + encodeURIComponent(location.pathname); a.textContent = 'Messages'
    document.body.append(a)
}
