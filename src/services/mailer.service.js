require('dotenv').config();
const pool = require('../config/db');

const PROVIDER = (process.env.MAIL_PROVIDER || '').toLowerCase(); // brevo | resend | (vacío = simulado)
const FROM_EMAIL = process.env.MAIL_FROM_EMAIL || 'yolia_contacto@gmail.com';
const FROM_NAME = process.env.MAIL_FROM_NAME || 'YOLIA';

// Railway (planes Free, Trial y Hobby) bloquea SMTP, por eso se envía por HTTPS.
async function deliver({ to, subject, html, text }) {
  const signal = AbortSignal.timeout(15000);
  let res;
  if (PROVIDER === 'brevo') {
    res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      signal,
      headers: { 'api-key': process.env.MAIL_API_KEY || '', 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: FROM_NAME, email: FROM_EMAIL },
        replyTo: { email: FROM_EMAIL },
        to: [{ email: to }],
        subject,
        htmlContent: html,
        textContent: text,
      }),
    });
  } else if (PROVIDER === 'resend') {
    res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      signal,
      headers: { Authorization: `Bearer ${process.env.MAIL_API_KEY || ''}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: `${FROM_NAME} <${FROM_EMAIL}>`, to: [to], reply_to: FROM_EMAIL, subject, html, text }),
    });
  } else {
    throw new Error('simulado');
  }
  if (!res.ok) throw new Error(`${PROVIDER} respondió ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

// Nunca lanza errores: un correo fallido no debe romper un pago ni un reembolso.
// refKey evita enviar dos veces el mismo aviso (por ejemplo, el de renovación).
async function send({ to, subject, html, text, template, refKey }) {
  if (!to) return { ok: false, error: 'sin destinatario' };
  let id = null;
  try {
    const [ins] = await pool.query(
      'INSERT IGNORE INTO shop_email_log (to_email, template, ref_key, status) VALUES (?, ?, ?, ?)',
      [to, template || 'general', refKey || null, 'pendiente']
    );
    if (!ins.affectedRows) return { ok: false, error: 'ya enviado' };
    id = ins.insertId;
    try {
      await deliver({ to, subject, html, text });
      await pool.query("UPDATE shop_email_log SET status = 'enviado' WHERE id = ?", [id]);
      return { ok: true };
    } catch (err) {
      if (err.message === 'simulado') {
        console.log(`[MAIL simulado] ${template} -> ${to}: ${subject}`);
        await pool.query("UPDATE shop_email_log SET status = 'simulado', ref_key = NULL WHERE id = ?", [id]);
        return { ok: true, simulated: true };
      }
      console.error('[MAIL] error', template, to, err.message);
      await pool.query("UPDATE shop_email_log SET status = 'error', error = ?, ref_key = NULL WHERE id = ?", [err.message.slice(0, 300), id]);
      return { ok: false, error: err.message };
    }
  } catch (err) {
    console.error('[MAIL] registro', err.message);
    return { ok: false, error: err.message };
  }
}

module.exports = { send, PROVIDER };