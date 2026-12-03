const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const cfg = require('../config/shop');
require('dotenv').config();

// Si viene un token válido identifica al usuario; si no, deja pasar como invitado.
function optionalAuth(req, res, next) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    try {
      req.user = jwt.verify(header.split(' ')[1], process.env.JWT_SECRET);
    } catch (_) {
      /* token inválido: se trata como invitado */
    }
  }
  next();
}

// Solo los correos de SHOP_ADMIN_EMAILS administran pedidos y reembolsos.
// No se usa el rol "admin" porque /auth/register permite crearlo libremente.
async function requireShopAdmin(req, res, next) {
  try {
    const [rows] = await pool.query('SELECT email FROM users WHERE id = ? AND is_active = 1', [req.user.id]);
    const email = rows.length ? String(rows[0].email).toLowerCase() : '';
    if (!email || !cfg.ADMIN_EMAILS.includes(email)) {
      return res.status(403).json({ error: 'Acción reservada a la administración de YOLIA' });
    }
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error de autorización' });
  }
}

// Límite simple por IP para no saturar la creación de pagos.
const hits = new Map();
function rateLimit(max, windowMs) {
  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip;
    const list = (hits.get(key) || []).filter((t) => now - t < windowMs);
    if (list.length >= max) {
      return res.status(429).json({ error: 'Demasiados intentos. Espera un minuto e inténtalo de nuevo.' });
    }
    list.push(now);
    hits.set(key, list);
    next();
  };
}

module.exports = { optionalAuth, requireShopAdmin, rateLimit };