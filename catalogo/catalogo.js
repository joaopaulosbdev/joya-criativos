const categories = ['Todos', 'Topos de bolo', 'Kits de festa', 'Canecas', 'Cestas', 'Adesivos', 'Caixas']
const products = [
  ['safari', 1, 'Topo de bolo Safari', 'Com nome e idade'],
  ['borboletas', 2, 'Kit festa Borboletas', 'Caixinhas personalizadas'],
  ['floral', 3, 'Caneca Floral', 'Com nome ou frase'],
  ['cafe', 4, 'Cesta de café da manhã', 'Com cartão personalizado'],
  ['adesivos', 5, 'Adesivos personalizados', 'Para lembrancinhas'],
  ['livro', 6, 'Caixa livro', 'Com capa personalizada'],
  ['dino', 1, 'Topo de bolo Dinossauros', 'Com nome e idade'],
  ['espaco', 2, 'Kit festa Astronauta', 'Caixinhas personalizadas'],
  ['gato', 3, 'Caneca Pet', 'Com nome do seu bichinho']
].map(([id, category, name, description]) => ({id, category, name, description}))

const paths = {
  user:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-2a8 6 0 0 1 16 0v2',
  bag:'M4 7h16l1 14H3z M8 9V6a4 4 0 0 1 8 0v3',
  heart:'M12 21 3.6 12C-2 5 6 0 12 6c6-6 14 0 8.4 6Z',
  search:'M17 17l5 5 M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  stars:'M10 4Q11 13 19 13Q11 14 10 22Q9 14 1 13Q9 12 10 4Z M19 1v7M15.5 4.5h7',
  arrow:'M3 12h18m-7-7 7 7-7 7',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  list:'M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h13',
  cake:'M3 20v-8q0-2 2-2h14q2 0 2 2v8M2 20h20M3 14q3 4 6 0 3 4 6 0 3 4 6 0M7 10V6m5 4V4m5 6V6',
  gift:'M2 8h20v4H2zM4 12v9h16v-9M12 8v13M12 8C-2 8 8-5 12 8c14 0 4-13 0 0',
  mug:'M3 7h14v10q0 4-4 4H7q-4 0-4-4zM17 9q10 0 0 7M6 2v2m4-2v2m4-2v2',
  basket:'M2 10h20l-3 10H5zM6 10l4-7m8 7-4-7M10 14v3m4-3v3',
  sticker:'M21 13A9 9 0 1 0 13 21L21 13H17Q13 13 13 17V21M8 9h.1M13 9h.1',
  box:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M8 5l9 5',
  plus:'M5 12h14M12 5v14', close:'M5 5l14 14M19 5 5 19', minus:'M5 12h14'
}
const icons = ['grid','cake','gift','mug','basket','sticker','box']
const icon = key => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[key]}"/></svg>`
const $ = selector => document.querySelector(selector)
document.querySelectorAll('[data-icon]').forEach(el => el.outerHTML = icon(el.dataset.icon))

