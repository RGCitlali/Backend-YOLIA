const crypto = require('crypto');
const pool = require('../config/db');
const stripe = require('../services/stripe.service');
const cfg = require('../config/shop');
const mail = require('../services/mailer.service');
const T = require('../services/mailTemplates');

// Envía un correo sin esperar y sin que un fallo afecte la operación.
const notify = (to, tpl) => { mail.send({ to, ...tpl }); };

const fmt = (d) => d.toISOString().slice(0, 19).replace('T', ' ');
const parseDb = (s) => (s ? new Date(String(s).replace(' ', 'T') + 'Z') : null);
const emailOk = (e) => typeof e === 'string' && e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

function addBusinessDays(from, n) {
  const d = new Date(from.getTime());
  let left = n;
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    const w = d.getUTCDay();
    if (w !== 0 && w !== 6) left--;
  }
  d.setUTCHours(23, 59, 59, 0);
  return d;
}
const addDays = (from, n) => new Date(from.getTime() + n * 86400000);

async function emailOfUser(userId) {
  const [rows] = await pool.query('SELECT email FROM users WHERE id = ?', [userId]);
  return rows.length ? String(rows[0].email).toLowerCase() : null;
}

async function findOwnedOrder(req, orderId) {
  const email = await emailOfUser(req.user.id);
  const [rows] = await pool.query(
    'SELECT * FROM shop_orders WHERE id = ? AND (user_id = ? OR email = ?)',
    [orderId, req.user.id, email]
  );
  return rows[0] || null;
}

// ---------- Catálogo ----------
function catalog(req, res) {
  res.json({
    currency: 'MXN',
    ivaIncluido: true,
    termsVersion: cfg.TERMS_VERSION,
    bandCents: cfg.PRICES.band,
    monthlyCents: cfg.PRICES.monthly,
    annualCents: cfg.PRICES.annual,
    maxQty: cfg.MAX_QTY,
  });
}

