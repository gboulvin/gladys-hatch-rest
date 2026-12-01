// -----------------------------------------------------------------------------
// AWS Signature V4, query-string flavour, for the AWS IoT MQTT-over-WebSocket
// endpoint. A browser-style WebSocket cannot set headers, so the signature
// travels in the URL. AWS IoT wants the session token appended AFTER signing.
// -----------------------------------------------------------------------------

import { createHash, createHmac } from 'node:crypto';

const hmac = (key, data) => createHmac('sha256', key).update(data).digest();
const sha256Hex = (data) => createHash('sha256').update(data).digest('hex');

const encode = (value) =>
  encodeURIComponent(value).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );

/**
 * @param {{endpoint: string, region: string, credentials: {accessKeyId: string, secretKey: string, sessionToken: string}, now?: Date}} options
 * @returns {string} a `wss://` URL for the IoT endpoint
 */
export function presignIotWebSocketUrl({ endpoint, region, credentials, now = new Date() }) {
  const service = 'iotdevicegateway';
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, ''); // 20260101T120000Z
  const dateStamp = amzDate.slice(0, 8);
  const scope = `${dateStamp}/${region}/${service}/aws4_request`;

  const query = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${credentials.accessKeyId}/${scope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-SignedHeaders': 'host',
  };
  const canonicalQuery = Object.keys(query)
    .sort()
    .map((key) => `${encode(key)}=${encode(query[key])}`)
    .join('&');
  const canonicalRequest = [
    'GET',
    '/mqtt',
    canonicalQuery,
    `host:${endpoint}\n`,
    'host',
    sha256Hex(''),
  ].join('\n');
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256Hex(canonicalRequest)].join('\n');

  let key = hmac(`AWS4${credentials.secretKey}`, dateStamp);
  for (const part of [region, service, 'aws4_request']) {
    key = hmac(key, part);
  }
  const signature = createHmac('sha256', key).update(stringToSign).digest('hex');

  return (
    `wss://${endpoint}/mqtt?${canonicalQuery}&X-Amz-Signature=${signature}` +
    `&X-Amz-Security-Token=${encode(credentials.sessionToken)}`
  );
}
