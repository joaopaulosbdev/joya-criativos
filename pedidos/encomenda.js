async function placeOrder(firebase,sessionUser,details,summary,shipping) {
  if (!firebase) throw Error('session')
  const {auth,api,db,firestore,ref} = firebase
  if (sessionUser !== auth.currentUser) throw Error('session')
  const user = sessionUser || (await api.signInAnonymously(auth)).user
  const profile = ref('customers/' + user.uid)
  const order = firestore.doc(firestore.collection(db,'orders'))
  let singleUse = false
  await firestore.runTransaction(db,async tx => {
    const latest = (await tx.get(ref('shop/catalog'))).data()
    if (latest.paused) throw Error('paused')
    if (!storeHours(latest).open) throw Error('closed')
    const config = latest.delivery ?? defaultDelivery
    const expected = shippingFor(shipping.method,details.address?.district,config)
    if (expected.fee !== shipping.fee || expected.pickupAddress !== shipping.pickupAddress) throw Error('unavailable')
    const current = cartSummary(JSON.parse(latest.json).products)
    if (current.summary !== summary || current.subtotal !== shipping.subtotal) throw Error('unavailable')
    const promo = shipping.coupon ? (await tx.get(ref('coupons/' + shipping.coupon.code))).data() : null
    if (shipping.coupon && (couponIssue(promo) || promo.percent !== shipping.coupon.percent)) throw Error('coupon')
    singleUse = !!promo?.once
    if (shipping.method === 'pickup') {
      const saved = await tx.get(profile)
      tx.set(profile,{...details,address:saved.data()?.address || ''})
    } else {
      tx.set(profile,details)
    }
    if (singleUse) tx.set(ref('couponUses/' + promo.id + '/phones/' + details.phone),{orderId:order.id})
    tx.set(order,{
      uid:user.uid,customer:details,summary,...shipping,status:stages[0],createdAt:firestore.serverTimestamp()
    })
  }).catch(error => {
    if (singleUse && error.code === 'permission-denied') throw Error('singleUse')
    throw error
  })
  cart.length = 0
  estimateChoice = null
  updateEstimate()
  updateCart()
  if (user === auth.currentUser) receipt({id:order.id,summary,...shipping},user.isAnonymous)
}

function guestCheckout(firebase) {
  const initial = firebase?.auth.currentUser
  deliveryForm({},true,(details,summary,shipping) => {
    const user = firebase?.auth.currentUser
    if (user !== initial && !user?.isAnonymous) throw Error('session')
    return placeOrder(firebase,user,details,summary,shipping)
  })
  const form = accountView.querySelector('form.delivery')
  if (!form) return
  form.insertAdjacentHTML('afterbegin',`<div class="guest"><strong>Comprar sem senha</strong>
    <button type="button">Já tenho senha</button></div>`)
  form.querySelector('.guest button').onclick = () => phoneLogin(async (details,password,register) => {
    await authenticate(firebase,details,password,register)
    if (accountView.open) openAccount(true)
  },false,form.elements.phone.value)
}
