const favorites = new Set(JSON.parse(localStorage.joyaFavorites || '[]'))
let ready = !connection
const search = $('.search input')
let mode = location.hash === '#promocoes' ? 'sale' : 'home'
let featured = 2
let settings = {}
const themes = new Map()
const titleFor = {sale:'Promoções',favorites:'Favoritos',search:'Resultados',home:'Produtos'}

function cardFor(product,compact = false) {
  const card = document.createElement(compact ? 'div' : 'article')
  card.className = 'product'
  const savings = product.sale ? Math.round(100 - product.sale * 100 / product.price) : 0
  card.innerHTML = `<button class="open">${photo(product)}
    <span class="info">
      ${product.badge ? '<small>' + escapeText(product.badge) + '</small>' : ''}
      <strong>${escapeText(product.name)}</strong><span>${escapeText(product.description)}</span>
      <b>${prices(product) || (product.customizable === false ? 'A combinar' : 'Personalizar')}
      ${savings ? '<em>−' + savings + '%</em>' : ''}</b>
    </span></button>`
  loadPhoto(card,product)
  card.querySelector('.open').onclick = () => customize(product)
  if (!compact) {
    const like = document.createElement('button')
    like.className = 'like'
    like.setAttribute('aria-label','Favoritar ' + product.name)
    like.setAttribute('aria-pressed',favorites.has(product.id))
    like.innerHTML = icon('heart')
    like.onclick = () => {
      if (!favorites.delete(product.id)) favorites.add(product.id)
      localStorage.joyaFavorites = JSON.stringify([...favorites])
      like.setAttribute('aria-pressed',favorites.has(product.id))
      if (mode === 'favorites') render()
    }
    card.append(like)
  }
  return card
}

function render() {
  if (!ready) return
  const query = normalize(search.value)
  const home = mode === 'home'
  $('.identity').hidden = $('#estimate').hidden = !home
  $('#favorites').setAttribute('aria-pressed',mode === 'favorites')
  $('#products h2').textContent = titleFor[mode]
  $('#products').classList.toggle('grouped',home)
  observer.disconnect()
  const marked = products.filter(p => p.highlight)
  const picks = marked.length ? marked : products.slice(0,6)
  $('#highlights').hidden = !home || !picks.length
  $('.rail').replaceChildren(...(home ? picks.map(p => cardFor(p,true)) : []))
  checkArrows()
  const list = $('#items')
  list.replaceChildren()
  $('#categories').replaceChildren()
  if (home) {
    categories.forEach((name,index) => {
      const items = products.filter(p => p.category === index)
      if (!index || !items.length) return
      const section = document.createElement('section')
      section.dataset.category = name
      section.innerHTML = '<h2>' + escapeText(name) + '</h2><div class="themes" role="group" aria-label="Filtrar por tema"></div><div class="cards"></div>'
      const options = categoryThemes(items,index)
      const selected = themes.get(name)
      if (!options.some(label => normalize(label) === selected)) themes.delete(name)
      function fill() {
        const selected = themes.get(name) || ''
        const cards = items.filter(p => !selected || p.themes?.some(label => normalize(label) === selected))
        section.querySelector('.cards').replaceChildren(...cards.map(p => cardFor(p)))
        for (const btn of section.querySelectorAll('.themes button')) btn.setAttribute('aria-pressed',btn.value === selected)
      }
      if (options.length) for (const label of ['',...options]) {
        const button = document.createElement('button')
        button.textContent = label || 'Todos os temas'
        button.value = normalize(label)
        button.onclick = () => { themes.set(name,button.value); fill() }
        section.querySelector('.themes').append(button)
      }
      fill()
      list.append(section)
      const entry = document.createElement('button')
      entry.textContent = name
      entry.onclick = () => { menu(false); section.scrollIntoView(); updateCategory() }
      $('#categories').append(entry)
    })
  } else {
    const filtered = products.filter(p => mode === 'sale' ? p.sale : mode === 'favorites' ? favorites.has(p.id) :
      normalize([p.name,p.description,categories[p.category],...p.themes || []].join(' ')).includes(query))
    if (filtered.length) {
      const group = document.createElement('div')
      group.className = 'cards'
      group.replaceChildren(...filtered.map(p => cardFor(p)))
      list.append(group)
    }
  }
  if (!list.childElementCount) list.innerHTML = '<p>' + (mode === 'sale' ? 'Não há promoções no momento.' :
    mode === 'favorites' ? 'Você ainda não salvou favoritos.' : 'Nenhum produto encontrado.') + '</p>'
  updateCategory()
  updateCart(false)
}

