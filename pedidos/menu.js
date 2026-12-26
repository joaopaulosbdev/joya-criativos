const atStore = !historyPage
const storeURL = atStore ? './index.html' : '../index.html'
const ordersURL = atStore ? 'pedidos/index.html' : './index.html'
const dock = document.createElement('div')
dock.className = 'dock'
dock.setAttribute('role','navigation')
dock.setAttribute('aria-label','Menu principal')
const symbols = {
  home:'M3 10l9-8 9 8v10a1 1 0 0 1-1 1h-5v-8H9v8H4a1 1 0 0 1-1-1z',
  promo:'M3 3h9l10 10-9 9L3 12z M7 7h.1 M10 15l5-5 M10 10h.1M15 15h.1',
  orders:'M5 7h14l2 14H3z M9 9V6a3 3 0 0 1 6 0v3 M9 14l2 2 4-4',
  profile:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-2a8 6 0 0 1 16 0v2'
}
const glyph = name => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+symbols[name]+'"/></svg>'
dock.innerHTML = `<a href="${storeURL}">${glyph('home')}Início</a>
  <a href="${storeURL}#promocoes">${glyph('promo')}Promoções</a>
  <a href="${ordersURL}" ${atStore ? 'id="account" aria-label="Minha conta e pedidos"' : ''}>${glyph('orders')}Pedidos</a>
  <button aria-expanded="false" aria-controls="profileMenu">${glyph('profile')}Perfil</button>`
const profileMenu = document.createElement('div')
profileMenu.id = 'profileMenu'
profileMenu.hidden = true
document.body.append(dock,profileMenu)
function activeTab(index) {
  Array.from(dock.children).forEach((link,i) => {
    if (index === i) link.setAttribute('aria-current','page')
    else link.removeAttribute('aria-current')
  })
}
function homePage() {
  if (!atStore) return location.assign(storeURL)
  history.replaceState(null,'',location.pathname + location.search)
  browse('home')
  activeTab(0)
}
if (atStore) {
  dock.children[0].onclick = event => { event.preventDefault(); homePage() }
  dock.children[1].onclick = event => {
    event.preventDefault()
    history.replaceState(null,'','#promocoes')
    browse('sale')
    activeTab(1)
  }
}
function syncActiveTab() {
  if (atStore) activeTab(mode === 'sale' ? 1 : 0)
  else activeTab(['#editar','#senha'].includes(location.hash) ? 3 : 2)
}
syncActiveTab()
window.addEventListener('hashchange',syncActiveTab)
window.addEventListener('pageshow',syncActiveTab)
function closeProfile() {
  profileMenu.hidden = true
  dock.lastElementChild.setAttribute('aria-expanded','false')
}
dock.lastElementChild.onclick = async () => {
  if (!profileMenu.hidden) return closeProfile()
  const firebase = await session
  const user = firebase?.auth.currentUser
  profileMenu.innerHTML = user ? `<a href="${ordersURL}#editar">Editar perfil</a>
    <a href="${ordersURL}#senha">${user.isAnonymous ? 'Criar senha' : 'Trocar senha'}</a><button>Sair</button>` :
    `<a href="${ordersURL}">Entrar ou cadastrar</a>`
  if (user) profileMenu.querySelector('button').onclick = () => leaveAccount(firebase)
  profileMenu.hidden = false
  dock.lastElementChild.setAttribute('aria-expanded','true')
}
document.addEventListener('click',event => {
  if (!dock.lastElementChild.contains(event.target)) closeProfile()
})
document.addEventListener('keydown',event => { if (event.key === 'Escape') closeProfile() })

function leaveAccount(firebase) {
  if (firebase.auth.currentUser?.isAnonymous && !confirm('Sem senha, você perderá o acesso aos pedidos desta sessão ao sair. Deseja sair mesmo assim?')) return
  firebase.api.signOut(firebase.auth)
}