// ---------- Contratación: crea el pedido y la página de pago de Stripe ----------
async function createCheckout(req, res) {
  let orderId = null;
  try {
    const b = req.body || {};
    const bands = Number.isInteger(b.bands) ? b.bands : 0;
    const plan = ['ninguno', 'mensual', 'anual'].includes(b.plan) ? b.plan : 'ninguno';
    const licenses = plan === 'ninguno' ? 0 : Number.isInteger(b.licenses) ? b.licenses : bands;
    const type = b.customerType === 'institucion' ? 'institucion' : 'consumidor';

    if (bands < 0 || bands > cfg.MAX_QTY || licenses < 0 || licenses > cfg.MAX_QTY) {
      return res.status(400).json({ error: 'Cantidad no válida' });
    }
    if (bands === 0 && licenses === 0) {
      return res.status(400).json({ error: 'Elige al menos una banda o una licencia' });
    }
    if (plan !== 'ninguno' && licenses === 0) {
      return res.status(400).json({ error: 'Indica cuántas licencias necesitas' });
    }
    if (b.acceptTerms !== true) {
      return res.status(400).json({ error: 'Debes aceptar los términos, el aviso de privacidad y las políticas para continuar' });
    }

    const email = req.user ? await emailOfUser(req.user.id) : String(b.email || '').trim().toLowerCase();
    if (!emailOk(email)) return res.status(400).json({ error: 'Escribe un correo electrónico válido' });

    const licUnit = plan === 'mensual' ? cfg.PRICES.monthly : cfg.PRICES.annual;
    const amountBands = bands * cfg.PRICES.band;
    const amountLic = plan === 'ninguno' ? 0 : licenses * licUnit;
    const total = amountBands + amountLic;
    const ref = crypto.randomUUID();

    const [ins] = await pool.query(
      `INSERT INTO shop_orders
        (ref, user_id, email, customer_type, status, plan, qty_bands, qty_licenses,
         amount_bands, amount_licenses, amount_total, terms_version, terms_accepted_at, terms_ip)
       VALUES (?, ?, ?, ?, 'pendiente', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [ref, req.user ? req.user.id : null, email, type, plan, bands, licenses,
       amountBands, amountLic, total, cfg.TERMS_VERSION, fmt(new Date()), (req.ip || '').slice(0, 45)]
    );
    orderId = ins.insertId;

    const lineItems = [];
    if (bands > 0) {
      lineItems.push({
        quantity: bands,
        price_data: {
          currency: cfg.CURRENCY,
          unit_amount: cfg.PRICES.band,
          product_data: {
            name: 'Banda de monitoreo YOLIA',
            description: 'Banda de monitoreo para adultos mayores, con cargador y garantía de fabricación.',
          },
        },
      });
    }
    if (licenses > 0) {
      lineItems.push({
        quantity: licenses,
        price_data: {
          currency: cfg.CURRENCY,
          unit_amount: licUnit,
          recurring: { interval: plan === 'mensual' ? 'month' : 'year' },
          product_data: {
            name: `Licencia de la aplicación YOLIA (${plan})`,
            description: 'Una licencia por paciente. Se renueva sola y se puede cancelar en cualquier momento.',
          },
        },
      });
    }

    const mode = licenses > 0 ? 'subscription' : 'payment';
    const meta = { order_id: String(orderId), order_ref: ref, customer_type: type };
    const params = {
      mode,
      line_items: lineItems,
      locale: 'es-419',
      customer_email: email,
      client_reference_id: String(orderId),
      metadata: meta,
      billing_address_collection: 'required',
      phone_number_collection: { enabled: true },
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      success_url: `${cfg.PUBLIC_URL}/tienda/exito.html?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${cfg.PUBLIC_URL}/tienda/cancelado.html`,
      custom_text: {
        submit: {
          message:
            `Al pagar aceptas los Términos y Condiciones, el Aviso de Privacidad y las políticas de cambios, devoluciones y cancelaciones de YOLIA, publicados en ${cfg.PUBLIC_URL}/tienda/legal.html. Precios en pesos mexicanos con IVA incluido.`,
        },
      },
    };
    if (bands > 0) params.shipping_address_collection = { allowed_countries: ['MX'] };
    if (type === 'institucion') params.tax_id_collection = { enabled: true };
    if (mode === 'payment') {
      params.submit_type = 'pay';
      params.customer_creation = 'always';
      params.invoice_creation = { enabled: true, invoice_data: { metadata: meta } };
      params.payment_intent_data = { metadata: meta, description: `Compra YOLIA #${orderId}` };
    } else {
      params.subscription_data = { metadata: meta, description: `Licencias YOLIA (pedido #${orderId})` };
    }

    const session = await stripe.checkout.sessions.create(params, { idempotencyKey: `checkout-${ref}` });
    await pool.query('UPDATE shop_orders SET stripe_session_id = ? WHERE id = ?', [session.id, orderId]);
    return res.status(201).json({ url: session.url, orderRef: ref });
  } catch (err) {
    console.error('[SHOP] checkout', err.message);
    if (orderId) {
      await pool.query("UPDATE shop_orders SET status = 'cancelado', cancelled_at = UTC_TIMESTAMP() WHERE id = ? AND status = 'pendiente'", [orderId]);
    }
    return res.status(502).json({ error: 'No se pudo abrir la página de pago. Inténtalo de nuevo en unos minutos.' });
  }
}

// Estado mínimo de un pago, para la pantalla de éxito (el id de sesión no es adivinable).
async function checkoutStatus(req, res) {
  const id = String(req.query.session_id || '');
  if (!/^cs_[A-Za-z0-9_]{10,}$/.test(id)) return res.status(400).json({ error: 'Sesión no válida' });
  const [rows] = await pool.query('SELECT status, qty_bands, plan FROM shop_orders WHERE stripe_session_id = ?', [id]);
  if (!rows.length) return res.status(404).json({ error: 'Pedido no encontrado' });
  res.json({ status: rows[0].status, bands: rows[0].qty_bands, plan: rows[0].plan });
}