function checkArrows() {
  const rail = $('#highlights .rail')
  $('.arrows').hidden = rail.scrollWidth <= rail.clientWidth
}
window.addEventListener('resize',() => { checkArrows(); updateCategory() })

function menu(open) {
  $('#categories').hidden = !open
  $('#categoryMenu').setAttribute('aria-expanded',open)
}
function updateCategory() {
  const sections = document.querySelectorAll('[data-category]')
  const end = scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2
  const current = end ? sections[sections.length-1] : Array.from(sections).filter(s => s.getBoundingClientRect().top <= 90).pop()
  $('#categoryMenu span').textContent = mode === 'home' ? current?.dataset.category || (innerWidth < 380 ? 'Categorias' : 'Lista de categorias') : 'Voltar ao início'
}
function browse(next) {
  menu(false)
  mode = next
  search.value = ''
  const finding = next === 'search'
  $('.search').hidden = !finding
  $('#categoryMenu').hidden = $('#favorites').hidden = finding
  $('#searchButton').innerHTML = icon(finding ? 'close' : 'search')
  $('#searchButton').setAttribute('aria-label',finding ? 'Fechar busca' : 'Pesquisar')
  render()
  scrollTo(0,0)
  if (finding) search.focus()
}
$('#categoryMenu').onclick = () => mode !== 'home' ? homePage() : menu($('#categories').hidden)
document.addEventListener('click',e => { if (!e.target.closest('.catalogNav')) menu(false) })
document.addEventListener('keydown',e => { if (e.key === 'Escape') menu(false) })
window.addEventListener('scroll',updateCategory,{passive:true})
$('#searchButton').onclick = () => mode === 'search' ? homePage() : browse('search')
$('#favorites').onclick = () => mode === 'favorites' ? homePage() : browse('favorites')
search.oninput = render
$('#kits').onclick = () => {
  const target = Array.from(document.querySelectorAll('[data-category]')).find(s => s.dataset.category === categories[featured])
  const destination = target || $('#products')
  destination.scrollIntoView()
}
document.querySelectorAll('.switch button').forEach((button,index,buttons) => {
  button.onclick = () => {
    $('#items').classList.toggle('rows',index === 1)
    buttons.forEach(el => el.setAttribute('aria-pressed',el === button))
  }
})
document.querySelectorAll('.arrows button').forEach((button,i) => {
  button.onclick = () => $('.rail').scrollBy({left:(i ? 1 : -1)*$('.rail').clientWidth*.8,behavior:'smooth'})
})

if (!connection) render()
else {
  $('#items').textContent = 'Carregando produtos…'
  const offline = () => { $('#items').textContent = 'Catálogo indisponível. Recarregue a página.' }
  connection.then(({ref,firestore}) => {
    firestore.onSnapshot(ref('shop/catalog'), snapshot => {
      if (!snapshot.exists()) return offline()
      const data = JSON.parse(snapshot.data().json)
      ready = true
      data.week = snapshot.data().week
      settings = data
      products.splice(0,products.length,...data.products)
      categories.splice(0,categories.length,...data.categories)
      featured = data.featured
      $('#kits').setAttribute('aria-label','Ver ' + categories[featured])
      $('.hero').style.removeProperty('--banner')
      if (data.banner) getPhoto(data.banner).then(url => {
        if (data === settings) $('.hero').style.setProperty('--banner', 'url("' + url + '")')
      }).catch(() => {})
      updateDelivery(snapshot.data().delivery)
      render()
      if (modal.open && modal.classList.contains('basket')) openCart()
    },offline)
  }).catch(offline)
}
