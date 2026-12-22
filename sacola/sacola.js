const modal = $('dialog')
const cart = JSON.parse(localStorage.joyaCart || '[]')
function updateCart() {
  localStorage.joyaCart = JSON.stringify(cart)
  $('#count').textContent = cart.reduce((sum,item) => sum + item.qty,0)
}
function show(title,content) {
  modal.innerHTML = `<div class="bar"><h2 id="title">${title}</h2>
    <button aria-label="Fechar">${icon('close')}</button></div>${content}`
  modal.querySelector('button').onclick = () => modal.close()
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
}
function quantity(item,container) {
  const control = document.createElement('div')
  control.className = 'quantity'
  control.innerHTML = `<button aria-label="Diminuir quantidade">${icon('minus')}</button>
    <b></b><button aria-label="Aumentar quantidade">${icon('plus')}</button>`
  function change(step) {
    item.qty += step
    control.children[1].textContent = item.qty
    control.children[0].disabled = item.qty <= 1
    if (cart.includes(item)) {
      updateCart()
    }
  }
  control.children[0].onclick = () => change(-1)
  control.children[2].onclick = () => change(1)
  change(0)
  container.append(control)
}
function customize(product) {
  const item = {id:product.id, name:product.name, qty:1}
  show(escapeText(product.name), `${photo(product)}<p>${escapeText(product.description)}</p>${prices(product)}
    ${product.customizable === false ? '' : '<label>Personalização<textarea maxlength="300" placeholder="Nome, tema, cores ou outros detalhes"></textarea></label>'}
    <div class="bar"><strong>Quantidade</strong></div>
    <button class="primary">Adicionar à sacola ${icon('bag')}</button>`)
  loadPhoto(modal,product)
  quantity(item,modal.querySelector('.bar:last-of-type'))
  modal.querySelector('.primary').onclick = () => {
    item.notes = modal.querySelector('textarea')?.value.trim() || ''
    cart.push(item)
    updateCart()
    openCart()
  }
}
function lookupItem(item, catalog = products) {
  const product = catalog.find(p => item.id ? p.id === item.id : p.name === item.name)
  if (product?.customizable === false && item.notes) return undefined
  return product
}
function cartSummary(catalog = products) {
  let subtotal = 0
  const summary = cart.map(item => {
    const product = lookupItem(item,catalog)
    if (!product) throw Error('unavailable')
    const cents = product.sale || product.price
    if (!cents) subtotal = null
    else if (subtotal !== null) subtotal += item.qty * cents
    const amount = cents ? formatPrice(item.qty*cents) : 'A combinar'
    return item.qty + 'x ' + product.name + ' · ' + amount + (item.notes ? '\n' + item.notes : '')
  }).join('\n\n')
  return {summary,subtotal}
}
let deliverySettings
function updateDelivery(settings = defaultDelivery) {
  deliverySettings = settings
  const fee = modal.querySelector('#deliveryNotice')
  if (fee) fee.textContent = formatPrice(settings.fee)
  modal.querySelector('form.delivery')?.dispatchEvent(new Event('input'))
}

function openCart() {
  if (!cart.length) {
    show('Sua sacola','<p>Sua sacola está vazia.</p><button class="primary">Ver produtos</button>')
    $('dialog .primary').onclick = () => {
      modal.close()
      filter(0)
      $('nav').scrollIntoView()
    }
    return
  }
  show('Sua sacola',`<section></section><p>Entrega grátis para Cidade Universitária ou se preferir pode retirar no local. <em><span id="deliveryNotice">${formatPrice((deliverySettings ?? defaultDelivery).fee)}</span> para demais localidades</em></p>
    <button class="primary">Finalizar pedido</button>
    <button class="more">Continuar escolhendo</button>`)
  $('.more').onclick = () => modal.close()
  $('dialog .primary').onclick = () => openAccount(true)
  cart.forEach((item,index) => {
    const row = document.createElement('div')
    row.className = 'line'
    row.innerHTML = '<strong></strong><p></p><div class="bar"><button aria-label="Remover item">Remover</button></div>'
    const product = lookupItem(item)
    row.querySelector('strong').textContent = product?.name || item.name + ' · Indisponível, remova da sacola'
    if (!product) $('dialog .primary').disabled = true
    if (product?.price) row.querySelector('strong').insertAdjacentHTML('afterend',' · ' + prices(product))
    row.querySelector('p').textContent = item.notes
    row.querySelector('button').onclick = () => {
      cart.splice(index,1)
      updateCart()
      openCart()
    }
    quantity(item,row.querySelector('.bar'))
    $('dialog section').append(row)
  })
}
$('#bag').onclick = openCart
updateCart()
