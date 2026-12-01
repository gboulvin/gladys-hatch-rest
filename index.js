// -----------------------------------------------------------------------------
// Entry point of the Hatch Rest integration: SDK wiring only. The cloud session
// and the Gladys publications live in src/service.js; handlers are registered
// BEFORE connect().
//
// Environment variables provided by the Gladys supervisor (read by the SDK):
//   GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN, GLADYS_INTEGRATION_SELECTOR
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { buildDiscoveredDevices, commandFor } from './src/devices/index.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { createService } from './src/service.js';
import { WIDGETS } from './src/widgets.js';

const gladys = new GladysIntegration();
const service = createService(gladys);

// --- Discovery: Gladys asks for the list of devices --------------------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing discovered devices');
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, service.things));
});

// --- Command: the user acts on a controllable feature ------------------------
gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  // Throwing sends a success:false acknowledgement to Gladys.
  await service.command(device.external_id, () => {
    const thing = service.find(device.external_id);
    const desired = commandFor(gladys, thing, feature.external_id, value);
    if (!desired) {
      throw new Error(`Feature ${feature.external_id} cannot be commanded`);
    }
    return desired;
  });
});

// --- Scene actions -------------------------------------------------------------
// Scene TRIGGERS need no handler: the service fires them with publishSceneEvent.
for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(service, { fields }));
}

// --- Dashboard widgets ---------------------------------------------------------
for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(service, { ...request, gladys }));
  gladys.onWidgetAction(widgetKey, (actionKey, params) =>
    widget.action(service, { actionKey, params }),
  );
}

// --- Manifest action: reconnect and re-read the devices of the account -------
gladys.onAction('refresh', async () => {
  await service.configure(normalizeConfig(await gladys.getConfig()));
  const count = service.things.length;
  return {
    en: `${count} Hatch device(s) found.`,
    fr: `${count} appareil(s) Hatch trouvé(s).`,
    de: `${count} Hatch-Gerät(e) gefunden.`,
    es: `${count} dispositivo(s) Hatch encontrado(s).`,
  };
});

// --- Configuration updated by the user ---------------------------------------
gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> restarting the Hatch session');
  await service.configure(normalizeConfig(newConfig));
});

// --- Connection lifecycle ----------------------------------------------------
gladys.on('connected', async () => {
  try {
    await service.configure(normalizeConfig(await gladys.getConfig()));
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'Initialization failed, check the integration logs.',
        fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
        de: 'Initialisierung fehlgeschlagen, siehe Logs der Integration.',
        es: 'La inicialización falló, consulte los registros de la integración.',
      })
      .catch(() => {});
  }
});

// --- Graceful shutdown -------------------------------------------------------
gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
  service.stop();
});

logger.info('Starting the Hatch Rest integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
