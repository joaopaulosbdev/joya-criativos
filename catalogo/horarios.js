const weekDays = ['Segunda-feira','Terça-feira','Quarta-feira','Quinta-feira','Sexta-feira','Sábado','Domingo']
const closedDay = {open:0,close:0,reopen:0,until:0}

function timeLabel(minutes) {
  const hour = Math.floor(minutes / 60) % 24
  return String(hour).padStart(2,'0') + ':' + String(minutes % 60).padStart(2,'0')
}

function periods(day) {
  return [[day.open,day.close],[day.reopen,day.until]].filter(([start,end])=>end>start)
}

function dayLabel(day) {
  if (day.open === 0 && day.close === 1440) return '24 horas'
  return periods(day).map(([start,end]) => timeLabel(start) + ' – ' + timeLabel(end) +
    (end > 1440 ? ' (+1 dia)' : '')).join(' e ') || 'Fechada'
}

function storeHours(store,now = Date.now()) {
  if (store.paused) return {open:false,label:['Pedidos pausados',store.schedule].filter(Boolean).join(' · ')}
  if (!store.autoHours || !store.week) return {open:true,label:'Recebendo pedidos'}
  // Brasília (UTC−03). O fechamento após meia-noite usa minutos acima de 1440.
  const local = new Date(now - 3 * 3600000)
  const today = (local.getUTCDay()+6)%7
  const minute = local.getUTCHours()*60 + local.getUTCMinutes()
  const intervals = []
  for (let offset = -1; offset <= 7; offset++) {
    for (const [start,end] of periods(store.week[(today+offset+7)%7])) {
      const last = intervals.at(-1)
      const from = start + offset*1440
      const to = end + offset*1440
      if (last && from <= last.to) last.to = Math.max(last.to,to)
      else intervals.push({from,to})
    }
  }
  const next = intervals.find(range => range.to > minute)
  if (!next) return {open:false,label:'Fechada'}
  const open = next.from <= minute
  const boundary = open ? next.to : next.from
  const days = Math.floor(boundary / 1440)
  if (open && boundary >= minute + 7*1440) return {open:true,label:'Aberta 24 horas'}
  const when = !days ? '' : days === 1 ? ' amanhã' : ' ' + weekDays[(today+days)%7].toLowerCase()
  return {open,label:(open ? 'Aberta · fecha' : 'Fechada · abre') + when + ' às ' + timeLabel(boundary)}
}
