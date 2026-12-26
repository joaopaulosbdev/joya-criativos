const stages = ['Recebido','Aguardando pagamento','Pago','Confeccionando','Pronto','Saiu para entrega','Entregue','Cancelado']

const defaultDelivery = {fee:500,pickupAddress:''}

function orderNumber(order) {
  return '#' + order.id.slice(-8).toUpperCase()
}

function formatPrice(cents) {
  return (cents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
}

function discount(order) {
  return order.coupon && order.subtotal ? Math.round(order.subtotal * order.coupon.percent / 100) : 0
}

function orderText(order) {
  if (!order.method) return order.summary
  const mode = order.method === 'pickup' ? 'Retirada no local' : 'Entrega'
  const fee = order.fee ? ': ' + formatPrice(order.fee) : ' grátis'
  const total = order.subtotal == null ? 'A combinar' : formatPrice(order.subtotal - discount(order) + order.fee)
  const address = order.method === 'pickup' && order.pickupAddress ? '\nEndereço de retirada: ' + order.pickupAddress : ''
  const promo = order.coupon ? '\nCupom ' + order.coupon.code + ': −' + formatPrice(discount(order)) : ''
  return order.summary + promo + '\n\n' + mode + fee + address + '\nTotal: ' + total
}

function deliveryAddress(address) {
  if (!address) return 'Endereço a combinar'
  if (typeof address === 'string') return address
  const {street,number,extra,district,city,state,cep} = address
  return [street + ', ' + number,extra,district,city + ' - ' + state,'CEP ' + cep.slice(0,5) + '-' + cep.slice(5)]
    .filter(Boolean).join('\n')
}

function orderCard(order, change) {
  const card = document.createElement('details')
  card.className = 'order'
  card.dataset.id = order.id
  card.innerHTML = `<summary><strong></strong><time></time><b></b></summary>
    <div><p class="lines"></p><p class="destination"></p></div>`
  const {name,phone,address} = order.customer
  card.querySelector('strong').textContent = orderNumber(order) + (change ? ' · ' + name : '')
  card.querySelector('time').textContent = order.createdAt?.toDate().toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})
  const badge = card.querySelector('b')
  badge.textContent = order.status
  badge.dataset.stage = order.status
  card.querySelector('.lines').textContent = orderText(order)
  if (order.method === 'pickup') pickupActions(card.querySelector('.lines'),order.pickupAddress)
  const destination = order.method === 'pickup' ? [name,phone] : [name,phone,deliveryAddress(address)]
  card.querySelector('.destination').textContent = destination.join('\n')
  const body = card.querySelector('div')
  if (change) {
    const label = document.createElement('label')
    label.textContent = 'Status do pedido'
    const select = document.createElement('select')
    for (const stage of stages) select.add(new Option(stage,stage))
    select.value = order.status
    const save = document.createElement('button')
    save.className = 'primary'
    save.textContent = 'Salvar status'
    save.disabled = true
    select.onchange = () => save.disabled = select.value === order.status
    save.onclick = async () => {
      select.disabled = save.disabled = true
      try {
        await change(order,select.value)
      } finally {
        select.disabled = false
        save.disabled = select.value === order.status
      }
    }
    label.append(select)
    body.append(label,save)
  } else {
    if (order.status === 'Recebido' || order.status === 'Aguardando pagamento') body.append(contact(order))
  }
  return card
}

function contact(order) {
  const link = document.createElement('a')
  const message = 'Olá, Joya! Quero pagar o pedido ' + orderNumber(order) + '\n' + orderText(order)
  link.href = 'https://wa.me/5582987589003?text=' + encodeURIComponent(message)
  link.target = '_blank'
  link.rel = 'noopener'
  link.textContent = 'Pagar pelo WhatsApp'
  link.className = 'primary'
  return link
}

function watchOrders({db,firestore}, uid, render, fail) {
  const orders = firestore.collection(db,'orders')
  const query = uid ? firestore.query(orders,firestore.where('uid','==',uid)) : orders
  return firestore.onSnapshot(query,{includeMetadataChanges:true},snapshot => {
    if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return
    const rows = snapshot.docs.map(doc => ({...doc.data(),id:doc.id}))
    rows.sort((a,b) => b.createdAt.toMillis() - a.createdAt.toMillis())
    render(rows)
  },fail)
}
