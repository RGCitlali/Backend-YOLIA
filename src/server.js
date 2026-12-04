// // // require('dotenv').config();
// // // const express = require('express');
// // // const cors = require('cors');

// // // const authRoutes = require('./routes/auth.routes');
// // // const patientRoutes = require('./routes/patient.routes');
// // // const medicationRoutes = require('./routes/medication.routes');
// // // const studyRoutes = require('./routes/study.routes');
// // // const documentRoutes = require('./routes/document.routes');
// // // const photoRoutes = require('./routes/photo.routes');
// // // const gaitRoutes = require('./routes/gait.routes');
// // // const vitalsRoutes = require('./routes/vitals.routes');
// // // const deviceRoutes = require('./routes/device.routes');
// // // const assistantRoutes = require('./routes/assistant.routes');
// // // const mealRoutes = require('./routes/meal.routes');
// // // const analyticsRoutes = require('./routes/analytics.routes');
// // // const pool = require('./config/db');

// // // const app = express();
// // // app.disable('x-powered-by');
// // // app.use(cors());
// // // app.use(express.json());

// // // app.get('/health', (req, res) => res.json({ status: 'ok' }));

// // // app.use('/auth', authRoutes);
// // // app.use('/patients', patientRoutes);
// // // app.use('/', medicationRoutes);// expone /patients/:id/medications y /medications/:id
// // // app.use('/', studyRoutes); // expone /patients/:id/studies y /studies/:id
// // // app.use('/', documentRoutes); // expone /patients/:id/documents y /documents/:id/file
// // // app.use('/', photoRoutes); // expone /users/me/photo y /patients/:id/photo
// // // app.use('/', gaitRoutes); // expone /patients/:id/gait (velocidad de marcha)
// // // app.use('/', vitalsRoutes); // expone /patients/:id/vitals y /patients/:id/falls
// // // app.use('/', assistantRoutes); // expone /patients/:id/assistant/query y /assistant/logs
// // // app.use('/', mealRoutes); // expone /patients/:id/meals
// // // app.use('/', analyticsRoutes); // expone /patients/:id/analytics/summary
// // // app.use('/', deviceRoutes); // expone /patients/:id/devices y /devices/ingest


// // // app.use((err, req, res, next) => {
// // //   console.error(err);
// // //   res.status(500).json({ error: 'Error interno del servidor' });
// // // });

// // // const PORT = process.env.PORT || 3000;
// // // app.listen(PORT, () => {
// // //   console.log(`YOLIA backend escuchando en http://localhost:${PORT}`);
// // // });

// // // const helmet = require('helmet');
// // // app.use(helmet({
// // //   contentSecurityPolicy: { directives: { defaultSrc: ["'self'"] } },
// // //   hsts: { maxAge: 31536000, includeSubDomains: true }
// // // }));

// // require('dotenv').config();
// // const express = require('express');
// // const cors = require('cors');
// // const path = require('path');

// // const authRoutes = require('./routes/auth.routes');
// // const patientRoutes = require('./routes/patient.routes');
// // const medicationRoutes = require('./routes/medication.routes');
// // const studyRoutes = require('./routes/study.routes');
// // const vitalsRoutes = require('./routes/vitals.routes');
// // const deviceRoutes = require('./routes/device.routes');
// // const assistantRoutes = require('./routes/assistant.routes');
// // const mealRoutes = require('./routes/meal.routes');
// // const analyticsRoutes = require('./routes/analytics.routes');
// // const pool = require('./config/db');
// // const shopRoutes = require('./routes/shop.routes');
// // const { webhook: shopWebhook } = require('./controllers/shopWebhook.controller');

// // const app = express();
// // app.disable('x-powered-by');
// // app.set('trust proxy', 1); // Railway está detrás de un proxy: así req.ip es la IP real
// // app.use(cors());

// // // Webhook de Stripe: necesita el cuerpo SIN procesar para verificar la firma,
// // // por eso va ANTES de express.json().
// // app.post('/shop/webhook', express.raw({ type: 'application/json' }), shopWebhook);

