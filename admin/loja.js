function setupStore(current,persist,refresh,orders) {
  const buttons = Array.from(el('tabs').children)
  const coupons = setupCoupons(current,persist,refresh)
  function navigate(id) {
    el('feedback').textContent = ''
    for (const button of buttons) {
      const active = button.dataset.page === id
      button.setAttribute('aria-pressed',active)
      el(button.dataset.page).hidden = !active
    }
    orders?.(id === 'orders')
    if (id === 'discounts') coupons()
  }
  for (const button of buttons) button.onclick = () => navigate(button.dataset.page)
  navigate('editor')

  let reset = false
  let previewURL
  function preview(url) {
    if (previewURL) URL.revokeObjectURL(previewURL)
    previewURL = url?.startsWith('blob:') ? url : null
    el('coverPreview').src = url || '../capa.webp'
    el('resetCover').hidden = !url
  }
  el('cover').onchange = () => {
    if (!el('cover').files.length) return
    reset = false
    preview(URL.createObjectURL(el('cover').files[0]))
  }
  el('resetCover').onclick = () => {
    el('cover').value = ''
    reset = true
    preview()
    el('cover').dispatchEvent(new Event('input',{bubbles:true}))
  }
  function previewPickup() {
    const preview = el('pickupPreview')
    preview.replaceChildren()
    const address = el('pickupAddress').value.trim()
    pickupActions(preview,address,address === current().delivery?.pickupAddress)
  }
  el('pickupAddress').oninput = previewPickup
  const pages = {
    hours:{
      keys:['schedule','leadTime','paused','week','autoHours'],
      fill:loadHours,
      save:saveHours
    },
    shipping:{
      keys:['delivery'],
      fill(data) {
        const delivery = data.delivery ?? defaultDelivery
        el('deliveryFee').value = (delivery.fee / 100).toFixed(2).replace('.',',')
        el('pickupAddress').value = delivery.pickupAddress
        previewPickup()
      },
      save(next) {
        const fee = readPrice(el('deliveryFee'),true)
        if (fee == null) throw Error('price')
        next.delivery = {fee,pickupAddress:el('pickupAddress').value.trim()}
      }
    },
    windowShop:{
      keys:['categories','featured','banner'],
      fill(data) {
        el('groups').value = data.categories.slice(1).join('\n')
        el('featured').replaceChildren(...data.categories.slice(1).map(name => new Option(name,name)))
        el('featured').value = data.categories[data.featured] || data.categories[1]
        el('cover').value = ''
        reset = false
        preview()
        if (data.banner) getPhoto(data.banner).then(url => {
          if (data.banner === current().banner && !reset && !el('cover').files.length) preview(url)
        }).catch(() => { el('resetCover').hidden = false })
      },
      async save(next,change) {
        const previous = next.categories
        const groups = readGroups()
        next.categories = ['Todos',...groups]
        if (!groups.length || new Set(next.categories).size !== groups.length + 1) throw Error('groups')
        next.featured = next.categories.indexOf(el('featured').value)
        for (const p of next.products) p.category = next.categories.indexOf(previous[p.category])
        if (next.featured < 1 || next.products.some(p => p.category < 1)) throw Error('used')
        const file = el('cover').files[0]
        if (!file && !reset) return
        change.previous = next.banner
        change.visible = true
        change.url = file ? await compress(file,true).catch(() => {throw Error('photo')}) : null
        change.id = next.banner = file ? crypto.randomUUID() : null
      }
    }
  }
  function readGroups() {
    return el('groups').value.split('\n').map(s => s.trim()).filter(Boolean)
  }
  el('groups').onchange = () => {
    const selected = el('featured').value
    const groups = readGroups()
    el('featured').replaceChildren(...groups.map(name => new Option(name,name)))
    if (groups.includes(selected)) el('featured').value = selected
  }
  const loaders = Object.entries(pages).map(([id,page]) => {
    const form = el(id).querySelector('form')
    const warning = form.querySelector('[role=alert]')
    const signature = () => JSON.stringify(page.keys.map(key => current()[key]))
    let loaded
    function load() {
      page.fill(current())
      loaded = signature()
      delete form.dataset.editing
      warning.textContent = ''
    }
    delete form.dataset.editing
    form.querySelector('.discard').onclick = load
    form.oninput = form.onchange = () => {
      form.dataset.editing = 'true'
      el('feedback').textContent = ''
    }
    form.onsubmit = async event => {
      event.preventDefault()
      const base = current()
      const next = structuredClone(base)
      const change = {base}
      const fields = form.querySelector('fieldset')
      fields.disabled = true
      form.dataset.editing = 'true'
      warning.textContent = ''
      try {
        if (loaded !== signature()) throw Error('conflict')
        await page.save(next,change)
        const saved = await persist(next,change)
        if (change.url) images.set(change.id,Promise.resolve(change.url))
        delete form.dataset.editing
        refresh(saved || next)
        el('feedback').textContent = 'Alterações salvas.'
      } catch (error) {
        const messages = {
          noDay:'Escolha pelo menos um dia de atendimento ou use a pausa manual.',
          conflict:'Houve outra edição. Descarte as alterações para ver a versão atual.',
          groups:'Informe pelo menos uma categoria e evite repetições.',
          used:'Mantenha as categorias dos produtos e escolha a categoria do banner.',
          price:'Informe uma taxa como 5,00 ou 0,00.',
          photo:'Confira se a imagem está em JPEG, PNG ou WebP e tente novamente.'
        }
        const day = /^day([0-6])$/.exec(error.message)
        warning.textContent = day ? weekDays[day[1]] + ' · Confira os horários. Evite períodos iguais ou sobrepostos.' : messages[error.message] || 'Não foi possível salvar. Confira a conexão.'
      } finally {
        fields.disabled = false
      }
    }
    return () => { if (!form.dataset.editing) load() }
  })
  return () => {
    const {paused,week,autoHours,schedule} = current()
    publishedHours = {paused,week,autoHours,schedule}
    adminClock()
    loaders.forEach(load => load())
    coupons()
  }
}
