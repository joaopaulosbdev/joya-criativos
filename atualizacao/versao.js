(() => {
  const current = new URL(document.currentScript.src).searchParams.get('v')
  let checking = false
  let pending = false

  function busy() {
    return document.querySelector('dialog[open], #login:not([hidden]) #signin:disabled, #orders:not([hidden]) .order[open]') ||
      document.querySelector('#history form:has(input:disabled), #history form[data-editing], #panel:not([hidden]) form[data-editing]') ||
      document.activeElement?.matches('input, textarea, select')
  }

  async function checkVersion() {
    if (checking || document.hidden || !navigator.onLine) return
    checking = true
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(),10000)
    try {
      const response = await fetch('/versao.json',{cache:'no-store',signal:controller.signal})
      if (!response.ok) return
      const {version} = await response.json()
      pending = /^[a-f0-9]{12}$/.test(version) && version !== current
      if (pending && !document.hidden && !busy()) location.reload()
    } catch {
      // Uma falha de conexão pode esperar a próxima verificação.
    } finally {
      clearTimeout(timer)
      checking = false
    }
  }

  function resume() {
    if (pending && !busy()) checkVersion()
  }

  setInterval(checkVersion,60000)
  document.addEventListener('visibilitychange',checkVersion)
  window.addEventListener('online',checkVersion)
  window.addEventListener('pageshow',event => {
    if (event.persisted) checkVersion()
  })
  document.addEventListener('close',resume,true)
  document.addEventListener('toggle',resume,true)
  document.addEventListener('focusout',() => setTimeout(resume,0))
})()
