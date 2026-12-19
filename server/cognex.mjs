import net from 'node:net'
import { defects, inspection, validId } from './rules.mjs'

// Customer-defined ASCII record emitted by a configured In-Sight job.
// Only receive results. Never send job, trigger, output or PLC commands.
export function parseResult(line, site) {
  const [tag, event, po, lane, gate, verdict, defect, style, ...tail] = line.split('|')
  if (
    tag !== 'RQC1' ||
    tail.length ||
    !validId(event) ||
    !validId(style) ||
    !/^0?[1-8]$/.test(lane) ||
    !['PASS', 'FAIL', 'REVIEW'].includes(verdict) ||
    (defect !== 'none' && !defects.includes(defect))
  )
    throw new Error('invalid')
  const row = inspection(
    {
      site,
      kind: 'cognex',
      po,
      line: Number(lane),
      gate,
      status: verdict.toLowerCase(),
      qty: 1,
      counts: defects.map((d) => Number(defect === d)),
      style,
      notes: event,
    },
    true,
  )
  return { event, row }
}
export function bridge({ host, port, site }, save) {
  let socket,
    timer,
    closed = false
  const status = { site, connected: false, received: 0, rejected: 0, last: null }
  function connect() {
    let buffer = ''
    socket = net.createConnection({ host, port })
    socket.setKeepAlive(true, 15000)
    socket.setEncoding('utf8')
    socket.on('connect', () => {
      status.connected = true
    })
    socket.on('data', (s) => {
      buffer += s
      let index
      while ((index = buffer.indexOf('\r\n')) >= 0) {
        const message = buffer.slice(0, index)
        buffer = buffer.slice(index + 2)
        try {
          const { row, event } = parseResult(message, site)
          if (save(row, event)) {
            status.received++
            status.last = Date.now()
          }
        } catch {
          status.rejected++
        }
      }
      if (buffer.length > 768) {
        status.rejected++
        socket.destroy()
      }
    })
    socket.on('error', () => socket.destroy())
    socket.on('close', () => {
      status.connected = false
      if (!closed) timer = setTimeout(connect, 5000)
    })
  }
  connect()
  return {
    status,
    close() {
      closed = true
      clearTimeout(timer)
      socket.destroy()
    },
  }
}
