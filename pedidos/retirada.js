function pickupMap() {
  const map = document.createElement('iframe')
  map.title = 'Local de retirada da Joya Criativos no Google Maps'
  map.loading = 'lazy'
  map.allowFullscreen = true
  map.referrerPolicy = 'strict-origin-when-cross-origin'
  map.width = '600'
  map.height = '450'
  map.src = 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3934.819034300122!2d-35.78285251538853!3d-9.524446666212473!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x701379e7a242ddb%3A0x43468ff5dbe78923!2sjoya%20criativos!5e0!3m2!1spt-BR!2sbr!4v1798309771751!5m2!1spt-BR!2sbr'
  return map
}

function pickupActions(container,address,showMap = true) {
  if (!address?.trim()) return
  const actions = document.createElement('span')
  actions.className = 'pickupActions'
  const encoded = encodeURIComponent(address)
  function link(label,path) {
    const a = document.createElement('a')
    a.href = 'https://www.google.com/maps/' + path + encoded
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    a.textContent = label
    return a
  }
  const copy = document.createElement('button')
  copy.type = 'button'
  copy.textContent = 'Copiar endereço'
  const feedback = document.createElement('span')
  feedback.setAttribute('role','status')
  feedback.textContent = 'Para guardar o local, abra o Google Maps e toque em Salvar.'
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(address)
      feedback.textContent = 'Endereço copiado.'
    } catch {
      feedback.textContent = 'Selecione o endereço e toque em Copiar.'
      const text = document.createElement('span')
      text.textContent = address
      feedback.append(text)
      const range = document.createRange()
      range.selectNodeContents(text)
      const selection = window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
    }
  }
  actions.append(link('Traçar rota','dir/?api=1&destination='),copy,
    link('Abrir no Google Maps','search/?api=1&query='),feedback)
  if (showMap) actions.append(pickupMap())
  container.append(actions)
}
