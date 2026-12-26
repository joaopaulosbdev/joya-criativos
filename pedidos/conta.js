const session = connection && Promise.all([connection,import(sdk+'firebase-auth.js')]).then(async ([firebase,api]) => {
  const auth = api.getAuth(firebase.instance)
  await auth.authStateReady()
  if (auth.currentUser?.isAnonymous) await api.signOut(auth)
  let uid = auth.currentUser?.uid
  api.onAuthStateChanged(auth,user => {
    if (uid && uid !== user?.uid) modal.close()
    uid = user?.uid
  })
  return {...firebase,api,auth}
}).catch(() => null)

let stopWatching
function stopHistory() {
  stopWatching?.()
  stopWatching = null
}
modal.addEventListener('close',stopHistory)
$('#account').onclick = () => openAccount(false)

function normalizePhone(text) {
  return text.replace(/\D/g,'').replace(/^55(?=\d{10,11}$)/,'')
}

async function openAccount(checkout) {
  stopHistory()
  show(checkout ? 'Finalizar pedido' : 'Minha conta','<p>Carregando…</p>')
  const holder = modal.querySelector('p')
  const firebase = await session
  if (!modal.open || !holder.isConnected) return
  if (!firebase?.auth.currentUser || firebase.auth.currentUser.isAnonymous) {
    return phoneLogin(async (details,password,register) => {
      await authenticate(firebase,details,password,register)
      if (modal.open) openAccount(checkout)
    })
  }
  const {auth,api,ref,firestore,db} = firebase
  const user = auth.currentUser
  const profile = ref('customers/'+user.uid)
  try {
    const snapshot = await firestore.getDocFromServer(profile)
    if (!holder.isConnected || !modal.open || user !== auth.currentUser) return
    const customer = snapshot.data() || {phone:user.email.split('@')[0]}
    function logout() {
      api.signOut(auth)
    }
    function edit() {
      stopHistory()
      const order = firestore.doc(firestore.collection(db,'orders'))
      deliveryForm(customer,checkout,async (details,summary,shipping) => {
        if (user !== auth.currentUser) throw Error('session')
        if (checkout) {
          await firestore.runTransaction(db,async tx => {
            const latest = await tx.get(ref('shop/catalog'))
            const catalog = JSON.parse(latest.data().json).products
            const config = latest.data().delivery ?? defaultDelivery
            const expected = shippingFor(shipping.method,details.address?.district,config)
            if (expected.fee !== shipping.fee || expected.pickupAddress !== shipping.pickupAddress) throw Error('unavailable')
            if (cartSummary(catalog).summary !== summary) throw Error('unavailable')
            if (shipping.method === 'pickup') {
              const saved = await tx.get(profile)
              tx.set(profile,{...details,address:saved.data()?.address || ''})
            } else {
              tx.set(profile,details)
            }
            tx.set(order,{
              uid:user.uid,customer:details,summary,...shipping,status:stages[0],createdAt:firestore.serverTimestamp()
            })
          })
          cart.length = 0
          updateCart()
          if (user === auth.currentUser) receipt({id:order.id,summary,...shipping})
        } else {
          await firestore.setDoc(profile,details)
          if (user === auth.currentUser) openAccount(false)
        }
      })
      const signout = document.createElement('button')
      signout.className = 'more'
      signout.textContent = 'Sair da conta'
      signout.onclick = logout
      modal.querySelector('form').append(signout)
      signout.type = 'button'
    }
    if (checkout || !customer.name) return edit()
    show('Meus pedidos',`<div class="accountTools"><button>Editar cadastro</button><button>Sair</button></div>
      <section>Carregando pedidos…</section>`)
    modal.querySelector('.accountTools button').onclick = edit
    modal.querySelector('.accountTools button:last-child').onclick = logout
    const section = modal.querySelector('section')
    stopWatching = watchOrders(firebase,user.uid,rows => {
      const expanded = new Set(Array.from(section.querySelectorAll('[open]'),card => card.dataset.id))
      section.replaceChildren(...rows.map(order => {
        const card = orderCard(order)
        card.open = expanded.has(order.id)
        return card
      }))
      if (!rows.length) section.textContent = 'Você ainda não fez pedidos.'
    },() => section.textContent = 'Não foi possível carregar os pedidos. Entre novamente.')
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
    <label>Telefone com DDD<input name="phone" type="tel" readonly></label>
    ${checkout ? `<fieldset class="method">
      <legend>Como quer receber?</legend>
      <label><input type="radio" name="method" value="delivery" checked>Entrega</label>
      <label><input type="radio" name="method" value="pickup">Retirar no local</label>
    </fieldset>` : ''}
    <fieldset class="address"></fieldset>
    <p class="lines"></p><p role="alert"></p>
    <button class="primary">${checkout ? 'Confirmar pedido' : 'Salvar cadastro'}</button>
  </form>`)
  const form = modal.querySelector('form')
  const fields = form.elements
  for (const key of ['name','phone']) fields.namedItem(key).value = customer[key] || ''
  const readAddress = addressFields(form,customer.address,checkout)
  const lines = form.querySelector('.lines')
  const area = form.querySelector('.address')
  function shipping() {
    const choice = shippingFor(fields.method.value,fields.district.value,deliverySettings ?? defaultDelivery)
    return {...choice,subtotal:items.subtotal}
  }
  function review() {
    const choice = shipping()
    area.disabled = area.hidden = choice.method === 'pickup'
    lines.textContent = orderText({...items,...choice})
    if (choice.pickupAddress) {
      const maps = document.createElement('a')
      maps.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(choice.pickupAddress)
      maps.target = '_blank'
      maps.rel = 'noopener noreferrer'
      maps.textContent = 'Abrir no Google Maps'
      lines.append(maps)
    }
    if (choice.method === 'pickup' && !choice.pickupAddress) lines.textContent += '\nCombine o endereço de retirada com a Joya.'
  }
  if (checkout) {
    form.oninput = review
    review()
  } else lines.textContent = 'A Joya usa esses dados para atender e entregar suas encomendas.'
  form.onsubmit = async event => {
    event.preventDefault()
    const alert = form.querySelector('[role=alert]')
    const choice = checkout ? shipping() : null
    const address = choice?.method === 'pickup' ? '' : readAddress()
    if (address === null) return
    const details = {name:fields.namedItem('name').value.trim(),phone:normalizePhone(fields.phone.value),address}
    if (details.name.length < 2 || !/^[1-9]\d{9,10}$/.test(details.phone)) {
      alert.textContent = 'Confira seu nome e telefone com DDD.'
      return
    }
    for (const field of fields) field.disabled = true
    const close = modal.querySelector('.bar button')
    close.disabled = true
    modal.oncancel = e => e.preventDefault()
    alert.textContent = 'Salvando…'
    try {
      await save(details,items?.summary,choice)
    } catch (error) {
      alert.textContent = error.message === 'unavailable' ? 'O catálogo mudou. Abra a sacola e revise os itens.' :
        'Não foi possível salvar. Confira a conexão e tente novamente.'
    } finally {
      modal.oncancel = null
      close.disabled = false
      for (const field of fields) field.disabled = false
      if (checkout) area.disabled = area.hidden
    }
  }
}

function receipt(order) {
  show('Pedido recebido','<p></p><button class="more">Meus pedidos</button>')
  modal.querySelector('p').textContent = 'Acompanhe o pedido ' + orderNumber(order) + ' em Meus pedidos.'
  modal.querySelector('.more').before(contact(order))
  modal.querySelector('.more').onclick = () => openAccount(false)
}
