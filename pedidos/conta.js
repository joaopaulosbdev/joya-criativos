const historyPage = document.querySelector('#history')
const accountView = historyPage || document.querySelector('dialog')
const session = connection && Promise.all([connection,import(sdk+'firebase-auth.js')]).then(async ([firebase,api]) => {
  const auth = api.getAuth(firebase.instance)
  await auth.authStateReady()
  let uid = auth.currentUser?.uid
  api.onAuthStateChanged(auth,user => {
    if (uid && uid !== user?.uid) {
      if (historyPage) {
        stopHistory()
        historyPage.replaceChildren()
        location.replace('../index.html')
      } else accountView.close()
    }
    uid = user?.uid
  })
  return {...firebase,api,auth}
}).catch(() => null)

let stopWatching
function stopHistory() {
  stopWatching?.()
  stopWatching = null
}
accountView.addEventListener('close',stopHistory)

function normalizePhone(text) {
  return text.replace(/\D/g,'').replace(/^55(?=\d{10,11}$)/,'')
}

async function openAccount(checkout) {
  stopHistory()
  show(checkout ? 'Finalizar pedido' : 'Minha conta','<p>Carregando…</p>')
  const holder = accountView.querySelector('p')
  const firebase = await session
  if ((!historyPage && !accountView.open) || !holder.isConnected) return
  if (!firebase?.auth.currentUser) {
    if (checkout) return guestCheckout(firebase)
    return phoneLogin(async (details,password,register) => {
      await authenticate(firebase,details,password,register)
      if (historyPage || accountView.open) openAccount(checkout)
    })
  }
  const {auth,ref,firestore} = firebase
  const user = auth.currentUser
  const profile = ref('customers/'+user.uid)
  try {
    const snapshot = await firestore.getDocFromServer(profile)
    if (!holder.isConnected || (!historyPage && !accountView.open) || user !== auth.currentUser) return
    if (user.isAnonymous && checkout && !snapshot.exists()) return guestCheckout(firebase)
    const customer = snapshot.data() || {phone:user.email?.split('@')[0] || ''}
    function logout() {
      leaveAccount(firebase)
    }
    function edit() {
      stopHistory()
      deliveryForm(customer,checkout,async (details,summary,shipping) => {
        if (user !== auth.currentUser) throw Error('session')
        if (checkout) {
          await placeOrder(firebase,user,details,summary,shipping)
        } else {
          await firestore.setDoc(profile,details)
          if (user === auth.currentUser) returnToOrders()
        }
      })
      const signout = document.createElement('button')
      signout.className = 'more'
      signout.textContent = 'Sair da conta'
      signout.onclick = logout
      accountView.querySelector('form').append(signout)
      signout.type = 'button'
    }
    if (checkout || !customer.name) return edit()
    showHistory(firebase,user,edit,logout,customer)
  } catch {
    if (holder.isConnected) holder.textContent = 'Confira sua conexão e tente novamente.'
  }
}

function shippingFor(method,district,config) {
  if (method === 'pickup') return {method,fee:0,pickupAddress:config.pickupAddress}
  const free = /^cidade\s+universit[áa]ria$/i.test(district.trim())
  return {method,fee:free ? 0 : config.fee}
}

