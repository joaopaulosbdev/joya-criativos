const modal = $('dialog')
const cart = JSON.parse(localStorage.joyaCart || '[]')
let coupon = null
let estimateChoice = null
let deliverySettings
const amountLabel = value => value === null ? 'A combinar' : formatPrice(value)

function updateCart(persist = true) {
  if (persist) localStorage.joyaCart = JSON.stringify(cart)
  const count = cart.reduce((sum,item) => sum + item.qty,0)
  $('#count').textContent = $('#viewCart b').textContent = count
  $('#count').hidden = $('#viewCart').hidden = !count
  if (!count) coupon = null
  let subtotal = null
  try { subtotal = cartSummary().subtotal } catch {}
  $('#viewCart strong').textContent = amountLabel(subtotal === null ? null : subtotal - discount({subtotal,coupon}))
  if (modal.open && $('#totals')) totals()
}
function show(title,content,kind = '') {
  modal.className = kind
  modal.innerHTML = `<div class="bar"><h2 id="title">${title}</h2>
    <button aria-label="Fechar">${icon('close')}</button></div>${content}`
  modal.querySelector('button').onclick = () => modal.close()
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
}
function quantity(item,container,refresh) {
  const control = document.createElement('div')
  control.className = 'quantity'
  control.innerHTML = `<button aria-label="Diminuir quantidade">${icon('minus')}</button>
    <b></b><button aria-label="Aumentar quantidade">${icon('plus')}</button>`
  function change(step) {
    item.qty += step
    control.children[1].textContent = item.qty
    control.children[0].disabled = item.qty <= 1
    control.children[2].disabled = item.qty >= 999
    refresh()
  }
  control.children[0].onclick = () => change(-1)
  control.children[2].onclick = () => change(1)
  change(0)
  container.append(control)
}
function customize(product,index = -1) {
  const fromCart = modal.open && modal.classList.contains('basket')
  const item = index < 0 ? {id:product.id,name:product.name,qty:1} : {...cart[index]}
  show(escapeText(product.name), `${photo(product)}<div class="description">
    <p>${escapeText(product.description)}</p>${prices(product)}
    ${product.customizable === false ? '' : '<label>Personalização<textarea maxlength="300" placeholder="Nome, tema, cores ou outros detalhes"></textarea></label>'}
    </div><div class="action"><div></div><button class="primary">${index < 0 ? 'Adicionar à sacola' : 'Salvar alterações'}<b></b></button></div>`,'detail')
  loadPhoto(modal,product)
  if (fromCart) $('dialog .bar button').onclick = openCart
  if ($('dialog textarea')) $('dialog textarea').value = item.notes || ''
  const cents = product.sale || product.price
  quantity(item,$('.action div'),() => {
    $('.action .primary b').textContent = cents ? formatPrice(item.qty * cents) : ''
  })
  $('.action .primary').onclick = () => {
    item.notes = $('dialog textarea')?.value.trim() || ''
    if (index < 0) cart.push(item)
    else cart[index] = item
    updateCart()
    if (fromCart) openCart()
    else modal.close()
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
function totals() {
  const summary = $('#totals')
  const finish = $('#finish')
  let subtotal = null
  let invalid = false
  try { subtotal = cartSummary().subtotal } catch { invalid = true }
  const config = deliverySettings ?? defaultDelivery
  const fee = estimateChoice ? shippingFor(estimateChoice.method,estimateChoice.district,config).fee : null
  const reduction = discount({subtotal,coupon})
  const total = subtotal === null ? null : subtotal - reduction + (fee || 0)
  summary.innerHTML = `<div>Subtotal<span>${amountLabel(subtotal)}</span></div>
    ${coupon ? '<div>Cupom ' + escapeText(coupon.code) + '<span>−' + formatPrice(reduction) + '</span></div>' : ''}
    <div>${estimateChoice?.method === 'pickup' ? 'Retirada' : 'Taxa de entrega'}<span>${fee === null ? 'A definir' : fee ? formatPrice(fee) : 'Grátis'}</span></div>
    <div><strong>${fee === null ? 'Total sem frete' : 'Total'}</strong><strong>${amountLabel(total)}</strong></div>`
  const state = storeHours(settings)
  finish.disabled = !state.open || invalid || !!coupon && !subtotal
  finish.textContent = !state.open ? state.label : invalid ? 'Revise os itens' :
    coupon && !subtotal ? 'Remova o cupom para continuar' : 'Finalizar pedido'
}
function openCart() {
  if (!cart.length) {
    show('Sua sacola',`<div class="empty">${icon('bag')}<p>Sua sacola está vazia.</p>
      <button class="primary">Ver produtos</button></div>`,'basket')
    $('dialog .primary').onclick = () => { modal.close(); homePage() }
    return
  }
  show('Sua sacola',`<div class="cartBody">
    <button class="estimate">${icon('pin')}<span>Calcular taxa e prazo de entrega</span>${icon('next')}</button>
    <p>Entrega grátis para Cidade Universitária ou se preferir pode retirar no local. <em><span id="deliveryNotice">${formatPrice((deliverySettings ?? defaultDelivery).fee)}</span> para demais localidades</em></p>
    <div class="bar"><strong>Itens do pedido</strong><button id="clear">Limpar</button></div>
    <section id="cartItems"></section><button class="more">Adicionar mais itens</button>
    <h3>Peça também</h3><div id="suggestions" class="rail"></div></div>
    <div class="checkout"><div id="totals" aria-live="polite"></div>
    ${coupon?.once ? '<small>Um uso por telefone, validado ao confirmar</small>' : ''}
    <button id="deal">${coupon ? 'Remover cupom ' + escapeText(coupon.code) : 'Tem um cupom?'} ${icon('next')}</button>
    <button class="primary" id="finish">Finalizar pedido</button></div>`,'basket')
  $('dialog .estimate').onclick = () => estimate(true)
  $('#clear').onclick = () => {
    if (!confirm('Remover todos os itens da sacola?')) return
    cart.length = 0
    updateCart()
    openCart()
  }
  $('dialog .more').onclick = () => modal.close()
  $('#deal').onclick = () => {
    if (!coupon) return enterCoupon()
    coupon = null
    updateCart()
    openCart()
  }
  $('#finish').onclick = () => openAccount(true)
  cart.forEach((item,index) => {
    const product = lookupItem(item)
    const row = document.createElement('div')
    row.className = 'line'
    row.innerHTML = `<div class="lineInfo"><strong></strong><p></p><b></b></div>
      ${product ? photo(product) : ''}<div class="lineTools"><button>Editar</button><button aria-label="Remover item">Remover</button></div>`
    row.querySelector('strong').textContent = product?.name || item.name + ' · Indisponível, remova da sacola'
    row.querySelector('p').textContent = item.notes || ''
    const tools = row.querySelector('.lineTools')
    tools.children[0].hidden = !product
    tools.children[0].onclick = () => customize(product,index)
    tools.children[1].onclick = () => {
      cart.splice(index,1)
      updateCart()
      openCart()
    }
    if (product) {
      loadPhoto(row,product)
      const cents = product.sale || product.price
      quantity(item,tools,() => {
        row.querySelector('b').textContent = cents ? formatPrice(cents * item.qty) : 'A combinar'
        if (row.isConnected) updateCart()
      })
    }
    $('#cartItems').append(row)
  })
  const more = products.filter(p => !cart.some(item => item.id === p.id)).slice(0,6)
  $('#suggestions').replaceChildren(...more.map(p => cardFor(p,true)))
  $('dialog h3').hidden = !more.length
  totals()
}
$('#bag').onclick = $('#viewCart').onclick = () => { if (ready) openCart() }
