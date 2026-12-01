// -----------------------------------------------------------------------------
// Sounds of the Hatch Rest 2nd gen (IoT) family. The ids and wav URLs come from
// the open-source hatch_rest_api library used by the Home Assistant integration
// (the device wants the URL along with the id). Keys are stored in scenes:
// never rename one.
// -----------------------------------------------------------------------------

const CDN = 'https://assets.ctfassets.net/hlsdh3zwyrtx/';

export const NO_SOUND_ID = 19998;

export const SOUNDS = {
  brown_noise: {
    id: 10200,
    name: { en: 'Brown noise', fr: 'Bruit brun', de: 'Braunes Rauschen', es: 'Ruido marrón' },
    url: `${CDN}Bqk8q7mjFcSa8B1Ovgllp/e9701ae7df057a31b89a4cd2830ef0dc/Brown_Noise_2_20210412.wav`,
  },
  white_noise: {
    id: 10137,
    name: { en: 'White noise', fr: 'Bruit blanc', de: 'Weißes Rauschen', es: 'Ruido blanco' },
    url: `${CDN}2XkUiUT4vu1E69WMT3bxPo/099169855661de3b439135ad2fbd8098/003_pinknoise16.wav`,
  },
  ocean: {
    id: 10138,
    name: { en: 'Ocean', fr: 'Océan', de: 'Ozean', es: 'Océano' },
    url: `${CDN}3R5xnLn3hFpC6LGyDemp2U/15bab94907d16d34aaf5ce3cf5f27624/Crashing_Ocean_Waves_20210412.wav`,
  },
  thunderstorm: {
    id: 10146,
    name: { en: 'Thunderstorm', fr: 'Orage', de: 'Gewitter', es: 'Tormenta' },
    url: `${CDN}6orVWuV5mD15gNXHrBMgk4/ec9c0dab057698072870efc72d8d41fa/Thunderstorm_20210412.wav`,
  },
  rain: {
    id: 10139,
    name: { en: 'Rain', fr: 'Pluie', de: 'Regen', es: 'Lluvia' },
    url: `${CDN}2K1xgB9CuO4tWuIxAOQ9p3/0d70a8f8b39d9f35c775f4e83923228f/Steady_Rain_20210412.wav`,
  },
  water: {
    id: 10142,
    name: { en: 'Water', fr: 'Eau', de: 'Wasser', es: 'Agua' },
    url: `${CDN}6SZPz15cBTaKWiXEtH2hwh/93f26a88f355bf4ca57f2a24fd6af510/002_waterstreamsmallclose16.wav`,
  },
  wind: {
    id: 10141,
    name: { en: 'Wind', fr: 'Vent', de: 'Wind', es: 'Viento' },
    url: `${CDN}6PG39YsVGqAE8CXdUZ2LJV/e869572e1a7423c086dfcaedda33a868/006_wind16.wav`,
  },
  heartbeat: {
    id: 10144,
    name: { en: 'Heartbeat', fr: 'Battements de cœur', de: 'Herzschlag', es: 'Latido' },
    url: `${CDN}2DydcI6HZ5KsqtnLWlSoNr/f2e93d60ffa12cf5fb303ed010e5df1d/001_heartbeat.wav`,
  },
  vacuum: {
    id: 10198,
    name: { en: 'Vacuum', fr: 'Aspirateur', de: 'Staubsauger', es: 'Aspiradora' },
    url: `${CDN}5mg3e3BtpIn0YaQfOVVNRJ/528e94cfd7232481637fd3ce7c7141f2/Industrial_Vacuum_Cleaner_20191220.wav`,
  },
  dryer: {
    id: 10143,
    name: { en: 'Dryer', fr: 'Sèche-linge', de: 'Trockner', es: 'Secadora' },
    url: `${CDN}4BsUei9xw0Qd1qrLOiPUCg/dc159c335c3fefa5c684b75e155eeed3/004_dryerclothes16.wav`,
  },
  fan: {
    id: 10145,
    name: { en: 'Fan', fr: 'Ventilateur', de: 'Ventilator', es: 'Ventilador' },
    url: `${CDN}ndDbe0uTgVEiTBukiSIVP/14aede254b6bbfcff108c18b76d75f6a/FanNoise_20191122.wav`,
  },
  forest_lake: {
    id: 10082,
    name: { en: 'Forest lake', fr: 'Lac en forêt', de: 'Waldsee', es: 'Lago en el bosque' },
    url: 'https://downloads.ctfassets.net/hlsdh3zwyrtx/2WgzZNttwX5RK4twPtMCsS/64de4333300711282b42046020fc3aa0/Forest_Lake_20191220.wav',
  },
  calm_sea: {
    id: 10056,
    name: { en: 'Calm sea', fr: 'Mer calme', de: 'Ruhige See', es: 'Mar en calma' },
    url: `${CDN}1LelwPIVm5YZle7WP42u2X/b26f1d8a35b4c083a0bb65c9e323b7a7/Calm_Sea_20191220.wav`,
  },
  crickets: {
    id: 10148,
    name: { en: 'Crickets', fr: 'Grillons', de: 'Grillen', es: 'Grillos' },
    url: `${CDN}5X1S7xtEHyZab67wRbsEda/92f8bc6c927a384bd2262ebc6999465a/010_crickets16.wav`,
  },
  campfire_lake: {
    id: 10195,
    name: { en: 'Campfire by the lake', fr: 'Feu de camp', de: 'Lagerfeuer', es: 'Fogata' },
    url: `${CDN}6Gb9MNlL9VcMcUmo4jzCSv/c457b63210359467e729fe7c1d624edd/Campfire_Lake_2_20210412.wav`,
  },
  birds: {
    id: 10140,
    name: { en: 'Birds', fr: 'Oiseaux', de: 'Vögel', es: 'Pájaros' },
    url: `${CDN}7zIxpw8gUhJQeI7fLaxNpz/0da0956663ac277e30886b256b1ade08/Morning_Birds_20210412.wav`,
  },
  brahms: {
    id: 10192,
    name: {
      en: "Brahms' lullaby",
      fr: 'Berceuse de Brahms',
      de: 'Brahms-Wiegenlied',
      es: 'Nana de Brahms',
    },
    url: `${CDN}2XXRwK0Xqw1KLBr28RIkSe/ee6af976c9980823389134eeded7f07b/011_brahms16.wav`,
  },
  twinkle: {
    id: 10193,
    name: { en: 'Twinkle twinkle', fr: 'Brille, brille', de: 'Twinkle Twinkle', es: 'Estrellita' },
    url: `${CDN}69qMR6Wp2hPD7gk7hSfRl5/25af4cefe997d5ba4070e71ae21e7eb3/013_twinkle16.wav`,
  },
  rock_a_bye: {
    id: 10194,
    name: { en: 'Rock-a-bye baby', fr: 'Dodo, mon bébé', de: 'Schlaf, Kindlein', es: 'Arrorró' },
    url: `${CDN}7lY2LJerpBhO7vravoQ14J/debcf202883c61eaa384ee826dec4026/014_rockabye16.wav`,
  },
};

export const DEFAULT_SOUND = 'white_noise';

export const soundKeyById = (id) => Object.keys(SOUNDS).find((key) => SOUNDS[key].id === id);
