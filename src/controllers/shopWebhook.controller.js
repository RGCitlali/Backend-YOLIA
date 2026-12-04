const pool = require('../config/db');
const stripe = require('../services/stripe.service');
const cfg = require('../config/shop');
const mail = require('../services/mailer.service');
const T = require('../services/mailTemplates');
require('dotenv').config();

const notify = (to, tpl) => { mail.send({ to, ...tpl }); };
const fmtEpoch = (s) => (s ? new Date(s * 1000).toISOString().slice(0, 19).replace('T', ' ') : null);

async function onPaid(session) {
  const orderId = Number(session.metadata && session.metadata.order_id);
  if (!orderId) return;
  const [rows] = await pool.query('SELECT * FROM shop_orders WHERE id = ?', [orderId]);
  if (!rows.length || rows[0].status !== 'pendiente') return;
  const order = rows[0];

  let paymentIntent = session.payment_intent || null;
  if (!paymentIntent && session.invoice) {
    const invoice = await stripe.invoices.retrieve(session.invoice);
    paymentIntent = invoice.payment_intent || null;
  }
  const cd = session.customer_details || {};
  const sd = session.shipping_details || {};
  const shipping = JSON.stringify({
    name: sd.name || cd.name || null,
    phone: cd.phone || null,
    address: sd.address || cd.address || null,
  });
  const taxId = (cd.tax_ids || []).map((t) => t.value).join(',') || null;

  await pool.query(
    `UPDATE shop_orders SET status = 'pagado', paid_at = UTC_TIMESTAMP(),
       stripe_payment_intent = ?, stripe_customer_id = ?, stripe_subscription_id = ?,
       shipping_info = ?, tax_id = ?
     WHERE id = ?`,
    [paymentIntent, session.customer || null, session.subscription || null, shipping, taxId, orderId]
  );

  if (session.subscription) {
    const sub = await stripe.subscriptions.retrieve(session.subscription);
    const item = sub.items.data[0];
    await pool.query(
      `INSERT INTO shop_subscriptions
         (order_id, user_id, email, stripe_subscription_id, stripe_customer_id, plan, quantity,
          status, current_period_end, cancel_at_period_end)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE status = VALUES(status), current_period_end = VALUES(current_period_end),
         cancel_at_period_end = VALUES(cancel_at_period_end)`,
      [orderId, order.user_id, order.email, sub.id, sub.customer,
       item.price.recurring.interval === 'month' ? 'mensual' : 'anual',
       item.quantity || 1, sub.status, fmtEpoch(sub.current_period_end), sub.cancel_at_period_end ? 1 : 0]
    );
  }

  const paid = { ...order, status: 'pagado' };
  notify(order.email, T.pedidoPagado(paid));
  notify(cfg.ADMIN_NOTIFY_EMAIL, T.adminNuevoPedido(paid));
}

async function onSessionClosed(session, avisar) {
  const orderId = Number(session.metadata && session.metadata.order_id);
  if (!orderId) return;
  const [r] = await pool.query(
    "UPDATE shop_orders SET status = 'cancelado', cancelled_at = UTC_TIMESTAMP() WHERE id = ? AND status = 'pendiente'",
    [orderId]
  );
  if (r.affectedRows && avisar) {
    const [o] = await pool.query('SELECT * FROM shop_orders WHERE id = ?', [orderId]);
    if (o.length) notify(o[0].email, T.pagoNoCompletado(o[0]));
  }
}