// ---------- Políticas de devolución según el tipo de cliente ----------
function returnOptions(o) {
  if (o.status !== 'entregado' || !o.delivered_at || o.qty_bands === 0) return [];
  const delivered = parseDb(o.delivered_at);
  const now = new Date();
  const opts = [];
  if (o.customer_type === 'consumidor') {
    opts.push({ kind: 'retracto', until: addBusinessDays(delivered, cfg.RETRACTO_DIAS_HABILES) });
  } else {
    opts.push({ kind: 'cambio_institucional', until: addDays(delivered, cfg.INSTITUCION_DEVOLUCION_DIAS) });
  }
  const defect = addDays(delivered, cfg.DEFECTO_DIAS);
  opts.push({ kind: 'defecto', until: defect });
  opts.push({ kind: 'error', until: defect });
  return opts.filter((x) => x.until >= now).map((x) => ({ kind: x.kind, until: x.until.toISOString() }));
}

function decorateOrder(o) {
  return {
    id: o.id,
    ref: o.ref,
    status: o.status,
    customerType: o.customer_type,
    plan: o.plan,
    bands: o.qty_bands,
    licenses: o.qty_licenses,
    totalCents: o.amount_total,
    refundedCents: o.refunded_amount,
    tracking: o.tracking_number,
    createdAt: o.created_at,
    canCancel: o.status === 'pagado',
    returnOptions: returnOptions(o),
  };
}

async function listOrders(req, res) {
  try {
    const email = await emailOfUser(req.user.id);
    const [rows] = await pool.query(
      "SELECT * FROM shop_orders WHERE (user_id = ? OR email = ?) AND status <> 'pendiente' ORDER BY id DESC LIMIT 100",
      [req.user.id, email]
    );
    res.json(rows.map(decorateOrder));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'No se pudieron consultar los pedidos' });
  }
}

// ---------- Reembolsos ----------
async function refundOrder(order, amountCents, reason, key) {
  if (!order.stripe_payment_intent) throw new Error('El pedido no tiene un pago registrado');
  const remaining = order.amount_total - order.refunded_amount;
  const amount = Math.min(Math.max(Math.round(amountCents), 0), remaining);
  if (amount <= 0) throw new Error('No hay saldo por reembolsar en este pedido');
  return stripe.refunds.create(
    {
      payment_intent: order.stripe_payment_intent,
      amount,
      reason: 'requested_by_customer',
      metadata: { order_id: String(order.id), motivo: String(reason || '').slice(0, 200) },
    },
    { idempotencyKey: key }
  );
}

async function cancelSubscriptionNow(order) {
  if (!order.stripe_subscription_id) return;
  // Se marca primero en la base para que el aviso de Stripe no genere un correo duplicado.
  await pool.query("UPDATE shop_subscriptions SET status = 'canceled', canceled_at = UTC_TIMESTAMP() WHERE stripe_subscription_id = ?", [order.stripe_subscription_id]);
  try {
    await stripe.subscriptions.cancel(order.stripe_subscription_id);
  } catch (err) {
    if (err.code !== 'resource_missing') {
      await pool.query("UPDATE shop_subscriptions SET status = 'active', canceled_at = NULL WHERE stripe_subscription_id = ?", [order.stripe_subscription_id]);
      throw err;
    }
  }
}

// Cancelar antes del envío: reembolso total y baja inmediata de la suscripción.
async function cancelOrder(req, res) {
  try {
    const order = await findOwnedOrder(req, Number(req.params.id));
    if (!order) return res.status(404).json({ error: 'Pedido no encontrado' });

    if (order.status === 'pendiente') {
      if (order.stripe_session_id) {
        try { await stripe.checkout.sessions.expire(order.stripe_session_id); } catch (_) { /* ya expiró */ }
      }
      await pool.query("UPDATE shop_orders SET status = 'cancelado', cancelled_at = UTC_TIMESTAMP() WHERE id = ?", [order.id]);
      return res.json({ ok: true, message: 'Pedido cancelado. No se hizo ningún cargo.' });
    }
    if (order.status !== 'pagado') {
      return res.status(409).json({
        error: 'Este pedido ya fue enviado. Puedes rechazar la entrega o solicitar una devolución desde Mis pedidos.',
      });
    }
    await cancelSubscriptionNow(order);
    await refundOrder(order, order.amount_total, 'cancelación antes del envío', `cancel-${order.id}`);
    await pool.query("UPDATE shop_orders SET status = 'cancelado', cancelled_at = UTC_TIMESTAMP() WHERE id = ?", [order.id]);
    notify(order.email, T.pedidoCancelado(order, order.amount_total));
    res.json({ ok: true, message: 'Pedido cancelado. El reembolso llegará a tu método de pago en un máximo de 15 días hábiles.' });
  } catch (err) {
    console.error('[SHOP] cancel', err.message);
    res.status(500).json({ error: 'No se pudo cancelar el pedido. Escríbenos a yolia_contacto@gmail.com.' });
  }
}

