function pickupActions(container,address) {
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
  container.append(actions)
}
