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
      deliveryForm(customer,checkout,async (details,summary) => {
        if (user !== auth.currentUser) throw Error('session')
        if (checkout) {
          await firestore.runTransaction(db,async tx => {
            const latest = await tx.get(ref('shop/catalog'))
            const catalog = JSON.parse(latest.data().json).products
            if (cartSummary(catalog) !== summary) throw Error('unavailable')
            tx.set(profile,details)
            tx.set(order,{
              uid:user.uid,customer:details,summary,status:stages[0],createdAt:firestore.serverTimestamp()
            })
          })
          cart.length = 0
          updateCart()
          if (user === auth.currentUser) receipt({id:order.id,summary})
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

function deliveryForm(customer,checkout,save) {
  let summary
  if (checkout) {
    try {
      summary = cartSummary()
    } catch {
      openCart()
      return
    }
  }
  show(checkout ? 'Confirmar entrega' : 'Meu cadastro',`<form class="delivery">
    <label>Nome completo<input name="name" autocomplete="name" required maxlength="100"></label>
    <label>Telefone com DDD<input name="phone" type="tel" readonly></label>
    <label>Endereço para entrega ${checkout ? '(obrigatório)' : '(opcional)'}
      <input name="address" autocomplete="street-address" ${checkout ? 'required' : ''} maxlength="300" placeholder="Rua, número, bairro, cidade e CEP"></label>
    <p class="lines"></p><p role="alert"></p>
    <button class="primary">${checkout ? 'Confirmar pedido' : 'Salvar cadastro'}</button>
  </form>`)
  const form = modal.querySelector('form')
  const fields = form.elements
  for (const key of ['name','phone','address']) fields.namedItem(key).value = customer[key] || ''
  form.querySelector('.lines').textContent = checkout ? summary + '\n\nValores e entrega sujeitos à confirmação da Joya.' :
    'A Joya usa esses dados para atender e entregar suas encomendas.'
  form.onsubmit = async event => {
    event.preventDefault()
    const alert = form.querySelector('[role=alert]')
    const details = Object.fromEntries(new FormData(form))
    details.name = details.name.trim()
    details.address = details.address.trim()
    if (checkout && !details.address) {
      alert.textContent = 'Informe o endereço para entrega.'
      fields.address.focus()
      return
    }
    details.phone = normalizePhone(details.phone)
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
      await save(details,summary)
    } catch (error) {
      alert.textContent = error.message === 'unavailable' ? 'O catálogo mudou. Abra a sacola e revise os itens.' :
        'Não foi possível salvar. Confira a conexão e tente novamente.'
    } finally {
      modal.oncancel = null
      close.disabled = false
      for (const field of fields) field.disabled = false
    }
  }
}

function receipt(order) {
  show('Pedido recebido','<p></p><button class="more">Meus pedidos</button>')
  modal.querySelector('p').textContent = 'Acompanhe o pedido ' + orderNumber(order) + ' em Meus pedidos.'
  modal.querySelector('.more').before(contact(order))
  modal.querySelector('.more').onclick = () => openAccount(false)
}
