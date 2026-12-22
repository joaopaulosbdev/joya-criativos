let stopOrders

function closeOrders() {
  stopOrders?.()
  el('tabs').hidden = el('orders').hidden = true
  el('query').value = ''
  el('results').replaceChildren()
  el('ordersTab').onclick = el('productsTab').onclick = null
  el('query').oninput = el('stage').onchange = null
}

function setupOrders(firebase) {
  const {db,firestore,ref} = firebase
  const filter = el('stage')
  filter.replaceChildren(new Option('Todos os status',''), ...stages.map(stage => new Option(stage,stage)))
  el('tabs').hidden = false
  let rows = []
  async function change(order,status) {
    try {
      await firestore.runTransaction(db,async tx => {
        const target = ref('orders/' + order.id)
        const snapshot = await tx.get(target)
        if (snapshot.data().status !== order.status) throw Error('conflict')
        tx.update(target,{status,updatedAt:firestore.serverTimestamp()})
      })
      el('status').textContent = 'Pedido ' + orderNumber(order) + ' atualizado para “' + status + '”.'
    } catch {
      el('status').textContent = 'Não foi possível atualizar. Confira o status atual e a conexão.'
    }
  }
  function display() {
    const term = el('query').value.toLowerCase().trim()
    const matches = rows.filter(order => {
      const {name,phone} = order.customer
      return (!filter.value || order.status === filter.value) &&
        [name,phone,orderNumber(order)].some(value => value.toLowerCase().includes(term))
    })
    const expanded = new Set(Array.from(document.querySelectorAll('.order[open]'),card => card.dataset.id))
    el('results').replaceChildren(...matches.map(order => {
      const card = orderCard(order,change)
      card.open = expanded.has(order.id)
      return card
    }))
    el('orderCount').textContent = matches.length ? matches.length + (matches.length === 1 ? ' pedido' : ' pedidos') : 'Nenhum pedido encontrado.'
  }
  el('query').oninput = filter.onchange = display
  function switchTab(orders) {
    el('status').textContent = ''
    el('productsTab').setAttribute('aria-pressed',!orders)
    el('ordersTab').setAttribute('aria-pressed',orders)
    el('editor').hidden = orders
    el('orders').hidden = !orders
    stopOrders?.()
    if (!orders) return
    el('orderCount').textContent = 'Carregando pedidos…'
    stopOrders = watchOrders(firebase,null,items => {
      rows = items
      display()
    },() => el('orderCount').textContent = 'Erro ao consultar pedidos. Abra a aba novamente.')
  }
  el('productsTab').onclick = () => switchTab(false)
  el('ordersTab').onclick = () => switchTab(true)
  switchTab(false)
}
