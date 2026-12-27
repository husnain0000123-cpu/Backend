import { z } from 'zod';

// The server sends requests to this address, so only the push services of the known browsers are accepted.
const HOSTS = /^(fcm\.googleapis\.com|android\.googleapis\.com|jmt17\.google\.com|([a-z\d-]+\.)*push\.services\.mozilla\.com|([a-z\d-]+\.)*push\.apple\.com|([a-z\d-]+\.)*notify\.windows\.com)$/;
const endpoint = z.string().max(1000).refine((value) => {
  const url = URL.canParse(value) ? new URL(value) : null;
  return url?.protocol === 'https:' && !url.port && !url.username && HOSTS.test(url.hostname);
}, 'This browser is not supported.');
const key = (length) => z.string().regex(new RegExp(`^[\\w-]{${length}}=*$`), 'Invalid key.');

export const subscription = z.object({ endpoint, keys: z.object({ p256dh: key(87), auth: key(22) }) });
export const unsubscribe = z.object({ endpoint: z.string().max(1000) });