// Solicitud de devolución: la aprueba la administración al recibir la banda.
async function requestReturn(req, res) {
  try {
    const order = await findOwnedOrder(req, Number(req.params.id));
    if (!order) return res.status(404).json({ error: 'Pedido no encontrado' });
    const kind = String((req.body || {}).kind || '');
    const reason = String((req.body || {}).reason || '').trim().slice(0, 1000);
    const allowed = returnOptions(order).map((x) => x.kind);
    if (!allowed.includes(kind)) {
      return res.status(400).json({ error: 'El plazo para esta solicitud ya venció o no aplica a tu pedido' });
    }
    if ((kind === 'defecto' || kind === 'error') && reason.length < 5) {
      return res.status(400).json({ error: 'Describe brevemente el defecto o el error' });
    }
    const [open] = await pool.query("SELECT id FROM shop_returns WHERE order_id = ? AND status IN ('solicitada','aprobada')", [order.id]);
    if (open.length) return res.status(409).json({ error: 'Ya existe una solicitud abierta para este pedido' });
    await pool.query('INSERT INTO shop_returns (order_id, kind, reason) VALUES (?, ?, ?)', [order.id, kind, reason || null]);
    notify(order.email, T.devolucionRecibida(order, kind));
    notify(cfg.ADMIN_NOTIFY_EMAIL, T.adminDevolucion(order, kind, reason));
    res.status(201).json({
      ok: true,
      message: 'Solicitud recibida. Te escribiremos con las instrucciones de envío; el reembolso se hace en un máximo de 15 días hábiles desde que recibamos la banda.',
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'No se pudo registrar la solicitud' });
  }
}

// ---------- Suscripciones ----------
async function ownedSubs(req) {
  const email = await emailOfUser(req.user.id);
  const [rows] = await pool.query(
    'SELECT * FROM shop_subscriptions WHERE user_id = ? OR email = ? ORDER BY id DESC',
    [req.user.id, email]
  );
  return rows;
}

