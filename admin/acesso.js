function mergeCatalog(latest, next, {base, productId}) {
  const same = (a,b) => JSON.stringify(a) === JSON.stringify(b)
  if (same(base,latest)) return next
  if (!productId || !same(base.categories,latest.categories)) throw Error('conflict')
  const matches = product => product.id === productId
  const original = base.products.find(matches)
  const current = latest.products.find(matches)
  const edited = next.products.find(matches)
  if (same(current,edited)) return latest
  if (!same(current,original)) throw Error('conflict')
  const merged = structuredClone(latest)
  const index = merged.products.findIndex(matches)
  if (!edited) merged.products.splice(index,1)
  else if (index < 0) merged.products.unshift(edited)
  else merged.products[index] = edited
  return merged
}

async function access() {
  const [{instance,db,ref,firestore},authSdk] = await Promise.all([
    connection, import(sdk + 'firebase-auth.js')
  ])
  const auth = authSdk.getAuth(instance)
  const catalog = ref('private/catalog')
  const status = document.querySelector('#status')
  const login = document.querySelector('#signin')
  login.disabled = false
  login.onclick = async () => {
    login.disabled = true
    try {
      await authSdk.signInWithPopup(auth, new authSdk.GoogleAuthProvider())
    } catch (error) {
      status.textContent = 'Login interrompido. Permita a janela do Google e tente novamente.'
    } finally {
      login.disabled = false
    }
  }
  document.querySelector('#logout').onclick = () => authSdk.signOut(auth)
  let unsubscribe
  authSdk.onAuthStateChanged(auth, user => {
    unsubscribe?.()
    closeOrders()
    document.querySelector('#logout').hidden = !user
    document.querySelector('#login').hidden = Boolean(user)
    document.querySelector('#editor').hidden = true
    document.querySelector('#sheet').close()
    status.textContent = ''
    if (!user) return
    status.textContent = 'Verificando acesso…'
    let refresh
    let revision = -1
    let latest
    async function persist(next,change) {
      const saved = await firestore.runTransaction(db, async tx => {
        const current = (await tx.get(catalog)).data()
        const before = JSON.parse(current.json)
        const data = mergeCatalog(before,next,change)
        const {delivery = defaultDelivery,coupons = [],...visible} = data
        syncCoupons(tx,ref,before.coupons || [],coupons)
        visible.products = data.products.filter(p => p.active)
        const version = current.revision + 1
        tx.set(catalog, {revision:version,json:JSON.stringify(data)})
        tx.set(ref('shop/catalog'), {revision:version,delivery,paused:!!data.paused,json:JSON.stringify(visible)})
        if (change.previous && change.previous !== change.id) {
          tx.delete(ref('images/' + change.previous))
        }
        if (change.url) {
          tx.set(ref('images/' + change.id), {url:change.url,visible:change.visible})
        } else if (change.id) {
          tx.update(ref('images/' + change.id), {visible:change.visible})
        }
        return {version,data}
      })
      if (saved.version > revision) {
        revision = saved.version
        latest = saved.data
      }
      return latest
    }
    unsubscribe = firestore.onSnapshot(catalog,{includeMetadataChanges:true},snapshot => {
      if (auth.currentUser !== user || snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return
      const data = snapshot.data()
      if (data.revision <= revision) return
      revision = data.revision
      latest = JSON.parse(data.json)
      if (refresh) return refresh(latest)
      setupOrders({ref,db,firestore})
      status.textContent = ''
      refresh = startEditor(latest,persist)
    }, error => {
      if (auth.currentUser !== user) return
      closeOrders()
      document.querySelector('#editor').hidden = true
      document.querySelector('#sheet').close()
      status.textContent = error.code === 'permission-denied'
        ? 'Conta sem acesso. Saia e escolha uma conta autorizada.'
        : 'Falha ao carregar o catálogo. Confira a conexão e recarregue.'
    })
  })
}
if (connection) access().catch(() => {
  document.querySelector('#status').textContent = 'Confira a conexão e recarregue o painel.'
})
