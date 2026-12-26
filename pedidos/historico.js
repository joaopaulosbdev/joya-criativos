function show(title,content,canCancel = false) {
  accountView.innerHTML = `<div class="bar"><h1 id="title"></h1><button hidden>Cancelar</button></div>${content}`
  accountView.querySelector('h1').textContent = title
  const back = accountView.querySelector('.bar button')
  if (canCancel) {
    back.hidden = false
    back.onclick = returnToOrders
  }
  accountView.querySelector('form')?.addEventListener('input',event => event.currentTarget.dataset.editing = 'true')
  window.scrollTo(0,0)
}

function showHistory(firebase,user,edit,logout,customer) {
  if (location.hash === '#editar') return edit()
  if (location.hash === '#senha') return changePassword(firebase,user,customer)
  show('Meus pedidos',`<div class="accountTools"><button>Editar cadastro</button><button>Sair</button></div>
    <section id="orders" aria-label="Histórico de pedidos">Carregando pedidos…</section>`)
  accountView.querySelector('.accountTools button').onclick = () => location.hash = 'editar'
  accountView.querySelector('.accountTools button:last-child').onclick = logout
  const section = accountView.querySelector('section')
  if (user.isAnonymous) section.insertAdjacentHTML('beforebegin',`<div class="guestNote">Seu histórico está disponível somente neste navegador. Crie uma senha para acessar seus pedidos em outro aparelho.
    <a href="#senha">Criar senha (opcional) →</a></div>`)
  stopWatching = watchOrders(firebase,user.uid,rows => {
    const expanded = new Set(Array.from(section.querySelectorAll('[open]'),card => card.dataset.id))
    const finished = order => ['Entregue','Cancelado'].includes(order.status)
    section.replaceChildren()
    for (const group of [false,true]) {
      const orders = rows.filter(order => finished(order) === group)
      if (!orders.length) continue
      const heading = document.createElement('h2')
      heading.textContent = group ? 'Pedidos finalizados' : 'Em andamento'
      section.append(heading)
      for (const order of orders) {
        const card = orderCard(order)
        card.open = expanded.has(order.id)
        section.append(card)
      }
    }
    if (!rows.length) section.innerHTML = '<p>Você ainda não fez pedidos.</p><a class="primary" href="../index.html">Ver produtos</a>'
  },() => section.textContent = 'Não foi possível carregar os pedidos. Entre novamente.')
}

function returnToOrders() {
  history.replaceState(null,'',location.pathname + location.search)
  syncActiveTab()
  openAccount(false)
}

function changePassword({api,auth},user,customer) {
  const guest = user.isAnonymous
  show(guest ? 'Criar senha' : 'Trocar senha',`<form class="delivery">
    ${guest ? '<p>Telefone com DDD: ' + normalizePhone(customer.phone) + '</p>' :
      '<label>Senha atual<input name="current" required type="password" autocomplete="current-password"></label>'}
    <label>Nova senha<input name="next" required type="password" autocomplete="new-password" minlength="8" placeholder="Pelo menos 8 caracteres"></label>
    <label>Confirme a nova senha<input name="repeat" required type="password" autocomplete="new-password"></label>
    <p role="alert"></p><button class="primary">Salvar senha</button>
  </form>`,true)
  const form = accountView.querySelector('form')
  form.onsubmit = async event => {
    event.preventDefault()
    const fields = form.elements
    const warning = form.querySelector('[role=alert]')
    if (fields.next.value !== fields.repeat.value) return warning.textContent = 'As senhas não coincidem.'
    const buttons = accountView.querySelectorAll('button,input')
    buttons.forEach(button => button.disabled = true)
    warning.textContent = 'Salvando…'
    try {
      if (guest) {
        const alias = customer.phone + '@clientes.joya-criativos.invalid'
        await api.linkWithCredential(user,api.EmailAuthProvider.credential(alias,fields.next.value))
      } else {
        const credential = api.EmailAuthProvider.credential(user.email,fields.current.value)
        await api.reauthenticateWithCredential(user,credential)
        if (!form.isConnected || auth.currentUser !== user) return
        await api.updatePassword(user,fields.next.value)
      }
      if (!form.isConnected) return
      show('Senha alterada','<p role="status">Use a nova senha no próximo acesso.</p><button class="primary">Meus pedidos</button>')
      accountView.querySelector('.primary').onclick = returnToOrders
    } catch (error) {
      warning.textContent = guest ? (['auth/email-already-in-use','auth/credential-already-in-use'].includes(error.code)
        ? 'Este número já tem conta. O pedido continua disponível neste navegador.' : 'Não foi possível criar a senha. Confira a conexão e tente novamente.') : 'Confira a senha atual e a conexão e tente novamente.'
    } finally {
      buttons.forEach(button => button.disabled = false)
    }
  }
}
window.addEventListener('hashchange',() => openAccount(false))
window.addEventListener('pagehide',() => {
  stopHistory()
  accountView.replaceChildren()
})
window.addEventListener('pageshow',event => {
  if (event.persisted) openAccount(false)
})
openAccount(false)