function deliveryForm(customer,checkout,save) {
  let items
  if (checkout) {
    try {
      items = cartSummary()
    } catch {
      openCart()
      return
    }
  }
  show(checkout ? 'Finalizar pedido' : 'Meu cadastro',`<form class="delivery">
    <label>Nome completo<input name="name" autocomplete="name" required maxlength="100"></label>
    <label>Telefone com DDD<input name="phone" type="tel" autocomplete="tel" maxlength="20" required ${customer.phone ? 'readonly' : ''}></label>
    ${checkout ? `<fieldset class="method">
      <legend>Como quer receber?</legend>
      <label><input type="radio" name="method" value="delivery" checked>Entrega</label>
      <label><input type="radio" name="method" value="pickup">Retirar no local</label>
    </fieldset>` : ''}
    <fieldset class="address"></fieldset>
    <p class="lines"></p><p role="alert"></p>
    <button class="primary">${checkout ? 'Confirmar pedido' : 'Salvar cadastro'}</button>
  </form>`, !checkout && !!customer.name)
  const form = accountView.querySelector('form')
  const fields = form.elements
  for (const key of ['name','phone']) fields.namedItem(key).value = customer[key] || ''
  const readAddress = addressFields(form,customer.address,checkout)
  if (checkout && estimateChoice?.method === 'pickup') fields.method.value = 'pickup'
  const lines = form.querySelector('.lines')
  const area = form.querySelector('.address')
  function shipping() {
    const choice = shippingFor(fields.method.value,fields.district.value,deliverySettings ?? defaultDelivery)
    return {...choice,subtotal:items.subtotal,...(coupon ? {coupon:{code:coupon.code,percent:coupon.percent}} : {})}
  }
  function review() {
    const choice = shipping()
    area.disabled = area.hidden = choice.method === 'pickup'
    lines.textContent = orderText({...items,...choice})
    if (settings.leadTime) lines.textContent += '\nPrazo: ' + settings.leadTime
    pickupActions(lines,choice.pickupAddress)
    if (choice.method === 'pickup' && !choice.pickupAddress) lines.textContent += '\nCombine o endereço de retirada com a Joya.'
  }
  if (checkout) {
    const confirm = form.querySelector('.primary')
    confirm.id = 'confirmOrder'
    checkoutHours(confirm)
    form.oninput = ({target}) => { if (!['name','phone'].includes(target.name)) review() }
    review()
  } else lines.textContent = 'A Joya usa esses dados para atender e entregar suas encomendas.'
  form.onsubmit = async event => {
    event.preventDefault()
    const alert = form.querySelector('[role=alert]')
    if (checkout && !storeHours(settings).open) return checkoutHours(form.querySelector('.primary'))
    const choice = checkout ? shipping() : null
    const address = choice?.method === 'pickup' ? '' : readAddress()
    if (address === null) return
    const details = {name:fields.namedItem('name').value.trim(),phone:normalizePhone(fields.phone.value),address}
    if (details.name.length < 2 || !/^[1-9]\d{9,10}$/.test(details.phone)) {
      alert.textContent = 'Confira seu nome e telefone com DDD.'
      return
    }
    form.dataset.saving = 'true'
    for (const field of fields) field.disabled = true
    const close = accountView.querySelector('.bar button')
    close.disabled = true
    accountView.oncancel = e => e.preventDefault()
    alert.textContent = 'Salvando…'
    try {
      await save(details,items?.summary,choice)
    } catch (error) {
      alert.textContent = error.message === 'singleUse' ? 'Cupom já utilizado por este telefone ou fora da validade.' :
        error.message === 'coupon' ? 'Cupom alterado, desativado ou fora da validade.' :
        error.message === 'paused' ? 'A loja pausou os pedidos.' :
        error.message === 'closed' ? 'A loja está fechada. Confira o horário de atendimento.' :
        error.message === 'unavailable' ? 'O catálogo mudou. Abra a sacola e revise os itens.' :
        'Não foi possível salvar. Confira a conexão e tente novamente.'
      if (['singleUse','coupon'].includes(error.message)) {
        const remove = document.createElement('button')
        remove.type = 'button'
        remove.className = 'more'
        remove.textContent = 'Remover cupom e revisar total'
        remove.onclick = () => {
          coupon = null
          updateCart()
          review()
          alert.textContent = 'Cupom removido. Confira o total antes de confirmar.'
        }
        alert.append(remove)
      }
    } finally {
      accountView.oncancel = null
      close.disabled = false
      for (const field of fields) field.disabled = false
      delete form.dataset.saving
      if (checkout) {
        area.disabled = area.hidden
        checkoutHours(form.querySelector('.primary'))
      }
    }
  }
}

function receipt(order,guest = false) {
  show('Pedido recebido','<p></p><a class="more" href="pedidos/index.html">Meus pedidos</a>')
  accountView.querySelector('p').textContent = 'Acompanhe o pedido ' + orderNumber(order) + ' em Meus pedidos.'
  accountView.querySelector('.more').before(contact(order))
  if (order.pickupAddress) {
    const address = document.createElement('p')
    address.textContent = 'Endereço de retirada: ' + order.pickupAddress
    pickupActions(address,order.pickupAddress)
    accountView.append(address)
  }
  if (guest) accountView.insertAdjacentHTML('beforeend',`<p>Sem senha, seus pedidos ficam disponíveis apenas neste navegador enquanto você estiver conectado.</p>
    <a class="more" href="pedidos/index.html#senha">Criar senha (opcional)</a>`)
}
