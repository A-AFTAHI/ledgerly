import dns from 'node:dns/promises';
import net from 'node:net';
import { badRequest, forbidden } from './errors';

const PRIVATE_V4 = [/^127\./, /^10\./, /^192\.168\./, /^169\.254\./, /^0\./];
const PRIVATE_V6 = [/^::1$/, /^fc00:/i, /^fd00:/i, /^fe80:/i];

function isPrivateAddress(ip: string): boolean {
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(ip)) return true;
  if (PRIVATE_V4.some((r) => r.test(ip))) return true;
  if (PRIVATE_V6.some((r) => r.test(ip))) return true;
  return false;
}

// Validate an outbound URL before fetching it, allowing only public http(s)
// destinations.
export async function assertSafeUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw badRequest('Invalid URL');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw badRequest('Only http(s) URLs are allowed');
  }
  const host = url.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.internal')) {
    throw forbidden('Destination host is not allowed');
  }

  let addresses: string[];
  if (net.isIP(host)) {
    addresses = [host];
  } else {
    const resolved = await dns.lookup(host, { all: true });
    addresses = resolved.map((r) => r.address);
  }
  for (const addr of addresses) {
    if (isPrivateAddress(addr)) {
      throw forbidden('Destination host is not allowed');
    }
  }
  return url;
}
