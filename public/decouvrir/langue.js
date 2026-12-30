// Page de présentation : la langue de l'appareil d'abord, puis le bon endroit pour l'app. Fichier à part, car les sites interdisent le code dans la page.
(function () {
  var moi = document.currentScript.dataset, connues = moi.langues.split(','), cle = 'site:langue', choisie = null
  try { choisie = localStorage.getItem(cle) } catch (e) { /* rien n'est gardé */ }
  // Un moteur de recherche lit chaque langue à son adresse : on ne le déplace pas.
  if (moi.accueil && !/bot|crawl|spider|slurp|facebookexternalhit|preview/i.test(navigator.userAgent)) {
    var appareil = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || '']).map(function (l) { return l.toLowerCase().split('-')[0] })
    var voulue = connues.indexOf(choisie) >= 0 ? choisie : appareil.filter(function (l) { return connues.indexOf(l) >= 0 })[0] || 'en'
    // Ce que la pub a mis dans l'adresse suit.
    if (voulue !== document.documentElement.lang && connues.indexOf(voulue) >= 0) location.replace(moi.accueil + voulue + '/' + location.search + location.hash)
  }
  document.addEventListener('DOMContentLoaded', function () {
    var agent = navigator.userAgent, magasin = /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1) ? moi.ios : /Android/.test(agent) ? moi.android : ''
    if (magasin) document.querySelectorAll('a[data-ouvrir]').forEach(function (a) { a.href = magasin })
    document.querySelectorAll('footer a[hreflang]').forEach(function (a) { a.addEventListener('click', function () { try { localStorage.setItem(cle, a.hreflang) } catch (e) { /* le lien marche quand même */ } }) })
  })
})()
