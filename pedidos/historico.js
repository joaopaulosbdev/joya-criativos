function show(title,content,canCancel = false) {
  accountView.innerHTML = `<div class="bar"><h1 id="title"></h1><button hidden>Cancelar</button></div>${content}`
  accountView.querySelector('h1').textContent = title
  const back = accountView.querySelector('.bar button')
  if (canCancel) {
    back.hidden = false
    back.onclick = () => openAccount(false)
  }
  accountView.querySelector('form')?.addEventListener('input',event => event.currentTarget.dataset.editing = 'true')
  window.scrollTo(0,0)
}

function showHistory(firebase,user,edit,logout) {
  show('Meus pedidos',`<div class="accountTools"><button>Editar cadastro</button><button>Sair</button></div>
    <section id="orders" aria-label="Histórico de pedidos">Carregando pedidos…</section>`)
  accountView.querySelector('.accountTools button').onclick = edit
  accountView.querySelector('.accountTools button:last-child').onclick = logout
  const section = accountView.querySelector('section')
  stopWatching = watchOrders(firebase,user.uid,rows => {
    const expanded = new Set(Array.from(section.querySelectorAll('[open]'),card => card.dataset.id))
    section.replaceChildren(...rows.map(order => {
      const card = orderCard(order)
      card.open = expanded.has(order.id)
      return card
    }))
    if (!rows.length) section.innerHTML = '<p>Você ainda não fez pedidos.</p><a class="primary" href="../index.html">Ver produtos</a>'
  },() => section.textContent = 'Não foi possível carregar os pedidos. Entre novamente.')
}

window.addEventListener('pagehide',() => {
  stopHistory()
  accountView.replaceChildren()
})
window.addEventListener('pageshow',event => {
  if (event.persisted) openAccount(false)
})
openAccount(false)
