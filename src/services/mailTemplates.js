const cfg = require('../config/shop');

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (c) => (c / 100).toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });
const toDate = (d) => (d instanceof Date ? d : /^\d{4}-\d{2}-\d{2} \d/.test(String(d)) ? new Date(String(d).replace(' ', 'T') + 'Z') : new Date(d));
const fecha = (d) => (d ? toDate(d).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Mexico_City' }) : '');
const CUENTA = `${cfg.PUBLIC_URL}/tienda/cuenta.html`;
const LEGAL = `${cfg.PUBLIC_URL}/tienda/legal.html`;

function build({ template, subject, title, paragraphs = [], rows = [], button = null }) {
  const rowsHtml = rows.length
    ? `<table width="100%" cellpadding="0" cellspacing="0" style="margin:14px 0;border-top:1px solid #d9dfeb">${rows
        .map(([k, v]) => `<tr><td style="padding:8px 0;border-bottom:1px solid #eef1f7;color:#5b6578;font-size:14px">${esc(k)}</td><td align="right" style="padding:8px 0;border-bottom:1px solid #eef1f7;font-size:14px;font-weight:bold">${esc(v)}</td></tr>`)
        .join('')}</table>`
    : '';
  const btnHtml = button
    ? `<p style="margin:20px 0"><a href="${esc(button.url)}" style="background:#1e4fd8;color:#fff;text-decoration:none;padding:11px 18px;border-radius:8px;font-weight:bold;font-size:15px">${esc(button.label)}</a></p>`
    : '';
  const html = `<!doctype html><html lang="es"><body style="margin:0;background:#f5f7fb;font-family:Arial,Helvetica,sans-serif;color:#1d2433">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#fff;border:1px solid #d9dfeb;border-radius:12px">
<tr><td style="padding:16px 24px;border-bottom:1px solid #d9dfeb"><span style="display:inline-block;width:30px;height:30px;line-height:30px;text-align:center;border-radius:8px;background:#1e4fd8;color:#fff;font-weight:bold">Y</span><strong style="margin-left:8px;vertical-align:middle">YOLIA</strong></td></tr>
<tr><td style="padding:24px"><h1 style="font-size:20px;margin:0 0 14px">${esc(title)}</h1>
${paragraphs.map((p) => `<p style="font-size:15px;line-height:1.55;margin:0 0 12px">${esc(p)}</p>`).join('')}
${rowsHtml}${btnHtml}</td></tr>
<tr><td style="padding:16px 24px;border-top:1px solid #d9dfeb;font-size:12px;color:#5b6578;line-height:1.5">Este es un aviso automático de YOLIA. Dudas: yolia_contacto@gmail.com · 487 166 3214. <a href="${LEGAL}" style="color:#16398f">Información legal</a></td></tr>
</table></td></tr></table></body></html>`;
  const text = [title, '', ...paragraphs, '', ...rows.map(([k, v]) => `${k}: ${v}`), button ? `\n${button.label}: ${button.url}` : '', '\nYOLIA · yolia_contacto@gmail.com · 487 166 3214'].join('\n');
  return { template, subject, html, text };
}

const resumen = (o) => [
  ['Pedido', `#${o.id}`],
  ...(o.qty_bands ? [['Bandas de monitoreo', String(o.qty_bands)]] : []),
  ...(o.qty_licenses ? [[`Licencias de la aplicación (${o.plan})`, String(o.qty_licenses)]] : []),
  ['Total', money(o.amount_total)],
];
const acct = { label: 'Ver Mi cuenta', url: CUENTA };

const T = {
  pedidoPagado: (o) => build({
    template: 'pedido_pagado',
    subject: `Pago confirmado: pedido #${o.id} de YOLIA`,
    title: 'Pago confirmado',
    paragraphs: [
      'Recibimos tu pago. Gracias por tu compra.',
      o.qty_bands
        ? 'Prepararemos tu pedido y te avisaremos por correo cuando salga el envío.'
        : 'Tus licencias ya están activas. Entra a la aplicación con tu cuenta para usarlas.',
      o.qty_licenses ? `Tus licencias se renuevan solas cada ${o.plan === 'mensual' ? 'mes' : 'año'}. Te avisaremos antes de cada renovación y puedes cancelar cuando quieras.` : '',
    ].filter(Boolean),
    rows: resumen(o),
    button: acct,
  }),
  adminNuevoPedido: (o) => build({
    template: 'admin_pedido',
    subject: `Nuevo pedido pagado #${o.id} (${o.customer_type})`,
    title: 'Nuevo pedido pagado',
    paragraphs: [`Cliente: ${o.email} (${o.customer_type}). Entra al panel de administración para marcarlo como enviado.`],
    rows: resumen(o),
  }),
  pagoNoCompletado: (o) => build({
    template: 'pago_no_completado',
    subject: `Tu pago del pedido #${o.id} no se completó`,
    title: 'El pago no se completó',
    paragraphs: ['No recibimos tu pago, por lo que el pedido se canceló y no se hizo ningún cargo. Puedes intentarlo de nuevo cuando quieras.'],
    rows: resumen(o),
    button: { label: 'Volver a la tienda', url: `${cfg.PUBLIC_URL}/tienda/` },
  }),
  pedidoCancelado: (o, refundCents) => build({
    template: 'pedido_cancelado',
    subject: `Pedido #${o.id} cancelado`,
    title: 'Pedido cancelado',
    paragraphs: [
      'Cancelamos tu pedido antes del envío. Tu suscripción, si tenías una, también se dio de baja.',
      `Iniciamos el reembolso de ${money(refundCents)} a tu método de pago. Puede tardar hasta 15 días hábiles en reflejarse, según tu banco.`,
    ],
    rows: resumen(o),
  }),
  pedidoEnviado: (o) => build({
    template: 'pedido_enviado',
    subject: `Tu pedido #${o.id} va en camino`,
    title: 'Tu pedido va en camino',
    paragraphs: ['Enviamos tu banda de monitoreo.', o.tracking_number ? `Número de guía: ${o.tracking_number}.` : 'Te compartiremos la guía en cuanto la tengamos.'],
    rows: resumen(o),
    button: acct,
  }),
  pedidoEntregado: (o, opts) => build({
    template: 'pedido_entregado',
    subject: `Pedido #${o.id} entregado`,
    title: 'Pedido entregado',
    paragraphs: [
      'Registramos la entrega de tu pedido. Revisa que la banda esté completa y en buen estado.',
      ...(opts.length
        ? [`Si necesitas una devolución o un cambio, puedes pedirla desde Mi cuenta: ${opts.map((x) => `${{ retracto: 'retracto (me arrepentí)', defecto: 'defecto o daño', error: 'producto distinto', cambio_institucional: 'devolución sin uso' }[x.kind]} hasta el ${fecha(x.until)}`).join('; ')}.`]
        : []),
    ],
    rows: resumen(o),
    button: acct,
  }),
  devolucionRecibida: (o, kind) => build({
    template: 'devolucion_recibida',
    subject: `Recibimos tu solicitud del pedido #${o.id}`,
    title: 'Solicitud recibida',
    paragraphs: ['Recibimos tu solicitud de devolución o cambio. Te escribiremos en un máximo de 2 días hábiles con las instrucciones de envío. El reembolso se hace en un máximo de 15 días hábiles desde que recibamos la banda.'],
    rows: [['Pedido', `#${o.id}`], ['Tipo de solicitud', kind]],
    button: acct,
  }),
  adminDevolucion: (o, kind, reason) => build({
    template: 'admin_devolucion',
    subject: `Solicitud de devolución del pedido #${o.id}`,
    title: 'Nueva solicitud de devolución',
    paragraphs: [`Cliente: ${o.email} (${o.customer_type}). Tipo: ${kind}.`, reason ? `Motivo: ${reason}` : 'Sin comentarios.'],
    rows: resumen(o),
  }),
  devolucionResuelta: (o, resolution, amountCents, note) => {
    const msg = resolution === 'reembolso'
      ? `Aprobamos tu devolución. Reembolsaremos ${money(amountCents)} a tu método de pago; puede tardar hasta 15 días hábiles en reflejarse.`
      : resolution === 'reposicion'
        ? 'Aprobamos la reposición. Te enviaremos una banda nueva y te avisaremos con la guía de envío.'
        : 'Revisamos tu solicitud y no pudimos aprobarla.';
    return build({
      template: 'devolucion_resuelta',
      subject: `Respuesta a tu solicitud del pedido #${o.id}`,
      title: 'Respuesta a tu solicitud',
      paragraphs: [msg, note ? `Comentario de YOLIA: ${note}` : '', 'Si tienes dudas, responde a este correo.'].filter(Boolean),
      rows: [['Pedido', `#${o.id}`]],
    });
  },
  reembolsoProcesado: (o, deltaCents, totalRefunded) => build({
    template: 'reembolso_procesado',
    subject: `Reembolso de ${money(deltaCents)} procesado`,
    title: 'Reembolso procesado',
    paragraphs: ['Enviamos tu reembolso al banco. Puede tardar hasta 15 días hábiles en aparecer, según tu banco o tarjeta.'],
    rows: [['Pedido', `#${o.id}`], ['Reembolsado ahora', money(deltaCents)], ['Total reembolsado del pedido', money(totalRefunded)]],
    button: acct,
  }),
  suscripcionCancelada: (s) => build({
    template: 'suscripcion_cancelada',
    subject: 'Cancelaste tu suscripción de YOLIA',
    title: 'Suscripción cancelada',
    paragraphs: [`Listo: no haremos más cobros. Tus licencias siguen activas hasta el ${fecha(s.current_period_end)}, el final del periodo que ya pagaste.`, 'Si cambias de opinión, puedes reanudarla desde Mi cuenta antes de esa fecha.'],
    rows: [[`Licencias (${s.plan})`, String(s.quantity)], ['Activas hasta', fecha(s.current_period_end)]],
    button: acct,
  }),
  suscripcionReanudada: (s) => build({
    template: 'suscripcion_reanudada',
    subject: 'Reanudaste tu suscripción de YOLIA',
    title: 'Suscripción reanudada',
    paragraphs: [`Tu suscripción se renovará con normalidad el ${fecha(s.current_period_end)}. Te avisaremos antes del cobro.`],
    rows: [[`Licencias (${s.plan})`, String(s.quantity)], ['Próxima renovación', fecha(s.current_period_end)]],
    button: acct,
  }),
  suscripcionFinalizada: (s) => build({
    template: 'suscripcion_finalizada',
    subject: 'Tu suscripción de YOLIA terminó',
    title: 'Suscripción terminada',
    paragraphs: ['Tu suscripción terminó y tus licencias ya no están activas. Puedes contratar de nuevo cuando quieras.'],
    rows: [[`Licencias (${s.plan})`, String(s.quantity)]],
    button: { label: 'Ir a la tienda', url: `${cfg.PUBLIC_URL}/tienda/` },
  }),
  renovacionAviso: (s, amountCents, dueDate) => build({
    template: 'renovacion_aviso',
    subject: `Tu suscripción de YOLIA se renueva el ${fecha(dueDate)}`,
    title: 'Aviso de renovación',
    paragraphs: [
      `El ${fecha(dueDate)} se renovará tu suscripción y se cobrará ${money(amountCents)} a tu método de pago.`,
      'Si no quieres renovar, cancélala antes de esa fecha desde Mi cuenta o desde la aplicación. Al cancelar no se harán más cobros y tus licencias siguen activas hasta el final del periodo.',
    ],
    rows: [[`Licencias (${s.plan})`, String(s.quantity)], ['Fecha de cobro', fecha(dueDate)], ['Importe', money(amountCents)]],
    button: { label: 'Cancelar o administrar', url: CUENTA },
  }),
  renovacionCobrada: (s, amountCents, invoiceUrl) => build({
    template: 'renovacion_cobrada',
    subject: `Cobro de renovación: ${money(amountCents)}`,
    title: 'Renovación cobrada',
    paragraphs: ['Renovamos tu suscripción y cobramos el importe de abajo. Gracias por seguir con YOLIA.'],
    rows: [[`Licencias (${s.plan})`, String(s.quantity)], ['Importe', money(amountCents)], ['Activas hasta', fecha(s.current_period_end)]],
    button: invoiceUrl ? { label: 'Ver comprobante', url: invoiceUrl } : acct,
  }),
  pagoFallido: (s) => build({
    template: 'pago_fallido',
    subject: 'No pudimos cobrar tu suscripción de YOLIA',
    title: 'No se pudo hacer el cobro',
    paragraphs: ['Intentamos cobrar tu renovación y el banco no la aprobó. Actualiza tu método de pago para no perder tus licencias; volveremos a intentarlo en los próximos días.'],
    rows: [[`Licencias (${s.plan})`, String(s.quantity)]],
    button: { label: 'Actualizar método de pago', url: CUENTA },
  }),
  prueba: () => build({
    template: 'prueba',
    subject: 'Correo de prueba de YOLIA',
    title: 'El correo funciona',
    paragraphs: ['Si lees esto, tu tienda ya puede enviar avisos por correo.'],
  }),
};

module.exports = T;