function couponDocument({percent,id,start,end,once}) {
  return id ? {percent,id,start,end,once} : {percent}
}

function syncCoupons(tx,ref,previous,current) {
  for (const {code} of previous) {
    if (!current.some(c => c.code === code)) tx.delete(ref('coupons/' + code))
  }
  for (const coupon of current) {
    const old = previous.find(c => c.code === coupon.code)
    if (JSON.stringify(old) !== JSON.stringify(coupon)) tx.set(ref('coupons/' + coupon.code),couponDocument(coupon))
  }
}

// O painel usa Brasília (UTC−03) mesmo em aparelhos com outro fuso.
function dateInput(ms) {
  return ms ? new Date(ms - 3*3600000).toISOString().slice(0,16) : ''
}
function readDate(id) {
  return el(id).value ? Date.parse(el(id).value + '-03:00') : 0
}
function displayDate(ms) {
  const [date,time] = dateInput(ms).split('T')
  return date.split('-').reverse().join('/') + ' às ' + time
}
function couponState(coupon) {
  if (Number(coupon.start) && Date.now() < coupon.start) return 'Agendado'
  if (Number(coupon.end) && Date.now() >= coupon.end) return 'Encerrado'
  return 'Ativo'
}

function setupCoupons(current,persist,refresh) {
  const form = el('couponForm')
  const fields = form.querySelector('fieldset')
  const warning = form.querySelector('[role=alert]')
  const list = el('couponList')
  let original
  let saving = false
  const coupons = () => current().coupons || []
  function close() {
    form.hidden = true
    delete form.dataset.editing
    el('newCoupon').hidden = false
    list.hidden = false
    original = null
  }
  function edit(item) {
    original = item
    form.reset()
    form.hidden = false
    form.dataset.editing = 'true'
    el('newCoupon').hidden = list.hidden = true
    form.querySelector('h3').textContent = item ? 'Editar cupom' : 'Novo cupom'
    el('code').value = item?.code || ''
    el('percent').value = item?.percent || ''
    el('start').value = dateInput(item?.start)
    el('end').value = dateInput(item?.end)
    el('once').checked = !!item?.once
    warning.textContent = el('feedback').textContent = ''
  }
  async function save(old,item,alert) {
    if (saving) return
    const base = current()
    const next = structuredClone(base)
    next.coupons ||= []
    const index = old ? next.coupons.findIndex(c => c.code === old.code) : -1
    if (old && JSON.stringify(next.coupons[index]) !== JSON.stringify(old)) {
      alert.textContent = 'Este cupom mudou em outro aparelho. Cancele e abra a versão atual.'
      return
    }
    if (item && next.coupons.some((c,i) => i !== index && c.code === item.code)) {
      alert.textContent = 'Este código já existe.'
      return
    }
    if (!item) next.coupons.splice(index,1)
    else if (old) next.coupons[index] = item
    else next.coupons.unshift(item)
    saving = true
    fields.disabled = el('newCoupon').disabled = true
    list.inert = true
    alert.textContent = 'Salvando…'
    try {
      const updated = await persist(next,{base})
      close()
      refresh(updated || next)
      el('feedback').textContent = item ? 'Cupom salvo.' : 'Cupom excluído.'
    } catch (error) {
      alert.textContent = error.message === 'conflict' ? 'A loja mudou em outro aparelho. Confira os dados e tente novamente.' :
        'Não foi possível salvar. Confira sua conexão.'
    } finally {
      saving = false
      fields.disabled = el('newCoupon').disabled = list.inert = false
    }
  }
  form.onsubmit = event => {
    event.preventDefault()
    const code = el('code').value.trim().toUpperCase()
    const percent = Number(el('percent').value)
    const start = readDate('start')
    const end = readDate('end')
    if (!/^[A-Z0-9]{3,24}$/.test(code)) return warning.textContent = 'Use de 3 a 24 letras sem acento ou números.'
    if (!Number.isInteger(percent) || percent < 1 || percent > 100) return warning.textContent = 'Use de 1 a 100%.'
    if (!Number.isFinite(start) || !Number.isFinite(end) || (end && start && end <= start)) {
      return warning.textContent = 'O fim da validade deve ser depois do início.'
    }
    save(original,{code,percent,start,end,once:el('once').checked,id:original?.id || crypto.randomUUID()},warning)
  }
  el('newCoupon').onclick = () => edit(null)
  form.querySelector('.discard').onclick = close
  close()
  function render() {
    list.replaceChildren()
    if (!coupons().length) list.innerHTML = '<p>Nenhum cupom cadastrado. Use “Novo cupom” para oferecer um desconto.</p>'
    for (const item of coupons()) {
      const row = document.createElement('div')
      row.className = 'coupon'
      row.innerHTML = `<div class="couponTitle"><strong></strong><span></span></div>
        <p></p><p></p><div class="actions"><button>Editar</button><button>Excluir</button></div>`
      row.querySelector('strong').textContent = item.code + ' · ' + item.percent + '%'
      const badge = row.querySelector('span')
      badge.dataset.start = item.start || 0
      badge.dataset.end = item.end || 0
      badge.dataset.state = badge.textContent = couponState(item)
      const lines = row.querySelectorAll('p')
      lines[0].textContent = [item.start ? 'De ' + displayDate(item.start) : '',item.end ? 'Até ' + displayDate(item.end) : 'Sem data final'].filter(Boolean).join('\n')
      lines[1].textContent = item.once ? 'Uma vez por usuário' : 'Usos ilimitados'
      const [change,remove] = row.querySelectorAll('button')
      change.setAttribute('aria-label','Editar ' + item.code)
      remove.setAttribute('aria-label','Excluir ' + item.code)
      change.onclick = () => { edit(item); form.scrollIntoView({block:'nearest'}) }
      remove.onclick = () => {
        lines[1].textContent = 'Excluir este cupom? Os pedidos anteriores serão preservados.'
        change.textContent = 'Cancelar'
        remove.textContent = 'Confirmar exclusão'
        change.removeAttribute('aria-label')
        remove.removeAttribute('aria-label')
        change.onclick = render
        remove.onclick = () => save(item,null,lines[1])
      }
      list.append(row)
    }
  }
  return render
}

function updateCouponStates() {
  if (document.hidden || el('panel').hidden || el('discounts').hidden) return
  for (const badge of document.querySelectorAll('#couponList [data-state]')) {
    const status = couponState(badge.dataset)
    if (status !== badge.dataset.state) badge.dataset.state = badge.textContent = status
  }
}
setInterval(updateCouponStates,15000)
document.addEventListener('visibilitychange',updateCouponStates)