function escapeText(value) {
  return value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
}
function prices(product) {
  if (!product.price) return ''
  const money = cents => (cents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
  const old = product.sale ? `<del>${money(product.price)}</del> ` : ''
  return `<strong class="price">${old}${money(product.sale || product.price)}</strong>`
}
function photo(product) {
  const image = product.image ? '<img alt="" hidden>' : ''
  return `<span class="photo tone${product.category}">${icon(icons[product.category] || 'gift')}${image}</span>`
}
const observer = new IntersectionObserver(entries => {
  for (const {target,isIntersecting} of entries) {
    if (!isIntersecting) continue
    observer.unobserve(target)
    getPhoto(target.dataset.id).then(url => {
      target.src = url
      target.hidden = false
    }).catch(() => {})
  }
}, {rootMargin:'180px'})
function loadPhoto(parent,product) {
  const img = parent.querySelector('.photo img')
  if (!img) return
  img.dataset.id = product.image
  img.hidden = false
  img.style.opacity = 0
  img.onload = () => img.style.opacity = 1
  observer.observe(img)
}

const favorites = new Set(JSON.parse(localStorage.joyaFavorites || '[]'))
const search = $('input')
let selected = 0
let onlyFavorites = false

function render() {
  const query = normalize(search.value)
  themeFilters(products,selected)
  $('.hero').hidden = Boolean(query) || onlyFavorites
  $('#favorites').setAttribute('aria-pressed',onlyFavorites)
  document.querySelectorAll('nav button').forEach((button,index) =>
    button.setAttribute('aria-pressed',index === selected && !onlyFavorites))
  $('h2').textContent = onlyFavorites ? 'Favoritos' : query ? 'Resultados' : selected ? categories[selected] : 'Todos os produtos'
  const filtered = products.filter(p =>
    (!selected || selected === p.category) && (!onlyFavorites || favorites.has(p.id)) &&
    (!selectedTheme || p.themes?.some(name => normalize(name) === selectedTheme)) &&
    normalize([p.name,p.description,categories[p.category],...p.themes || []].join(' ')).includes(query))
  observer.disconnect()
  $('#items').replaceChildren()
  for (const product of filtered) {
    const card = document.createElement('article')
    card.innerHTML = `<button class="open">${photo(product)}
      <span class="info"><strong>${escapeText(product.name)}</strong><span>${escapeText(product.description)}</span>
      ${prices(product)}
      <b>${product.customizable === false ? 'Adicionar' : 'Personalizar'} ${icon('plus')}</b></span></button>
      <button class="like" aria-label="Favoritar ${escapeText(product.name)}" aria-pressed="${favorites.has(product.id)}">${icon('heart')}</button>`
    loadPhoto(card,product)
    card.querySelector('.open').onclick = () => customize(product)
    card.querySelector('.like').onclick = () => {
      if (!favorites.delete(product.id)) favorites.add(product.id)
      localStorage.joyaFavorites = JSON.stringify([...favorites])
      render()
    }
    $('#items').append(card)
  }
  if (!filtered.length) {
    $('#items').innerHTML = '<p>' + (onlyFavorites ? 'Você ainda não salvou favoritos.' : 'Nenhum produto encontrado.') + '</p>'
  }
}

function filter(index, saved = false) {
  selectedTheme = ''
  selected = index
  onlyFavorites = saved
  search.value = ''
  render()
}
let featured = 2
function navigation() {
  $('nav').replaceChildren()
  categories.forEach((name,index) => {
    const button = document.createElement('button')
    button.innerHTML = icon(icons[index] || 'gift') + escapeText(name)
    button.onclick = () => filter(index)
    $('nav').append(button)
  })
}
$('#favorites').onclick = () => filter(0,!onlyFavorites)
$('#kits').onclick = () => {
  filter(featured)
  $('nav').children[featured].scrollIntoView({block:'start',inline:'center',behavior:'smooth'})
}
search.oninput = () => {
  selected = 0
  onlyFavorites = false
  render()
}
document.querySelectorAll('.switch button').forEach((button,index,buttons) => {
  button.onclick = () => {
    $('#items').classList.toggle('rows',index === 1)
    buttons.forEach(el => el.setAttribute('aria-pressed',el === button))
  }
})
navigation()
if (!connection) render()
else {
  $('#items').textContent = 'Carregando produtos…'
  const offline = () => { $('#items').textContent = 'Catálogo indisponível. Recarregue a página.' }
  connection.then(({ref,firestore}) => {
    firestore.onSnapshot(ref('shop/catalog'), snapshot => {
      if (!snapshot.exists()) return offline()
      const data = JSON.parse(snapshot.data().json)
      updateDelivery(snapshot.data().delivery)
      selected = Math.max(0,data.categories.indexOf(categories[selected]))
      products.splice(0,products.length,...data.products)
      categories.splice(0,categories.length,...data.categories)
      featured = data.featured
      $('#kits').innerHTML = 'Ver ' + escapeText(categories[featured].toLowerCase()) + icon('arrow')
      $('.hero').style.removeProperty('--banner')
      if (data.banner) getPhoto(data.banner).then(url => {
        $('.hero').style.setProperty('--banner', 'url("' + url + '")')
      }).catch(() => {})
      navigation()
      render()
    },offline)
  }).catch(offline)
}
