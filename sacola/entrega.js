function updateDelivery(config = defaultDelivery) {
  deliverySettings = config
  const availability = $('#availability')
  availability.classList.toggle('paused',!!settings.paused)
  availability.textContent = settings.paused ? ['Pedidos pausados',settings.schedule].filter(Boolean).join(' · ') : 'Recebendo pedidos'
  const fee = modal.querySelector('#deliveryNotice')
  if (fee) fee.textContent = formatPrice(config.fee)
  if (modal.open) {
    modal.querySelector('form.delivery')?.dispatchEvent(new Event('input'))
    modal.querySelector('#district')?.dispatchEvent(new Event('input'))
    if ($('#totals')) totals()
  }
  updateEstimate()
}

function updateEstimate() {
  const config = deliverySettings ?? defaultDelivery
  let text = 'Calcular taxa e prazo de entrega'
  if (estimateChoice) {
    const {method,district} = estimateChoice
    const fee = shippingFor(method,district,config).fee
    text = method === 'pickup' ? 'Retirada grátis' : district + ' · ' + (fee ? formatPrice(fee) : 'Entrega grátis')
  }
  $('#estimate span').textContent = text
}
function estimate(fromCart = false) {
  show('Entrega ou retirada',`<form class="delivery">
    <fieldset class="method">
      <legend>Como quer receber?</legend>
      <label><input type="radio" name="method" value="delivery" checked>Entrega</label>
      <label><input type="radio" name="method" value="pickup">Retirada</label>
    </fieldset>
    <label>Bairro<input id="district" maxlength="100" autocomplete="address-level3" required placeholder="Digite seu bairro"></label>
    <p class="lines"></p>
    <button class="primary">Usar estimativa</button>
  </form>`)
  if (fromCart) $('dialog .bar button').onclick = openCart
  const form = $('dialog form')
  const input = $('#district')
  input.value = estimateChoice?.district || ''
  if (estimateChoice) form.elements.method.value = estimateChoice.method
  function review() {
    const config = deliverySettings ?? defaultDelivery
    const pickup = form.elements.method.value === 'pickup'
    const {fee} = shippingFor(form.elements.method.value,input.value,config)
    input.disabled = input.parentElement.hidden = pickup
    form.querySelector('.lines').textContent = (pickup ?
      'Retirada grátis · ' + (config.pickupAddress || 'Local a combinar com a Joya') :
      !input.value.trim() ? 'Entrega grátis em Cidade Universitária. Demais bairros: ' + formatPrice(config.fee) :
      fee ? 'Entrega: ' + formatPrice(fee) : 'Entrega grátis') +
      '\nPrazo: ' + (settings.leadTime || 'A combinar com a Joya')
  }
  form.oninput = review
  review()
  form.onsubmit = event => {
    event.preventDefault()
    if (!input.disabled && !input.value.trim()) return input.focus()
    estimateChoice = {method:form.elements.method.value,district:input.disabled ? '' : input.value.trim()}
    updateEstimate()
    if (fromCart) openCart()
    else modal.close()
  }
}

function couponIssue(promo) {
  if (!promo) return 'Cupom inválido ou desativado.'
  if (promo.start && Date.now() < promo.start) return 'A validade deste cupom ainda não começou.'
  if (promo.end && Date.now() >= promo.end) return 'Este cupom já expirou.'
  return ''
}

function enterCoupon() {
  show('Cupom de desconto',`<form class="delivery"><label>Código do cupom<input name="code" required maxlength="24" autocapitalize="characters"></label>
    <p role="alert"></p><button class="primary">Aplicar cupom</button></form>`)
  $('dialog .bar button').onclick = openCart
  const form = $('dialog form')
  const warning = form.querySelector('[role=alert]')
  form.onsubmit = async event => {
    event.preventDefault()
    const code = form.elements.code.value.trim().toUpperCase()
    if (!/^[A-Z0-9]{3,24}$/.test(code)) return warning.textContent = 'Confira o código do cupom.'
    const button = form.querySelector('button')
    button.disabled = true
    try {
      if (!cartSummary().subtotal) return warning.textContent = 'O cupom só pode ser usado quando todos os itens têm preço definido.'
      const {ref,firestore} = await connection
      const doc = await firestore.getDocFromServer(ref('coupons/' + code))
      const issue = couponIssue(doc.data())
      if (issue) return warning.textContent = issue
      if (!form.isConnected || !modal.open) return
      coupon = {code,percent:doc.data().percent,once:!!doc.data().once}
      updateCart()
      openCart()
    } catch {
      warning.textContent = 'Não foi possível validar o cupom. Confira a conexão.'
    } finally {
      button.disabled = false
    }
  }
}

$('#estimate').onclick = () => estimate()
$('#about').onclick = () => {
  const config = deliverySettings ?? defaultDelivery
  show('Joya Criativos',`<p>${escapeText($('#availability').textContent)}</p>
    <strong>Atendimento</strong><p>${escapeText(settings.schedule || 'Consulte pelo WhatsApp')}</p>
    <strong>Prazo de produção e entrega</strong><p>${escapeText(settings.leadTime || 'A combinar com a Joya')}</p>
    <strong>Retirada grátis</strong><p>${escapeText(config.pickupAddress || 'Local a combinar com a Joya')}</p>
    <a class="primary" href="https://wa.me/5582987589003" target="_blank" rel="noopener">Conversar pelo WhatsApp</a>`)
}