// // app.use(express.json());

// // // Páginas públicas de la tienda: https://TU-BACKEND/tienda/
// // app.use(
// //   '/tienda',
// //   (req, res, next) => {
// //     res.set(
// //       'Content-Security-Policy',
// //       "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
// //     );
// //     res.set('X-Content-Type-Options', 'nosniff');
// //     res.set('Referrer-Policy', 'same-origin');
// //     next();
// //   },
// //   express.static(path.join(__dirname, '..', 'public'), { index: 'index.html' })
// // );

// // app.get('/health', (req, res) => res.json({ status: 'ok' }));

// // app.use('/auth', authRoutes);
// // app.use('/', shopRoutes); // tienda: /shop/* y /billing/* (debe ir antes de las rutas con autenticación global)
// // app.use('/patients', patientRoutes);
// // app.use('/', medicationRoutes);// expone /patients/:id/medications y /medications/:id
// // app.use('/', studyRoutes); // expone /patients/:id/studies y /studies/:id
// // app.use('/', vitalsRoutes); // expone /patients/:id/vitals y /patients/:id/falls
// // app.use('/', assistantRoutes); // expone /patients/:id/assistant/query y /assistant/logs
// // app.use('/', mealRoutes); // expone /patients/:id/meals
// // app.use('/', analyticsRoutes); // expone /patients/:id/analytics/summary
// // app.use('/', deviceRoutes); // expone /patients/:id/devices y /devices/ingest


// // app.use((err, req, res, next) => {
// //   console.error(err);
// //   res.status(500).json({ error: 'Error interno del servidor' });
// // });

// // const PORT = process.env.PORT || 3000;
// // app.listen(PORT, () => {
// //   console.log(`YOLIA backend escuchando en http://localhost:${PORT}`);
// // });

// // const helmet = require('helmet');
// // app.use(helmet({
// //   contentSecurityPolicy: { directives: { defaultSrc: ["'self'"] } },
// //   hsts: { maxAge: 31536000, includeSubDomains: true }
// // }));


// require('dotenv').config();
// const express = require('express');
// const cors = require('cors');
// const path = require('path');

// const authRoutes = require('./routes/auth.routes');
// const patientRoutes = require('./routes/patient.routes');
// const medicationRoutes = require('./routes/medication.routes');
// const studyRoutes = require('./routes/study.routes');
// const vitalsRoutes = require('./routes/vitals.routes');
// const deviceRoutes = require('./routes/device.routes');
// const assistantRoutes = require('./routes/assistant.routes');
// const mealRoutes = require('./routes/meal.routes');
// const analyticsRoutes = require('./routes/analytics.routes');
// const pool = require('./config/db');
// const shopRoutes = require('./routes/shop.routes');
// const { webhook: shopWebhook } = require('./controllers/shopWebhook.controller');
// const renewalJob = require('./services/renewalJob');

// const app = express();
// app.disable('x-powered-by');
// app.set('trust proxy', 1); // Railway está detrás de un proxy: así req.ip es la IP real
// app.use(cors());

// // Webhook de Stripe: necesita el cuerpo SIN procesar para verificar la firma,
// // por eso va ANTES de express.json().
// app.post('/shop/webhook', express.raw({ type: 'application/json' }), shopWebhook);

// app.use(express.json());

// // Páginas públicas de la tienda: https://TU-BACKEND/tienda/
// app.use(
//   '/tienda',
//   (req, res, next) => {
//     res.set(
//       'Content-Security-Policy',
//       "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
//     );
//     res.set('X-Content-Type-Options', 'nosniff');
//     res.set('Referrer-Policy', 'same-origin');
//     next();
//   },
//   express.static(path.join(__dirname, '..', 'public'), { index: 'index.html' })
// );

// app.get('/health', (req, res) => res.json({ status: 'ok' }));

