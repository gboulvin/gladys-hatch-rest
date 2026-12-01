// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`): operations a scene author places in
// a scene. Each handler receives the RESOLVED fields and returns the declared
// outputs (scalars). Throwing fails THIS action only. Keys are stored by the
// scenes: never rename one.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import {
  playSound,
  setColor,
  setVolume,
  turnLightOff,
  turnLightOn,
  turnOff,
} from './hatch/shadow.js';
import { SOUNDS } from './hatch/sounds.js';

const logger = createLogger({ name: 'scenes' });

const HEX_COLOR = /^#?([0-9a-f]{6})$/i;

export const SCENE_ACTIONS = {
  // Start a sound, optionally at a given volume.
  async play_sound(service, { fields }) {
    logger.info(`Scene action play_sound <- ${fields.device}`);
    if (!SOUNDS[fields.sound]) {
      throw new Error(`Unknown sound: ${fields.sound}`);
    }
    await service.command(fields.device, () => playSound(fields.sound));
    if (fields.volume !== undefined && fields.volume !== null && fields.volume !== '') {
      await service.command(fields.device, () => setVolume(Number(fields.volume)));
    }
    return { played: true };
  },

  // Light on (optionally a color and a brightness) or off (brightness 0).
  async set_light(service, { fields }) {
    logger.info(`Scene action set_light <- ${fields.device}`);
    const hasBrightness =
      fields.brightness !== undefined && fields.brightness !== null && fields.brightness !== '';
    const brightness = hasBrightness ? Number(fields.brightness) : undefined;
    let color;
    if (fields.color) {
      color = HEX_COLOR.exec(String(fields.color).trim());
      if (!color) {
        throw new Error('The color must look like #FF8800');
      }
    }
    await service.command(fields.device, (state) => {
      if (brightness === 0) {
        return turnLightOff(state);
      }
      if (!color) {
        return turnLightOn(state, brightness);
      }
      const rgb = parseInt(color[1], 16);
      return setColor(state, {
        red: (rgb >> 16) & 0xff,
        green: (rgb >> 8) & 0xff,
        blue: rgb & 0xff,
        brightness: brightness ?? (state.brightness || 100),
      });
    });
    return { applied: true };
  },

  // Stop the sound and the light.
  async turn_off(service, { fields }) {
    logger.info(`Scene action turn_off <- ${fields.device}`);
    await service.command(fields.device, () => turnOff());
    return { stopped: true };
  },
};
