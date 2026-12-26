function loadStoreOptions(data,product) {
  const delivery = data.delivery ?? defaultDelivery
  el('deliveryFee').value = (delivery.fee / 100).toFixed(2).replace('.',',')
  el('pickupAddress').value = delivery.pickupAddress
  el('highlight').checked = !!product?.highlight
  el('badge').value = product?.badge || ''
  el('paused').checked = !!data.paused
  el('schedule').value = data.schedule || ''
  el('leadTime').value = data.leadTime || ''
  el('coupons').value = (data.coupons || []).map(c => c.code + ' ' + c.percent).join('\n')
}

function saveStoreOptions(next) {
  next.paused = el('paused').checked
  next.schedule = el('schedule').value.trim()
  next.leadTime = el('leadTime').value.trim()
  next.coupons = []
  for (const line of el('coupons').value.toUpperCase().split('\n')) {
    if (!line.trim()) continue
    const values = /^([A-Z0-9]{3,24})\s+([1-9]\d?|100)%?$/.exec(line.trim())
    if (!values || next.coupons.length >= 40 || next.coupons.some(c => c.code === values[1])) throw Error('coupons')
    next.coupons.push({code:values[1],percent:Number(values[2])})
  }
}

function syncCoupons(tx,ref,previous,current) {
  for (const {code} of previous) {
    if (!current.some(c => c.code === code)) tx.delete(ref('coupons/' + code))
  }
  for (const {code,percent} of current) {
    if (!previous.some(c => c.code === code && c.percent === percent)) tx.set(ref('coupons/' + code),{percent})
  }
}
