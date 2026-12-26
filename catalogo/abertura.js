function renderStoreInfo() {
  const info = $('#shopInfo')
  if (!info) return
  const config = deliverySettings ?? defaultDelivery
  info.innerHTML = `<p class="currentStatus"></p><strong>Atendimento</strong>
    <div class="weekInfo"></div><p class="note"></p>
    <strong>Prazo de produção e entrega</strong><p class="lead"></p>
    <strong>Retirada grátis</strong><p class="pickup"></p>`
  info.querySelector('.currentStatus').textContent = storeHours(settings).label
  const week = info.querySelector('.weekInfo')
  if (settings.autoHours && settings.week) {
    for (const [index,day] of settings.week.entries()) {
      const row = document.createElement('div')
      const label = document.createElement('span')
      label.textContent = dayLabel(day)
      row.append(weekDays[index],label)
      week.append(row)
    }
    week.append('Horário de Brasília')
  }
  info.querySelector('.note').textContent = settings.schedule || (settings.autoHours ? '' : 'Consulte pelo WhatsApp')
  info.querySelector('.lead').textContent = settings.leadTime || 'A combinar com a Joya'
  const pickup = info.querySelector('.pickup')
  pickup.textContent = config.pickupAddress || 'Local a combinar com a Joya'
  pickupActions(pickup,config.pickupAddress)
}

function checkoutHours(button) {
  const state = storeHours(settings)
  button.disabled = !state.open
  button.textContent = state.open ? 'Confirmar pedido' : state.label
}

function refreshHours() {
  if (!ready) return
  const state = storeHours(settings)
  const availability = $('#availability')
  availability.classList.toggle('paused',!state.open)
  availability.textContent = state.label
  if (!modal.open) return
  const info = $('#shopInfo .currentStatus')
  if (info) info.textContent = state.label
  if ($('#totals')) totals()
  const button = $('#confirmOrder')
  if (button && !button.form.dataset.saving) checkoutHours(button)
}

function scheduleRefresh() {
  refreshHours()
  setTimeout(scheduleRefresh,60000 - Date.now()%60000 + 40)
}
document.addEventListener('visibilitychange',refreshHours)
window.addEventListener('pageshow',refreshHours)
scheduleRefresh()
