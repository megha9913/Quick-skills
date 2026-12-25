import nodemailer from 'nodemailer'

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character])
}

function getEmailConfig() {
  const host = process.env.SMTP_HOST
  const port = Number(process.env.SMTP_PORT)
  const from = process.env.SMTP_FROM
  const frontendUrl = process.env.FRONTEND_URL

  if (!host || !port || !from || !frontendUrl) {
    throw new Error('SMTP and frontend configuration is incomplete')
  }

  const user = process.env.SMTP_USER
  const pass = process.env.SMTP_PASS
  if ((user && !pass) || (!user && pass)) {
    throw new Error('SMTP credentials are incomplete')
  }

  return {
    host,
    port,
    secure: process.env.SMTP_SECURE === 'true',
    user,
    pass,
    from,
    frontendUrl,
  }
}

export async function sendPasswordResetEmail({
  email,
  name,
  resetToken,
}) {
  try {
    const config = getEmailConfig()
    const resetUrl = new URL('/reset-password', config.frontendUrl)
    resetUrl.searchParams.set('token', resetToken)
    const resetUrlString = resetUrl.toString()
    const safeName = escapeHtml(name)

    const transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      ...(config.user
        ? { auth: { user: config.user, pass: config.pass } }
        : {}),
    })

    await transporter.sendMail({
      from: config.from,
      to: email,
      subject: 'Reset your QuickSkill password',
      text: [
        `Hi ${name},`,
        '',
        'Use the link below to reset your QuickSkill password:',
        resetUrlString,
        '',
        'This link expires in 20 minutes. If you did not request it, you can ignore this email.',
      ].join('\n'),
      html: [
        `<p>Hi ${safeName},</p>`,
        '<p>Use the link below to reset your QuickSkill password:</p>',
        `<p><a href="${resetUrlString}">Reset your password</a></p>`,
        '<p>This link expires in 20 minutes. If you did not request it, you can ignore this email.</p>',
      ].join(''),
    })
  } catch {
    const error = new Error('Unable to send password reset email')
    error.statusCode = 502
    throw error
  }
}
