// -----------------------------------------------------------------------------
// HTTP side of the Hatch cloud: login, device list, and the AWS credentials
// used to reach the devices over AWS IoT. Endpoints follow the open-source
// hatch_rest_api library (the Home Assistant integration's backend). `fetch`
// is injectable so the tests never touch the network. Never log the password,
// the token or the AWS credentials.
// -----------------------------------------------------------------------------

const API_URL = 'https://data.hatchbaby.com/';
// `fetch` alone waits up to 5 minutes for a silent server: every request gives
// up after this delay.
export const REQUEST_TIMEOUT_MS = 15_000;

// IoT products this integration drives: Rest 2nd gen and Rest+ 2nd gen.
export const SUPPORTED_PRODUCTS = ['riot', 'riotPlus'];

export class AuthError extends Error {}
export class RateLimitError extends Error {}

async function readJson(response) {
  if (response.status === 429) {
    throw new RateLimitError('Hatch rate limit reached');
  }
  let body;
  try {
    body = await response.json();
  } catch (err) {
    // A body cut by the deadline is a timeout, not an invalid answer.
    if (err?.name === 'TimeoutError') throw err;
    throw new Error(`Invalid response from Hatch (HTTP ${response.status})`, { cause: err });
  }
  return body;
}

function hatchResult(body, what) {
  if (body?.status === 'success') {
    return body;
  }
  // The API answers errorCode 1001 (as a string or a number) for a bad session
  // and for wrong credentials alike.
  if (String(body?.errorCode) === '1001') {
    throw new AuthError(`Hatch refused the ${what}`);
  }
  throw new Error(`Hatch API error during ${what}`);
}

export function createHatchApi({ fetchImpl = fetch } = {}) {
  const get = async (path, token, params = {}) => {
    const url = new URL(path, API_URL);
    for (const [key, values] of Object.entries(params)) {
      for (const value of [].concat(values)) {
        url.searchParams.append(key, value);
      }
    }
    return readJson(
      await fetchImpl(url, {
        headers: { 'X-HatchBaby-Auth': token, 'User-Agent': 'gladys' },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      }),
    );
  };

  return {
    async login(email, password) {
      const response = await fetchImpl(new URL('public/v1/login', API_URL), {
        method: 'POST',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'gladys' },
        body: JSON.stringify({ email, password }),
      });
      const body = hatchResult(await readJson(response), 'login');
      if (!body.token) {
        throw new AuthError('Hatch returned no token');
      }
      return body.token;
    },

    /** The account's supported devices: `{ name, thingName, macAddress, product }`. */
    async iotDevices(token) {
      const body = await get('service/app/iotDevice/v2/fetch', token, {
        iotProducts: SUPPORTED_PRODUCTS,
      });
      return hatchResult(body, 'device list').payload.filter((device) =>
        SUPPORTED_PRODUCTS.includes(device.product),
      );
    },

    /** Region, Cognito identity id/token and the AWS IoT endpoint. */
    async awsToken(token) {
      const body = await get('service/app/restPlus/token/v1/fetch', token);
      return hatchResult(body, 'AWS token').payload;
    },

    /** Exchange the Cognito identity for temporary AWS credentials. */
    async awsCredentials({ region, identityId, token }) {
      const response = await fetchImpl(`https://cognito-identity.${region}.amazonaws.com`, {
        method: 'POST',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        headers: {
          'Content-Type': 'application/x-amz-json-1.1',
          'X-Amz-Target': 'AWSCognitoIdentityService.GetCredentialsForIdentity',
        },
        body: JSON.stringify({
          IdentityId: identityId,
          Logins: { 'cognito-identity.amazonaws.com': token },
        }),
      });
      if (!response.ok) {
        throw new Error(`AWS credentials refused (HTTP ${response.status})`);
      }
      const { Credentials: credentials } = await response.json();
      return {
        accessKeyId: credentials.AccessKeyId,
        secretKey: credentials.SecretKey,
        sessionToken: credentials.SessionToken,
        // Cognito sends the expiry in epoch seconds.
        expiresAt: Number(credentials.Expiration) * 1000,
      };
    },
  };
}
