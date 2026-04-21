/**
 * server.js
 * Servidor Node.js (Express) para la Custom Activity de Caleida en Journey Builder.
 *
 * Endpoints requeridos por Journey Builder:
 *   POST /save      → cuando el usuario guarda el journey
 *   POST /validate  → cuando JB valida antes de publicar
 *   POST /publish   → cuando el journey se activa
 *   POST /stop      → cuando el journey se para
 *   POST /execute   → llamado por cada contacto que pasa por la actividad ← CORE
 *
 * Configuración:
 *   PORT              → puerto de escucha (default 3000)
 *   JWT_SECRET        → clave JWT de tu installed package en SFMC
 */

'use strict';

const express    = require('express');
const bodyParser = require('body-parser');
const jwt        = require('jsonwebtoken');
const axios      = require('axios');
const path       = require('path');

const app  = express();
const PORT = process.env.PORT || 3000;

// ── Configuración de campañas Caleida ─────────────────────────────────────────
const CAMPAIGNS = {
  '1': {
    url:    'https://core.api.caleida.io/campaigns/v1/e22088e9-d9b1-41c4-b0fd-ec999c86d61a/users/add_next/',
    apiKey: '4296da01202d47c6854224af73b24e01'
  },
  default: {
    url:    'https://core.api.caleida.io/campaigns/v1/97af03e7-39f7-4a6d-913a-3236cc74a972/users/add_next/',
    apiKey: 'ead5e2bdb92749659d07437d84e1e967'
  }
};

// ── Middlewares ────────────────────────────────────────────────────────────────
app.use(bodyParser.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// CORS para que el iframe de JB pueda cargar el HTML
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

// ── Verificación JWT (opcional pero recomendado) ───────────────────────────────
function verifyJwt(req, res, next) {
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    // Sin secret configurado, pasamos directamente (útil en desarrollo)
    return next();
  }
  try {
    const token = (req.headers.authorization || '').replace('Bearer ', '');
    jwt.verify(token, Buffer.from(jwtSecret, 'base64'), { algorithms: ['HS256'] });
    next();
  } catch (err) {
    console.error('[JWT] Verificación fallida:', err.message);
    return res.status(401).json({ error: 'Token inválido' });
  }
}

// ── Helper: extrae el primer valor de un inArgument array ─────────────────────
function getInArg(inArguments, key) {
  if (!inArguments || !Array.isArray(inArguments)) return '';
  for (const obj of inArguments) {
    if (obj && obj[key] !== undefined) {
      const val = obj[key];
      return (val === null || val === undefined) ? '' : String(val);
    }
  }
  return '';
}

// ── Lifecycle endpoints (Journey Builder los llama, sólo respondemos 200) ─────

app.post('/save', verifyJwt, (req, res) => {
  console.log('[/save] Actividad guardada');
  res.status(200).json({});
});

app.post('/validate', verifyJwt, (req, res) => {
  console.log('[/validate] Validación recibida');
  res.status(200).json({});
});

app.post('/publish', verifyJwt, (req, res) => {
  console.log('[/publish] Journey publicado');
  res.status(200).json({});
});

app.post('/stop', verifyJwt, (req, res) => {
  console.log('[/stop] Journey detenido');
  res.status(200).json({});
});