async function billingStatus(req, res) {
  try {
    const subs = await ownedSubs(req);
    res.json({
      subscriptions: subs.map((s) => ({
        id: s.id,
        plan: s.plan,
        licenses: s.quantity,
        status: s.status,
        renewsOrEndsAt: s.current_period_end,
        cancelAtPeriodEnd: !!s.cancel_at_period_end,
      })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'No se pudo consultar la suscripción' });
  }
}

async function setCancelAtPeriodEnd(req, res, value) {
  try {
    const subs = await ownedSubs(req);
    const sub = subs.find((s) => s.id === Number(req.body && req.body.id));
    if (!sub) return res.status(404).json({ error: 'Suscripción no encontrada' });
    if (!['active', 'trialing', 'past_due'].includes(sub.status)) {
      return res.status(409).json({ error: 'Esta suscripción ya no está activa' });
    }
    // Se guarda primero en la base para que el aviso de Stripe no genere un correo duplicado.
    await pool.query('UPDATE shop_subscriptions SET cancel_at_period_end = ? WHERE id = ?', [value ? 1 : 0, sub.id]);
    try {
      await stripe.subscriptions.update(sub.stripe_subscription_id, { cancel_at_period_end: value });
    } catch (err) {
      await pool.query('UPDATE shop_subscriptions SET cancel_at_period_end = ? WHERE id = ?', [sub.cancel_at_period_end, sub.id]);
      throw err;
    }
    notify(sub.email, value ? T.suscripcionCancelada(sub) : T.suscripcionReanudada(sub));
    res.json({
      ok: true,
      message: value
        ? 'Listo. No se harán más cobros; tus licencias siguen activas hasta el final del periodo pagado.'
        : 'Listo. Tu suscripción se renovará con normalidad.',
    });
  } catch (err) {
    console.error('[SHOP] subscription', err.message);
    res.status(500).json({ error: 'No se pudo actualizar la suscripción' });
  }
}
const cancelSubscription = (req, res) => setCancelAtPeriodEnd(req, res, true);
const resumeSubscription = (req, res) => setCancelAtPeriodEnd(req, res, false);

// Portal de Stripe: cambiar tarjeta, ver facturas, cancelar.
async function billingPortal(req, res) {
  try {
    const email = await emailOfUser(req.user.id);
    const [rows] = await pool.query(
      `SELECT stripe_customer_id FROM shop_orders
       WHERE (user_id = ? OR email = ?) AND stripe_customer_id IS NOT NULL
       ORDER BY id DESC LIMIT 1`,
      [req.user.id, email]
    );
    if (!rows.length) return res.status(404).json({ error: 'Aún no tienes compras registradas' });
    const portal = await stripe.billingPortal.sessions.create({
      customer: rows[0].stripe_customer_id,
      return_url: `${cfg.PUBLIC_URL}/tienda/cuenta.html`,
    });
    res.json({ url: portal.url });
  } catch (err) {
    console.error('[SHOP] portal', err.message);
    res.status(502).json({ error: 'No se pudo abrir el portal de pagos' });
  }
}

// ---------- Administración (solo SHOP_ADMIN_EMAILS) ----------
async function adminOrders(req, res) {
  const status = String(req.query.status || '');
  const [rows] = status
    ? await pool.query('SELECT * FROM shop_orders WHERE status = ? ORDER BY id DESC LIMIT 200', [status])
    : await pool.query("SELECT * FROM shop_orders WHERE status <> 'pendiente' ORDER BY id DESC LIMIT 200");
  res.json(rows.map((o) => ({ ...decorateOrder(o), email: o.email, shipping: o.shipping_info ? JSON.parse(o.shipping_info) : null, taxId: o.tax_id })));
}

async function adminShip(req, res) {
  const tracking = String((req.body || {}).tracking || '').trim().slice(0, 80);
  const [r] = await pool.query(
    "UPDATE shop_orders SET status = 'enviado', shipped_at = UTC_TIMESTAMP(), tracking_number = ? WHERE id = ? AND status = 'pagado'",
    [tracking || null, Number(req.params.id)]
  );
  if (!r.affectedRows) return res.status(409).json({ error: 'El pedido no está en estado "pagado"' });
  const [o] = await pool.query('SELECT * FROM shop_orders WHERE id = ?', [Number(req.params.id)]);
  if (o.length) notify(o[0].email, T.pedidoEnviado(o[0]));
  res.json({ ok: true });
}

async function adminDeliver(req, res) {
  const [r] = await pool.query(
    "UPDATE shop_orders SET status = 'entregado', delivered_at = UTC_TIMESTAMP() WHERE id = ? AND status IN ('pagado','enviado')",
    [Number(req.params.id)]
  );
  if (!r.affectedRows) return res.status(409).json({ error: 'El pedido no se puede marcar como entregado' });
  const [o] = await pool.query('SELECT * FROM shop_orders WHERE id = ?', [Number(req.params.id)]);
  if (o.length) notify(o[0].email, T.pedidoEntregado(o[0], returnOptions(o[0])));
  res.json({ ok: true });
}

async function adminReturns(req, res) {
  const [rows] = await pool.query(
    `SELECT r.*, o.email, o.customer_type, o.amount_total, o.amount_bands, o.refunded_amount
     FROM shop_returns r JOIN shop_orders o ON o.id = r.order_id ORDER BY r.id DESC LIMIT 200`
  );
  res.json(rows);
}

// resolution: "reembolso" | "reposicion" | "rechazar". amountCents es opcional (devoluciones parciales).
async function adminResolveReturn(req, res) {
  try {
    const [rs] = await pool.query('SELECT * FROM shop_returns WHERE id = ?', [Number(req.params.id)]);
    if (!rs.length) return res.status(404).json({ error: 'Solicitud no encontrada' });
    const ret = rs[0];
    if (!['solicitada', 'aprobada'].includes(ret.status)) return res.status(409).json({ error: 'La solicitud ya fue resuelta' });
    const [os] = await pool.query('SELECT * FROM shop_orders WHERE id = ?', [ret.order_id]);
    const order = os[0];
    const { resolution, note } = req.body || {};
    const adminNote = String(note || '').slice(0, 500) || null;

    if (resolution === 'rechazar') {
      await pool.query("UPDATE shop_returns SET status = 'rechazada', admin_note = ?, resolved_at = UTC_TIMESTAMP() WHERE id = ?", [adminNote, ret.id]);
      notify(order.email, T.devolucionResuelta(order, 'rechazar', 0, adminNote));
      return res.json({ ok: true });
    }
    if (resolution === 'reposicion') {
      await pool.query("UPDATE shop_returns SET status = 'aprobada', admin_note = ?, resolved_at = UTC_TIMESTAMP() WHERE id = ?", [adminNote, ret.id]);
      notify(order.email, T.devolucionResuelta(order, 'reposicion', 0, adminNote));
      return res.json({ ok: true, message: 'Reposición aprobada: envía la banda nueva y registra el envío.' });
    }
    if (resolution !== 'reembolso') return res.status(400).json({ error: 'resolution debe ser reembolso, reposicion o rechazar' });

    let amount;
    if (req.body.amountCents) amount = Number(req.body.amountCents);
    else if (ret.kind === 'retracto') amount = order.amount_total;
    else if (ret.kind === 'cambio_institucional') amount = Math.round(order.amount_bands * (1 - cfg.INSTITUCION_CARGO_REPOSICION));
    else amount = order.amount_bands;

    if (ret.kind === 'retracto') await cancelSubscriptionNow(order);
    const refund = await refundOrder(order, amount, `devolución ${ret.kind}`, `return-${ret.id}`);
    await pool.query(
      "UPDATE shop_returns SET status = 'reembolsada', refund_amount = ?, stripe_refund_id = ?, admin_note = ?, resolved_at = UTC_TIMESTAMP() WHERE id = ?",
      [refund.amount, refund.id, adminNote, ret.id]
    );
    notify(order.email, T.devolucionResuelta(order, 'reembolso', refund.amount, adminNote));
    res.json({ ok: true, refundedCents: refund.amount });
  } catch (err) {
    console.error('[SHOP] resolve', err.message);
    res.status(500).json({ error: err.message || 'No se pudo resolver la solicitud' });
  }
}

// Reembolso directo: cobros duplicados, errores o cobros no autorizados.
async function adminRefund(req, res) {
  try {
    const [os] = await pool.query('SELECT * FROM shop_orders WHERE id = ?', [Number(req.params.id)]);
    if (!os.length) return res.status(404).json({ error: 'Pedido no encontrado' });
    const { amountCents, reason } = req.body || {};
    if (!reason) return res.status(400).json({ error: 'Indica el motivo del reembolso' });
    const refund = await refundOrder(os[0], Number(amountCents), reason, `admin-${os[0].id}-${Date.now()}`);
    res.json({ ok: true, refundedCents: refund.amount });
  } catch (err) {
    console.error('[SHOP] refund', err.message);
    res.status(500).json({ error: err.message || 'No se pudo reembolsar' });
  }
}

// Prueba de correo: POST /shop/admin/test-email {"to":"correo@ejemplo.com"}
async function adminTestEmail(req, res) {
  const to = String((req.body || {}).to || '').trim().toLowerCase();
  if (!emailOk(to)) return res.status(400).json({ error: 'Escribe un correo válido en "to"' });
  const r = await mail.send({ to, ...T.prueba() });
  res.status(r.ok ? 200 : 502).json({ ...r, proveedor: mail.PROVIDER || 'simulado (MAIL_PROVIDER vacío)' });
}

module.exports = {
  adminTestEmail,
  catalog, createCheckout, checkoutStatus, listOrders, cancelOrder, requestReturn,
  billingStatus, cancelSubscription, resumeSubscription, billingPortal,
  adminOrders, adminShip, adminDeliver, adminReturns, adminResolveReturn, adminRefund,
};