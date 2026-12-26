let publishedHours
function adminClock() {
  if (publishedHours && !document.hidden && !el('panel').hidden) {
    el('currentHours').textContent = 'Agora · ' + storeHours(publishedHours).label
  }
}
document.addEventListener('visibilitychange',adminClock)
setInterval(adminClock,15000)

function buildWeek() {
  el('week').replaceChildren()
  weekDays.forEach((name,index) => {
    const row = document.createElement('div')
    row.className = 'day'
    row.setAttribute('role','group')
    row.setAttribute('aria-label',name)
    row.innerHTML = `<label class="dayMode">${name}
      <select><option value="off">Fechada</option><option value="single">1 período</option>
        <option value="split">2 períodos</option><option value="all">24 horas</option></select>
      </label>
      <div class="shift"><label>Abre<input type="time" value="09:00" required></label>
      <label>Fecha<input type="time" value="18:00" required></label></div>
      <div class="shift"><label>Reabre<input type="time" value="13:00" required></label>
      <label>Fecha<input type="time" value="18:00" required></label></div>
      <span class="overnight"></span>`
    const select = row.querySelector('select')
    const inputs = row.querySelectorAll('input')
    const shifts = row.querySelectorAll('.shift')
    function update() {
      const split = select.value === 'split'
      shifts[0].hidden = !split && select.value !== 'single'
      shifts[1].hidden = !split
      for (const field of inputs) field.disabled = field.closest('.shift').hidden
      const end = inputs[split ? 3 : 1].value
      row.querySelector('span').textContent = !shifts[0].hidden && end && end < inputs[split ? 2 : 0].value ?
        'Fecha no dia seguinte.' : ''
    }
    select.onchange = () => {
      if (select.value === 'split' && inputs[1].value === '18:00' && inputs[2].value === '13:00') inputs[1].value = '12:00'
      update()
    }
    row.oninput = update
    row.setDay = day => {
      select.value = !day.close ? 'off' : day.until ? 'split' : day.open === 0 && day.close === 1440 ? 'all' : 'single'
      if (select.value === 'single' || select.value === 'split') {
        inputs[0].value = timeLabel(day.open)
        inputs[1].value = timeLabel(day.close)
      }
      if (day.until) {
        inputs[2].value = timeLabel(day.reopen)
        inputs[3].value = timeLabel(day.until)
      }
      update()
    }
    row.readDay = () => {
      if (select.value === 'off') return {...closedDay}
      if (select.value === 'all') return {...closedDay,close:1440}
      const [open,close,reopen,until] = Array.from(inputs,input=>input.valueAsNumber/60000)
      const split = select.value === 'split'
      if (!Number.isFinite(open+close) || open===close ||
        (split && (!Number.isFinite(reopen+until) || close<=open || reopen<close || until===reopen))) {
        throw Error('day' + index)
      }
      return {open,close:close < open ? close+1440 : close,reopen:split ? reopen : 0,
        until:split ? (until<reopen ? until+1440 : until) : 0}
    }
    el('week').append(row)
  })
  el('autoHours').onchange = toggleWeek
}

function toggleWeek() {
  el('week').hidden = el('week').disabled = !el('autoHours').checked
}

function loadHours(data) {
  el('paused').checked = !!data.paused
  el('schedule').value = data.schedule || ''
  el('leadTime').value = data.leadTime || ''
  el('autoHours').checked = !!data.autoHours
  buildWeek()
  Array.from(el('week').children).forEach((row,i)=>row.setDay(data.week?.[i] || closedDay))
  toggleWeek()
}

function saveHours(next) {
  next.paused = el('paused').checked
  next.schedule = el('schedule').value.trim()
  next.leadTime = el('leadTime').value.trim()
  next.autoHours = el('autoHours').checked
  if (next.autoHours) {
    next.week = Array.from(el('week').children,row=>row.readDay())
    if (!next.week.some(day=>day.close)) throw Error('noDay')
    next.week.forEach((day,i)=>{
      const previous = next.week[(i+6)%7]
      if (day.close && (previous.until || previous.close) > 1440+day.open) throw Error('day'+i)
    })
  }
}
