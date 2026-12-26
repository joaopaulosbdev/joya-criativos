const el = id => document.getElementById(id)
const form = document.querySelector('form')
const fields = document.querySelector('fieldset')
const money = value => (value / 100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})

function readPrice(input,allowZero = false) {
  const text = input.value.trim()
  if (!text) return null
  if (!/^\d{1,7}([.,]\d{1,2})?$/.test(text)) throw Error('price')
  const cents = Math.round(Number(text.replace(',','.')) * 100)
  if (!allowZero && cents < 1) throw Error('price')
  return cents
}

async function compress(file, banner) {
  const bitmap = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  let scale = Math.min(1,(banner ? 1440 : 900) / Math.max(bitmap.width,bitmap.height))
  for (let attempt = 0; attempt < 6; attempt++) {
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height)
    const url = canvas.toDataURL('image/webp',0.8)
    if (!url.startsWith('data:image/webp;base64,UklGR')) {
      bitmap.close()
      throw Error('webp')
    }
    if (url.length < (banner ? 320000 : 155000)) {
      bitmap.close()
      return url
    }
    scale *= 0.75
  }
  bitmap.close()
  throw Error('photo')
}

function startEditor(data, persist) {
  el('login').hidden = true
  el('editor').hidden = false
  const sheet = el('sheet')
  let current, settings, previous, remove, base
  function list() {
    const query = el('find').value.toLowerCase().trim()
    const rows = data.products.filter(p => normalize([p.name,...p.themes || []].join(' ')).includes(normalize(query)))
    el('list').replaceChildren()
    for (const product of rows) {
      const button = document.createElement('button')
      const title = document.createElement('span')
      title.textContent = product.name
      const info = document.createElement('small')
      const price = product.sale || product.price
      info.textContent = (product.active ? data.categories[product.category] : 'Pausado') +
        ' · ' + (price ? money(price) : 'A combinar')
      if (product.themes?.length) info.textContent += ' · ' + product.themes.join(', ')
      title.append(info)
      if (product.image) {
        const img = new Image()
        img.alt = ''
        button.append(img)
        getPhoto(product.image).then(url => img.src = url).catch(() => img.remove())
      }
      button.append(title)
      button.onclick = () => edit(product)
      el('list').append(button)
    }
    if (!rows.length) el('list').innerHTML = '<p>Nenhum produto encontrado.</p>'
  }
  function edit(product, options = false) {
    base = data
    current = product
    settings = options
    remove = false
    form.reset()
    el('error').textContent = ''
    el('details').hidden = options
    el('options').hidden = !options
    el('name').required = !options
    el('heading').textContent = options ? 'Configurações da loja' : product ? 'Editar produto' : 'Novo produto'
    loadStoreOptions(data,product)
    el('deliveryFee').required = options
    el('save').textContent = options ? 'Salvar alterações' : 'Salvar produto'
    el('deleteProduct').hidden = !product
    el('photoTitle').textContent = options ? 'Trocar banner' : 'Escolher foto'
    el('groups').value = data.categories.slice(1).join('\n')
    for (const id of ['category','featured']) {
      el(id).replaceChildren(...data.categories.slice(1).map((name,i) => new Option(name,i+1)))
    }
    el('featured').value = data.featured
    el('name').value = product?.name || ''
    el('description').value = product?.description || ''
    el('category').value = product?.category || 1
    if (!options) editThemes(product,data.products)
    el('active').checked = product?.active ?? true
    el('customizable').checked = product ? product.customizable !== false : false
    for (const key of ['price','sale']) {
      el(key).value = product?.[key] ? (product[key]/100).toFixed(2).replace('.',',') : ''
    }
    previous = options ? data.banner : product?.image
    el('remove').hidden = !previous
    el('preview').hidden = true
    if (previous) getPhoto(previous).then(url => {
      if (current === product && settings === options && !remove && !el('photo').files.length) preview(url)
    }).catch(() => {})
    sheet.showModal()
    sheet.scrollTop = 0
  }
  function preview(url) {
    el('preview').src = url
    el('preview').hidden = false
    el('remove').hidden = false
  }
  el('photo').onchange = () => {
    if (el('photo').files.length) preview(URL.createObjectURL(el('photo').files[0]))
  }
  el('remove').onclick = () => {
    remove = true
    el('photo').value = ''
    el('preview').hidden = el('remove').hidden = true
  }
  el('new').onclick = () => edit(null)
  el('settings').onclick = () => edit(null,true)
  el('find').oninput = list
  el('close').onclick = () => sheet.close()
  sheet.oncancel = event => { if (fields.disabled) event.preventDefault() }
  form.onsubmit = async event => {
    event.preventDefault()
    const deleting = event.submitter === el('deleteProduct')
    if (deleting && (!current || !confirm('Excluir “' + current.name + '” e sua foto? Os pedidos anteriores serão preservados.'))) return
    fields.disabled = el('close').disabled = true
    el('error').textContent = ''
    const next = structuredClone(base)
    let productId = current?.id
    try {
      const file = !deleting && el('photo').files[0]
      const url = file ? await compress(file,settings).catch(error => {
        throw Error(error.message === 'webp' ? 'webp' : 'photo')
      }) : null
      const image = url ? crypto.randomUUID() : remove || deleting ? null : previous || null
      let visible = true
      if (deleting) {
        next.products.splice(base.products.indexOf(current),1)
      } else if (settings) {
        saveStoreOptions(next)
        const fee = readPrice(el('deliveryFee'),true)
        if (fee == null) throw Error('price')
        next.delivery = {fee,pickupAddress:el('pickupAddress').value.trim()}
        const groups = el('groups').value.split('\n').map(s => s.trim()).filter(Boolean)
        next.categories = ['Todos',...groups]
        if (!groups.length || new Set(next.categories).size !== groups.length + 1) throw Error('groups')
        const index = id => next.categories.indexOf(base.categories[id])
        next.featured = index(Number(el('featured').value))
        for (const p of next.products) p.category = index(p.category)
        if (next.featured < 1 || next.products.some(p => p.category < 1)) throw Error('used')
        next.banner = image
      } else {
        const price = readPrice(el('price'))
        const sale = readPrice(el('sale'))
        if (sale && sale >= price) throw Error('sale')
        const name = el('name').value.trim()
        if (!name) throw Error('name')
        visible = el('active').checked
        const product = {id:current?.id || crypto.randomUUID(),name,description:el('description').value.trim(),
          highlight:el('highlight').checked,badge:el('badge').value,
          themes:uniqueThemes(el('productThemes').value.split(',')),
          category:Number(el('category').value),price,sale,image,active:visible,customizable:el('customizable').checked}
        productId = product.id
        if (current) next.products[base.products.indexOf(current)] = product
        else next.products.unshift(product)
      }
      const saved = await persist(next,{previous,id:image,url,visible,base,productId})
      if (url) images.set(image,Promise.resolve(url))
      data = saved || next
      el('find').value = ''
      list()
      sheet.close()
      el('status').textContent = deleting ? 'Produto excluído.' : 'Alterações salvas.'
    } catch (error) {
      const messages = {
        coupons:'Use até 40 códigos diferentes de 3 a 24 letras ou números, com um percentual inteiro de 1 a 100.',
        name:'Informe o nome.', price:'Use valores positivos como 29,90.',
        sale:'Informe um preço normal maior que o promocional.',
        groups:'Inclua categorias sem repetições.', used:'Mantenha as categorias usadas por produtos ou pelo banner.',
        photo:'Escolha outra foto em JPEG, PNG ou WebP.',
        webp:'Este navegador não gerou WebP. Use outro navegador atualizado para enviar a foto.',
        conflict:'Este cadastro mudou em outro aparelho. Feche e abra a edição novamente para ver a versão atual.'
      }
      el('error').textContent = messages[error.message] || 'Não foi possível salvar. Verifique a conexão e tente novamente.'
    } finally {
      fields.disabled = el('close').disabled = false
    }
  }
  list()
  return latest => {
    data = latest
    list()
  }
}