// app.use('/auth', authRoutes);
// app.use('/', shopRoutes); // tienda: /shop/* y /billing/* (debe ir antes de las rutas con autenticación global)
// app.use('/patients', patientRoutes);
// app.use('/', medicationRoutes);// expone /patients/:id/medications y /medications/:id
// app.use('/', studyRoutes); // expone /patients/:id/studies y /studies/:id
// app.use('/', vitalsRoutes); // expone /patients/:id/vitals y /patients/:id/falls
// app.use('/', assistantRoutes); // expone /patients/:id/assistant/query y /assistant/logs
// app.use('/', mealRoutes); // expone /patients/:id/meals
// app.use('/', analyticsRoutes); // expone /patients/:id/analytics/summary
// app.use('/', deviceRoutes); // expone /patients/:id/devices y /devices/ingest


// app.use((err, req, res, next) => {
//   console.error(err);
//   res.status(500).json({ error: 'Error interno del servidor' });
// });

// const PORT = process.env.PORT || 3000;
// app.listen(PORT, () => {
//   console.log(`YOLIA backend escuchando en http://localhost:${PORT}`);
//   renewalJob.start(); // avisos de renovación por correo
// });

// const helmet = require('helmet');
// app.use(helmet({
//   contentSecurityPolicy: { directives: { defaultSrc: ["'self'"] } },
//   hsts: { maxAge: 31536000, includeSubDomains: true }
// }));



require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const authRoutes = require('./routes/auth.routes');
const patientRoutes = require('./routes/patient.routes');
const medicationRoutes = require('./routes/medication.routes');
const studyRoutes = require('./routes/study.routes');
const vitalsRoutes = require('./routes/vitals.routes');
const deviceRoutes = require('./routes/device.routes');
const assistantRoutes = require('./routes/assistant.routes');
const mealRoutes = require('./routes/meal.routes');
const analyticsRoutes = require('./routes/analytics.routes');
const pool = require('./config/db');
const shopRoutes = require('./routes/shop.routes');
const { webhook: shopWebhook } = require('./controllers/shopWebhook.controller');
const renewalJob = require('./services/renewalJob');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // Railway está detrás de un proxy: así req.ip es la IP real
app.use(cors());

// Webhook de Stripe: necesita el cuerpo SIN procesar para verificar la firma,
// por eso va ANTES de express.json().
app.post('/shop/webhook', express.raw({ type: 'application/json' }), shopWebhook);

app.use(express.json());

// Páginas públicas de la tienda: https://TU-BACKEND/tienda/
app.use(
  '/tienda',
  (req, res, next) => {
    res.set(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
    );
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Referrer-Policy', 'same-origin');
    next();
  },
  express.static(path.join(__dirname, '..', 'public'), { index: 'index.html' })
);

app.get('/', (req, res) => res.redirect('/tienda/')); // la página de inicio de YOLIA
app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.use('/auth', authRoutes);
app.use('/', shopRoutes); // tienda: /shop/* y /billing/* (debe ir antes de las rutas con autenticación global)
app.use('/patients', patientRoutes);
app.use('/', medicationRoutes);// expone /patients/:id/medications y /medications/:id
app.use('/', studyRoutes); // expone /patients/:id/studies y /studies/:id
app.use('/', vitalsRoutes); // expone /patients/:id/vitals y /patients/:id/falls
app.use('/', assistantRoutes); // expone /patients/:id/assistant/query y /assistant/logs
app.use('/', mealRoutes); // expone /patients/:id/meals
app.use('/', analyticsRoutes); // expone /patients/:id/analytics/summary
app.use('/', deviceRoutes); // expone /patients/:id/devices y /devices/ingest


app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`YOLIA backend escuchando en http://localhost:${PORT}`);
  renewalJob.start(); // avisos de renovación por correo
});

const helmet = require('helmet');
app.use(helmet({
  contentSecurityPolicy: { directives: { defaultSrc: ["'self'"] } },
  hsts: { maxAge: 31536000, includeSubDomains: true }
}));