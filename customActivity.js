/**
 * customActivity.js
 * Maneja la comunicación entre el iframe de configuración y Journey Builder
 * mediante la librería Postmonger.
 */

(function () {
  'use strict';

  var connection = new Postmonger.Session();
  var activityData = {};
  var initialized = false;

  // ── Lifecycle events recibidos de Journey Builder ──────────────────────────

  /**
   * Journey Builder pasa los datos guardados previamente (si los hay)
   */
  connection.on('initActivity', function (data) {
    if (data) {
      activityData = data;
    }

    // Si ya teníamos una campaña guardada, la restauramos en la UI
    if (
      activityData &&
      activityData.arguments &&
      activityData.arguments.execute &&
      activityData.arguments.execute.inArguments &&
      activityData.arguments.execute.inArguments.length > 0
    ) {
      var meta = activityData.metaData || {};
      var savedCampaign = meta.selectedCampaign;
      if (savedCampaign) {
        if (typeof selectCampaign === 'function') {
          selectCampaign(savedCampaign);
        }
      }
    }

    initialized = true;
    connection.trigger('ready'); // Le decimos a JB que estamos listos
  });

  /**
   * Señal de que el modal está siendo mostrado (se puede refrescar la UI)
   */
  connection.on('requestedTokens', function (tokens) {
    // Guardamos el token JWT si fuera necesario para llamadas adicionales
    activityData._tokens = tokens;
  });

  // ── Acciones del usuario ───────────────────────────────────────────────────

  /**
   * El usuario pulsa "Guardar actividad"
   */
  document.addEventListener('DOMContentLoaded', function () {

    document.getElementById('btnSave').addEventListener('click', function () {
      if (!selectedCampaign) {
        setStatus('err', 'Debes seleccionar una campaña antes de guardar.');
        return;
      }
      saveActivity();
    });

    document.getElementById('btnCancel').addEventListener('click', function () {
      connection.trigger('requestedInteraction', 'cancel');
    });

  });

  // ── Guardar ───────────────────────────────────────────────────────────────

  function saveActivity() {
    setStatus('loading', 'Guardando configuración…');

    // Montamos el payload de inArguments con todos los campos de la DE
    var inArgs = buildInArguments();

    var payload = {
      name: 'Caleida – Envío de Lead',
      arguments: {
        execute: {
          inArguments: inArgs,
          outArguments: []
        }
      },
      configurationArguments: {
        campaignType: selectedCampaign
      },
      metaData: {
        selectedCampaign: selectedCampaign,
        isConfigured: true
      }
    };

    // Notificamos a Journey Builder con los datos de la actividad
    connection.trigger('updateActivity', payload);

    setStatus('ok', '✓ Configuración guardada correctamente.');
  }

  // ── Construcción de inArguments ───────────────────────────────────────────

  function buildInArguments() {
    var deAlias = 'DE_Envio_Caleida'; // Alias de la DE en el Journey

    var fields = [
      'lead__idinteres',
      'lead__tipointeres',
      'lead__tipocomunicacion',
      'lead__canalcaptacion__id',
      'lead__canalcaptacion__descripcion',
      'cliente__idcliente',
      'cliente__idclienteversion',
      'cliente__nombre',
      'cliente__apellido',
      'cliente__email',
      'cliente__idioma__id',
      'cliente__idioma__descripcion',
      'cliente__tipodocumento__id',
      'cliente__tipodocumento__descripcion',
      'cliente__documento',
      'cliente__tipocliente__id',
      'cliente__tipocliente__descripcion',
      'cliente__tipocliente__abreviatura',
      'cliente__movil',
      'inmueble__id',
      'inmueble__emd',
      'inmueble__tipovivienda__id',
      'inmueble__tipovivienda__descripcion',
      'inmueble__categoriatipovivienda__id',
      'inmueble__categoriatipovivienda__descripcion',
      'inmueble__precio',
      'inmueble__reformar',
      'inmueble__direccion',
      'inmueble__poblacion',
      'inmueble__superficieconstruida',
      'inmueble__totalbanos',
      'inmueble__totaldormitorios',
      'inmueble__garajeincluido',
      'inmueble__garajevinculado',
      'inmueble__trasteroincluido',
      'inmueble__trasterovinculado',
      'inmueble__origenproducto__id',
      'inmueble__origenproducto__descripcion',
      'inmueble__url',
      'inmueble__ibi',
      'inmueble__oferta',
      'inmueble__superficieutil',
      'inmueble__anoconstruccion',
      'inmueble__esventaflash',
      'inmueble__refcatastral',
      'inmueble__situacioninmueble__id',
      'inmueble__situacioninmueble__descripcion',
      'inmueble__tipoventaalquiler',
      'inmueble__gastoscomunidad',
      'inmueble__descripcionweb',
      'idrequest'
    ];

    return fields.map(function (field) {
      var arg = {};
      arg[field] = '{{Contact.Attribute.' + deAlias + '.' + field + '}}';
      return arg;
    });
  }

}());
