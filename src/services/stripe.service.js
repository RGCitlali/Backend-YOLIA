require('dotenv').config();
const Stripe = require('stripe');

if (!process.env.STRIPE_SECRET_KEY) {
  console.warn('[STRIPE] Falta la variable STRIPE_SECRET_KEY: la tienda no podrá cobrar.');
}

// Versión de API fija para que el formato de las respuestas no cambie solo.
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_missing', {
  apiVersion: '2024-06-20',
  maxNetworkRetries: 2,
});

module.exports = stripe;