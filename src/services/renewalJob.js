const pool = require('../config/db');
const stripe = require('./stripe.service');
const cfg = require('../config/shop');
const mail = require('./mailer.service');
const T = require('./mailTemplates');

const parseDb = (s) => new Date(String(s).replace(' ', 'T') + 'Z');

// Avisa por correo, entre 7 y 0 días antes, de cada renovación (la ley pide al menos 5 días naturales).
async function run() {
  const [rows] = await pool.query(
    `SELECT * FROM shop_subscriptions
     WHERE status IN ('active','trialing') AND cancel_at_period_end = 0
       AND current_period_end > UTC_TIMESTAMP()
       AND current_period_end <= DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 DAY)`
  );
  for (const s of rows) {
    const refKey = `aviso:${s.id}:${s.current_period_end}`;
    const [done] = await pool.query('SELECT id FROM shop_email_log WHERE ref_key = ?', [refKey]);
    if (done.length) continue;
    let amount = (s.plan === 'mensual' ? cfg.PRICES.monthly : cfg.PRICES.annual) * s.quantity;
    try {
      const sub = await stripe.subscriptions.retrieve(s.stripe_subscription_id);
      const item = sub.items.data[0];
      if (item && item.price.unit_amount) amount = item.price.unit_amount * (item.quantity || 1);
    } catch (_) { /* se usa el precio de la configuración */ }
    await mail.send({ to: s.email, ...T.renovacionAviso(s, amount, parseDb(s.current_period_end)), refKey });
  }
}

function start() {
  if (process.env.RENEWAL_JOB === 'off') return;
  const tick = () => run().catch((e) => console.error('[RENOVACIONES]', e.message));
  setTimeout(() => { tick(); setInterval(tick, 6 * 3600 * 1000).unref(); }, 60 * 1000).unref();
}

module.exports = { start, run };