// ── EXECUTE: llamado por contacto ─────────────────────────────────────────────
app.post('/execute', verifyJwt, async (req, res) => {
  const body = req.body || {};

  // Journey Builder envuelve los datos en body.inArguments
  const inArguments = body.inArguments || [];

  // Helper local
  const get = (key) => getInArg(inArguments, key);

  // Selección de campaña según tipoComunicacion
  const tipoComunicacion = get('lead__tipocomunicacion');
  const campaign = (tipoComunicacion === '1') ? CAMPAIGNS['1'] : CAMPAIGNS.default;

  // Construcción del payload hacia Caleida
  const cabrName = (get('cliente__nombre') + ' ' + get('cliente__apellido')).trim();

  const payload = {
    name:  cabrName,
    email: get('cliente__email'),
    phone: get('cliente__movil'),
    notes: `Lead ${get('lead__tipointeres')} | Canal: ${get('lead__canalcaptacion__descripcion')} | Inmueble: ${get('inmueble__id')}`,
    meta_info: {
      lead__idinteres:                        get('lead__idinteres'),
      lead__tipointeres:                      get('lead__tipointeres'),
      lead__canalcaptacion__id:               get('lead__canalcaptacion__id'),
      lead__canalcaptacion__descripcion:      get('lead__canalcaptacion__descripcion'),

      cliente__idcliente:                     get('cliente__idcliente'),
      cliente__idclienteversion:              get('cliente__idclienteversion'),
      cliente__nombre:                        get('cliente__nombre'),
      cliente__apellido:                      get('cliente__apellido'),
      cliente__email:                         get('cliente__email'),
      cliente__idioma__id:                    get('cliente__idioma__id'),
      cliente__idioma__descripcion:           get('cliente__idioma__descripcion'),
      cliente__tipodocumento__id:             get('cliente__tipodocumento__id'),
      cliente__tipodocumento__descripcion:    get('cliente__tipodocumento__descripcion'),
      cliente__documento:                     get('cliente__documento'),
      cliente__tipocliente__id:               get('cliente__tipocliente__id'),
      cliente__tipocliente__descripcion:      get('cliente__tipocliente__descripcion'),
      cliente__tipocliente__abreviatura:      get('cliente__tipocliente__abreviatura'),
      cliente__movil:                         get('cliente__movil'),

      inmueble__id:                           get('inmueble__id'),
      inmueble__emd:                          get('inmueble__emd'),
      inmueble__tipovivienda__id:             get('inmueble__tipovivienda__id'),
      inmueble__tipovivienda__descripcion:    get('inmueble__tipovivienda__descripcion'),
      inmueble__categoriatipovivienda__id:    get('inmueble__categoriatipovivienda__id'),
      inmueble__categoriatipovivienda__descripcion: get('inmueble__categoriatipovivienda__descripcion'),
      inmueble__precio:                       get('inmueble__precio'),
      inmueble__reformar:                     get('inmueble__reformar'),
      inmueble__direccion:                    get('inmueble__direccion'),
      inmueble__poblacion:                    get('inmueble__poblacion'),
      inmueble__superficieconstruida:         get('inmueble__superficieconstruida'),
      inmueble__totalbanos:                   get('inmueble__totalbanos'),
      inmueble__totaldormitorios:             get('inmueble__totaldormitorios'),
      inmueble__garajeincluido:               get('inmueble__garajeincluido'),
      inmueble__garajevinculado:              get('inmueble__garajevinculado'),
      inmueble__trasteroincluido:             get('inmueble__trasteroincluido'),
      inmueble__trasterovinculado:            get('inmueble__trasterovinculado'),
      inmueble__origenproducto__id:           get('inmueble__origenproducto__id'),
      inmueble__origenproducto__descripcion:  get('inmueble__origenproducto__descripcion'),
      inmueble__url:                          get('inmueble__url'),
      inmueble__ibi:                          get('inmueble__ibi'),
      inmueble__oferta:                       get('inmueble__oferta'),
      inmueble__superficieutil:               get('inmueble__superficieutil'),
      inmueble__anoconstruccion:              get('inmueble__anoconstruccion'),
      inmueble__esventaflash:                 get('inmueble__esventaflash'),
      inmueble__refcatastral:                 get('inmueble__refcatastral'),
      inmueble__situacioninmueble__id:        get('inmueble__situacioninmueble__id'),
      inmueble__situacioninmueble__descripcion: get('inmueble__situacioninmueble__descripcion'),
      idrequest:                              get('idrequest'),
      inmueble__tipoventaalquiler:            get('inmueble__tipoventaalquiler'),
      inmueble__gastoscomunidad:              get('inmueble__gastoscomunidad'),
      inmueble__descripcionweb:               get('inmueble__descripcionweb')
    }
  };

  const logCtx = {
    idrequest:  get('idrequest'),
    idinteres:  get('lead__idinteres'),
    idcliente:  get('cliente__idcliente'),
    campana:    tipoComunicacion === '1' ? 'Principal (tipo 1)' : 'Secundaria (tipo 2+)'
  };

  console.log('[/execute] Procesando contacto:', logCtx);

  try {
    const response = await axios.post(campaign.url, payload, {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'X-API-KEY': campaign.apiKey
      },
      timeout: 10000
    });

    console.log('[/execute] ✓ Caleida respondió:', response.status, logCtx);

    // Journey Builder requiere HTTP 200 para marcar la actividad como correcta
    return res.status(200).json({
      status:   'ok',
      calidaStatus: response.status,
      logCtx
    });

  } catch (err) {
    const status  = err.response ? err.response.status  : 'NETWORK_ERROR';
    const data    = err.response ? err.response.data    : err.message;

    console.error('[/execute] ✗ Error llamando Caleida:', status, data, logCtx);

    // Devolvemos 200 igualmente para que JB no reintente indefinidamente.
    // El error queda registrado en los logs del servidor.
    return res.status(200).json({
      status:  'error',
      calidaStatus: status,
      detail:  data,
      logCtx
    });
  }
});

// ── Start ──────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`[Caleida Custom Activity] Servidor escuchando en http://localhost:${PORT}`);
});

module.exports = app;
