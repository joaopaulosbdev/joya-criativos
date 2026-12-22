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
      updateLink()
    }
  }
  control.children[0].onclick = () => change(-1)
  control.children[2].onclick = () => change(1)
  change(0)
  container.append(control)
}
function customize(product) {
  const item = {name: product.name, qty:1}
  show(escapeText(product.name), `${photo(product)}<p>${escapeText(product.description)}</p>${prices(product)}
    <label>Personalização<textarea maxlength="300" placeholder="Nome, tema, cores ou outros detalhes"></textarea></label>
    <div class="bar"><strong>Quantidade</strong></div>
    <button class="primary">Adicionar à sacola ${icon('bag')}</button>`)
  loadPhoto(modal,product)
  quantity(item,modal.querySelector('.bar:last-of-type'))
  modal.querySelector('.primary').onclick = () => {
    item.notes = $('textarea').value.trim()
    cart.push(item)
    updateCart()
    openCart()
  }
}
function updateLink() {
  const summary = cart.map(item => item.qty + 'x ' + item.name + (item.notes ? ' — ' + item.notes : ''))
  const message = 'Olá, Joya! Gostaria de um orçamento para:\n' + summary.join('\n')
  $('dialog a').href = 'https://wa.me/5582987589003?text=' + encodeURIComponent(message)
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
  show('Sua sacola',`<section></section><p>Confirme valores e prazos com a Joya pelo WhatsApp.</p>
    <a class="primary" target="_blank" rel="noopener">Pedir orçamento pelo WhatsApp</a>
    <button class="more">Continuar escolhendo</button>`)
  $('.more').onclick = () => modal.close()
  cart.forEach((item,index) => {
    const row = document.createElement('div')
    row.className = 'line'
    row.innerHTML = '<strong></strong><p></p><div class="bar"><button aria-label="Remover item">Remover</button></div>'
    const product = products.find(p => p.name === item.name)
    row.querySelector('strong').textContent = item.name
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
