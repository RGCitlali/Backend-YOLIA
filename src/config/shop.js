require('dotenv').config();

const cents = (v, d) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.round(Number(v)) : d);

module.exports = {
  CURRENCY: 'mxn',
  // Cambia esta versión cada vez que modifiques términos, privacidad o políticas.
  TERMS_VERSION: process.env.TERMS_VERSION || '2026-12-03',
  PUBLIC_URL: (process.env.PUBLIC_URL || 'https://backend-yolia-production.up.railway.app').replace(/\/$/, ''),
  // Precios finales en centavos de peso, con IVA incluido.
  PRICES: {
    band: cents(process.env.BAND_PRICE_CENTS, 399900),
    monthly: cents(process.env.LICENSE_MONTHLY_CENTS, 13900),
    annual: cents(process.env.LICENSE_ANNUAL_CENTS, 150000),
  },
  MAX_QTY: 200,
  RETRACTO_DIAS_HABILES: 5,
  DEFECTO_DIAS: 7,
  INSTITUCION_DEVOLUCION_DIAS: 15,
  INSTITUCION_CARGO_REPOSICION: 0.15,
  ADMIN_EMAILS: (process.env.SHOP_ADMIN_EMAILS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
};
module.exports.ADMIN_NOTIFY_EMAIL =
  process.env.ADMIN_NOTIFY_EMAIL || module.exports.ADMIN_EMAILS[0] || process.env.MAIL_FROM_EMAIL || 'yolia_contacto@gmail.com';