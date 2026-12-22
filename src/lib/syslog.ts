import dgram from 'dgram'
import os from 'os'

export async function sendSyslog(severity: 'info' | 'notice' | 'warning' | 'err', msgId: string, message: unknown): Promise<void> {
  const facility = 16
  const levels = { err: 3, warning: 4, notice: 5, info: 6 }
  const pri = facility * 8 + levels[severity]
  const host = (process.env.SYSLOG_HOSTNAME || os.hostname()).replace(/[^A-Za-z0-9_.-]/g, '') || '-'
  const app = (process.env.SYSLOG_APP_NAME || 'mail-admin').replace(/[^A-Za-z0-9_.-]/g, '') || 'mail-admin'
  const body = JSON.stringify(message).replace(/[\u0000-\u001F]/g, ' ')
  const line = `<${pri}>1 ${new Date().toISOString()} ${host} ${app} ${process.pid} ${msgId} - ${body}`
  const syslogHost = process.env.SYSLOG_HOST
  if (!syslogHost) {
    process.stdout.write(line + '\n')
    return
  }
  const port = Number(process.env.SYSLOG_PORT || 514)
  await new Promise<void>((resolve, reject) => {
    const socket = dgram.createSocket('udp4')
    socket.send(Buffer.from(line), port, syslogHost, (error) => {
      socket.close()
      if (error) reject(error)
      else resolve()
    })
  })
}
