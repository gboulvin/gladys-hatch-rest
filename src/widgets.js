// -----------------------------------------------------------------------------
// Dashboard widget (manifest `widgets`): the Rests at a glance. Declarative
// content, rendered by the Gladys core with its own theme and translations.
// The tiles bound to a device feature are LIVE (the core feeds them); the
// computed rows (connection, current sound) are refreshed by a nudge each time
// a device reports (see service.js).
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { FEATURE, deviceExternalId, featureExternalId } from './devices/index.js';
import { isPlaying, turnOff } from './hatch/shadow.js';
import { SOUNDS, soundKeyById } from './hatch/sounds.js';

const logger = createLogger({ name: 'widgets' });

export const REST_STATUS_WIDGET = 'rest_status';
const ACTIONS = { TURN_OFF: 'turn_off' };

const OFFLINE = { en: 'Offline', fr: 'Hors ligne', de: 'Offline', es: 'Sin conexión' };
const NO_SOUND = { en: 'Off', fr: 'Arrêté', de: 'Aus', es: 'Apagado' };

const soundName = (state) =>
  isPlaying(state) ? (SOUNDS[soundKeyById(state.soundId)]?.name ?? `#${state.soundId}`) : NO_SOUND;

export const WIDGETS = {
  [REST_STATUS_WIDGET]: {
    async get(service, { gladys }) {
      logger.debug(`onWidgetGet <- ${REST_STATUS_WIDGET}`);
      const components = [];
      const things = service.things;
      if (things.length > 0) {
        // The core keeps ONE status list per widget: every device is a row.
        components.push({
          type: 'status',
          items: things.map(({ name, state }) => ({
            label: name.slice(0, 24),
            icon: state.online ? 'moon' : 'wifi-off',
            value: state.online ? soundName(state) : OFFLINE,
            color: !state.online
              ? WIDGET_COLORS.DANGER
              : isPlaying(state)
                ? WIDGET_COLORS.PRIMARY
                : WIDGET_COLORS.NEUTRAL,
          })),
        });
      }
      things.forEach((thing, index) => {
        const label = (text) => ({
          en: `${thing.name} ${text.en}`.slice(0, 24),
          fr: `${thing.name} ${text.fr}`.slice(0, 24),
          de: `${thing.name} ${text.de}`.slice(0, 24),
          es: `${thing.name} ${text.es}`.slice(0, 24),
        });
        components.push({
          type: 'value',
          label: label({ en: 'volume', fr: 'volume', de: 'Lautst.', es: 'volumen' }),
          icon: 'volume-2',
          device_feature: featureExternalId(gladys, thing, FEATURE.VOLUME),
        });
        if (thing.product === 'riotPlus') {
          components.push({
            type: 'value',
            label: label({ en: 'battery', fr: 'batterie', de: 'Akku', es: 'batería' }),
            icon: 'battery',
            device_feature: featureExternalId(gladys, thing, FEATURE.BATTERY),
          });
        }
        // `params` are declared HERE and sent back as-is: the handler never
        // receives user input. Action keys must be unique in a content, hence
        // the index suffix.
        components.push({
          type: 'button',
          label: label({ en: 'off', fr: 'éteindre', de: 'aus', es: 'apagar' }),
          icon: 'power',
          style: 'secondary',
          action: {
            key: `${ACTIONS.TURN_OFF}_${index + 1}`,
            params: { device: deviceExternalId(gladys, thing) },
          },
        });
      });
      if (components.length === 0) {
        components.push({
          type: 'text',
          text: {
            en: 'No Hatch device yet: check the integration configuration.',
            fr: 'Aucun appareil Hatch pour le moment : vérifiez la configuration.',
            de: 'Noch kein Hatch-Gerät: Prüfen Sie die Konfiguration.',
            es: 'Aún no hay dispositivos Hatch: revise la configuración.',
          },
        });
      }
      // Computed rows change with every report, and service.js nudges the
      // widget then: the TTL is only a safety net.
      return { ttl_seconds: 300, components };
    },

    async action(service, { actionKey, params }) {
      logger.info(`onWidgetAction <- ${REST_STATUS_WIDGET}.${actionKey}`);
      if (actionKey.startsWith(`${ACTIONS.TURN_OFF}_`)) {
        await service.command(params.device, () => turnOff());
        return { en: 'Turned off.', fr: 'Éteint.', de: 'Ausgeschaltet.', es: 'Apagado.' };
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};
