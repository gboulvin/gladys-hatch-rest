// -----------------------------------------------------------------------------
// The running integration: owns the Hatch cloud session and keeps Gladys in
// step with it (devices, states, scene events, connection status, widgets).
// index.js wires the SDK handlers to it; scenes and widgets read it.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { hasCredentials } from './config.js';
import { HatchClient } from './hatch/client.js';
import { buildDiscoveredDevices, deviceExternalId, findThing, statesOf } from './devices/index.js';
import { detectEvents } from './triggers.js';
import { WIDGETS } from './widgets.js';

const logger = createLogger({ name: 'service' });

const STATUS_MESSAGES = {
  missing: {
    en: 'Enter your Hatch account email and password in the configuration.',
    fr: 'Renseignez l’e-mail et le mot de passe de votre compte Hatch dans la configuration.',
    de: 'Geben Sie E-Mail und Passwort Ihres Hatch-Kontos in der Konfiguration ein.',
    es: 'Introduzca el correo y la contraseña de su cuenta Hatch en la configuración.',
  },
  auth: {
    en: 'Hatch refused the email or password. Check them in the configuration.',
    fr: 'Hatch a refusé l’e-mail ou le mot de passe. Vérifiez-les dans la configuration.',
    de: 'Hatch hat E-Mail oder Passwort abgelehnt. Prüfen Sie sie in der Konfiguration.',
    es: 'Hatch rechazó el correo o la contraseña. Compruébelos en la configuración.',
  },
  rate: {
    en: 'Hatch is limiting requests. The integration will retry later.',
    fr: 'Hatch limite les requêtes. L’intégration réessaiera plus tard.',
    de: 'Hatch begrenzt die Anfragen. Die Integration versucht es später erneut.',
    es: 'Hatch limita las solicitudes. La integración lo reintentará más tarde.',
  },
  error: {
    en: 'Cannot reach the Hatch cloud. The integration will retry.',
    fr: 'Impossible de joindre le cloud Hatch. L’intégration réessaiera.',
    de: 'Die Hatch-Cloud ist nicht erreichbar. Die Integration versucht es erneut.',
    es: 'No se puede acceder a la nube de Hatch. La integración lo reintentará.',
  },
};

export function createService(
  gladys,
  { createClient = (options) => new HatchClient(options) } = {},
) {
  let client = null;

  const refreshWidgets = () => {
    for (const key of Object.keys(WIDGETS)) {
      gladys.requestWidgetRefresh(key);
    }
  };

  const things = () => client?.devices ?? [];

  async function onDevices(list) {
    await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, list));
    const states = list.flatMap((thing) => statesOf(gladys, thing, thing.state));
    if (states.length > 0) {
      await gladys.publishStates(states);
    }
    refreshWidgets();
  }

  async function onState(thingName, state, previous) {
    const thing = things().find((candidate) => candidate.thingName === thingName);
    if (!thing) {
      return;
    }
    await gladys.publishStates(statesOf(gladys, thing, state));
    // The first report of a session is a state, not an event.
    if (previous.version > 0) {
      const externalId = deviceExternalId(gladys, thing);
      for (const { key, data } of detectEvents(externalId, thing.name, state, previous)) {
        await gladys.publishSceneEvent(key, data);
      }
    }
    refreshWidgets();
  }

  const guard =
    (label, handler) =>
    (...args) =>
      handler(...args).catch((error) => logger.error(`${label} failed: ${error.message}`));

  return {
    get things() {
      return things();
    },

    find(externalId) {
      return findThing(gladys, things(), externalId);
    },

    /** (Re)start the cloud session with the given config. */
    async configure(config) {
      client?.stop();
      client = null;
      if (!hasCredentials(config)) {
        await gladys.setConnectionStatus(false, STATUS_MESSAGES.missing);
        return;
      }
      client = createClient({ email: config.email, password: config.password });
      client.on('devices', guard('devices', onDevices));
      client.on('state', guard('state', onState));
      client.on(
        'connection',
        guard('connection', (connected, reason) =>
          connected
            ? gladys.setConnectionStatus(true)
            : gladys.setConnectionStatus(false, STATUS_MESSAGES[reason] ?? STATUS_MESSAGES.error),
        ),
      );
      await client.start();
    },

    /**
     * Send a command to a device: `build(state)` returns the desired shadow
     * state. Throws when the device is unknown or the cloud unreachable.
     */
    async command(externalId, build) {
      const thing = this.find(externalId);
      if (!thing) {
        throw new Error(`Unknown device: ${externalId}`);
      }
      await client.command(thing.thingName, build(thing.state));
    },

    stop() {
      client?.stop();
      client = null;
    },
  };
}