async function onSubscription(sub) {
  const [prev] = await pool.query('SELECT * FROM shop_subscriptions WHERE stripe_subscription_id = ?', [sub.id]);
  await pool.query(
    `UPDATE shop_subscriptions SET status = ?, current_period_end = ?, cancel_at_period_end = ?,
       canceled_at = ? WHERE stripe_subscription_id = ?`,
    [sub.status, fmtEpoch(sub.current_period_end), sub.cancel_at_period_end ? 1 : 0,
     fmtEpoch(sub.canceled_at), sub.id]
  );
  // Correo solo si algo cambió (así no se repite el que ya mandó la cuenta del cliente).
  if (!prev.length) return;
  const old = prev[0];
  const now = { ...old, status: sub.status, current_period_end: fmtEpoch(sub.current_period_end), cancel_at_period_end: sub.cancel_at_period_end ? 1 : 0 };
  if (sub.status === 'canceled' && old.status !== 'canceled') {
    const [o] = await pool.query('SELECT status FROM shop_orders WHERE id = ?', [old.order_id]);
    const yaAvisado = o.length && ['cancelado', 'reembolsado'].includes(o[0].status);
    if (!yaAvisado) notify(old.email, T.suscripcionFinalizada(now));
  } else if (sub.status !== 'canceled' && !old.cancel_at_period_end && sub.cancel_at_period_end) {
    notify(old.email, T.suscripcionCancelada(now));
  } else if (sub.status !== 'canceled' && old.cancel_at_period_end && !sub.cancel_at_period_end) {
    notify(old.email, T.suscripcionReanudada(now));
  }
}

async function onInvoice(inv, kind) {
  if (!inv.subscription) return;
  const [rows] = await pool.query('SELECT * FROM shop_subscriptions WHERE stripe_subscription_id = ?', [inv.subscription]);
  if (!rows.length) return;
  const sub = rows[0];
  if (kind === 'paid' && inv.billing_reason === 'subscription_cycle') {
    const line = inv.lines && inv.lines.data && inv.lines.data[0];
    const end = line && line.period ? fmtEpoch(line.period.end) : sub.current_period_end;
    notify(sub.email, T.renovacionCobrada({ ...sub, current_period_end: end }, inv.amount_paid, inv.hosted_invoice_url));
  } else if (kind === 'failed') {
    notify(sub.email, T.pagoFallido(sub));
  }
}

async function onRefund(charge) {
  if (!charge.payment_intent) return;
  const [prev] = await pool.query('SELECT * FROM shop_orders WHERE stripe_payment_intent = ?', [charge.payment_intent]);
  await pool.query(
    `UPDATE shop_orders SET refunded_amount = ?,
       status = IF(? >= amount_total, 'reembolsado', status)
     WHERE stripe_payment_intent = ?`,
    [charge.amount_refunded, charge.amount_refunded, charge.payment_intent]
  );
  if (prev.length) {
    const delta = charge.amount_refunded - prev[0].refunded_amount;
    if (delta > 0) notify(prev[0].email, T.reembolsoProcesado(prev[0], delta, charge.amount_refunded));
  }
}

async function handle(event) {
  const obj = event.data.object;
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
      if (obj.payment_status === 'paid') await onPaid(obj);
      break;
    case 'checkout.session.async_payment_failed':
      await onSessionClosed(obj, true);
      break;
    case 'checkout.session.expired':
      await onSessionClosed(obj, false);
      break;
    case 'invoice.paid':
      await onInvoice(obj, 'paid');
      break;
    case 'invoice.payment_failed':
      await onInvoice(obj, 'failed');
      break;
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted':
      await onSubscription(obj);
      break;
    case 'charge.refunded':
      await onRefund(obj);
      break;
    default:
      break;
  }
}

// Stripe avisa aquí cada pago, renovación, cancelación y reembolso. Es la fuente de verdad.
async function webhook(req, res) {
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, req.headers['stripe-signature'], process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.warn('[SHOP] webhook con firma inválida');
    return res.status(400).send('Firma inválida');
  }
  try {
    const [ins] = await pool.query('INSERT IGNORE INTO shop_webhook_events (stripe_event_id, type) VALUES (?, ?)', [event.id, event.type]);
    if (!ins.affectedRows) return res.json({ received: true, duplicate: true });
    try {
      await handle(event);
    } catch (err) {
      await pool.query('DELETE FROM shop_webhook_events WHERE stripe_event_id = ?', [event.id]);
      throw err;
    }
    res.json({ received: true });
  } catch (err) {
    console.error('[SHOP] webhook', event.type, err.message);
    res.status(500).send('Error');
  }
}

module.exports = { webhook };