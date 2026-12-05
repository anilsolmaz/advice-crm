// lib/security/clientIp.ts
// Client IP extraction, normalization, and IPv4/CIDR allowlist matching.

const IPV4_REGEX = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
const IPV6_BASIC_REGEX = /^[0-9a-fA-F:]+$/;

/**
 * Normalizes a raw IP address string:
 * - Trims whitespace
 * - Strips surrounding brackets [...]
 * - Strips ::ffff: IPv4-mapped IPv6 prefix
 * - Strips :port suffix on IPv4 addresses
 */
export function normalizeIp(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let value = raw.trim();
  if (!value) return null;

  if (value.startsWith("[") && value.includes("]")) {
    const endBracket = value.indexOf("]");
    value = value.slice(1, endBracket).trim();
  }

  if (value.toLowerCase().startsWith("::ffff:")) {
    value = value.slice(7).trim();
  }

  // Strip :port on IPv4 strings (only when there is a single colon and valid IPv4 before it)
  const firstColon = value.indexOf(":");
  if (firstColon !== -1 && value.indexOf(":", firstColon + 1) === -1) {
    const candidate = value.slice(0, firstColon);
    if (isValidIpv4(candidate)) {
      value = candidate;
    }
  }

  return value || null;
}

/**
 * Extracts the client IP from request headers.
 * Priority order (spoof-resistant behind Nginx setting X-Real-IP $remote_addr):
 * 1. cf-connecting-ip
 * 2. x-real-ip
 * 3. First value of x-forwarded-for
 */
export function getClientIpFromHeaders(headerStore: {
  get(name: string): string | null;
}): string | null {
  const cfIp = normalizeIp(headerStore.get("cf-connecting-ip"));
  if (cfIp) return cfIp;

  const realIp = normalizeIp(headerStore.get("x-real-ip"));
  if (realIp) return realIp;

  const forwardedFor = headerStore.get("x-forwarded-for");
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0];
    const normalized = normalizeIp(first);
    if (normalized) return normalized;
  }

  return null;
}

export function isValidIpv4(ip: string): boolean {
  const match = IPV4_REGEX.exec(ip.trim());
  if (!match) return false;
  for (let i = 1; i <= 4; i++) {
    const octet = Number(match[i]);
    if (!Number.isInteger(octet) || octet < 0 || octet > 255) {
      return false;
    }
  }
  return true;
}

export function isValidIpOrCidr(entry: string): boolean {
  const trimmed = entry.trim();
  if (!trimmed) return false;

  if (trimmed.includes("/")) {
    const parts = trimmed.split("/");
    if (parts.length !== 2) return false;
    const [ipPart, prefixPart] = parts;
    const normalizedIp = normalizeIp(ipPart);
    if (!normalizedIp || !isValidIpv4(normalizedIp)) return false;
    if (!/^\d{1,2}$/.test(prefixPart)) return false;
    const prefix = Number(prefixPart);
    return Number.isInteger(prefix) && prefix >= 0 && prefix <= 32;
  }

  const normalized = normalizeIp(trimmed);
  if (!normalized) return false;

  if (isValidIpv4(normalized)) return true;

  // Basic IPv6 literal check: hex/colons and at least 2 colons
  const colonCount = (normalized.match(/:/g) || []).length;
  return colonCount >= 2 && IPV6_BASIC_REGEX.test(normalized);
}

function ipv4ToUint32(ip: string): number {
  const parts = ip.split(".").map((p) => Number(p));
  return (
    ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0
  );
}

export function isIpAllowed(
  clientIp: string | null,
  allowedList: string[],
): boolean {
  const normalizedClient = normalizeIp(clientIp);
  if (!normalizedClient) return false;

  const clientIsV4 = isValidIpv4(normalizedClient);
  const clientInt = clientIsV4 ? ipv4ToUint32(normalizedClient) : 0;

  for (const rawEntry of allowedList) {
    const entry = rawEntry.trim();
    if (!entry) continue;

    if (entry.includes("/")) {
      if (!clientIsV4) continue;
      const parts = entry.split("/");
      if (parts.length !== 2) continue;
      const netIp = normalizeIp(parts[0]);
      const prefixLen = Number(parts[1]);
      if (
        !netIp ||
        !isValidIpv4(netIp) ||
        !Number.isInteger(prefixLen) ||
        prefixLen < 0 ||
        prefixLen > 32
      ) {
        continue;
      }
      if (prefixLen === 0) return true;
      if (prefixLen === 32) {
        if (normalizedClient === netIp) return true;
        continue;
      }
      const netInt = ipv4ToUint32(netIp);
      const mask = (0xffffffff << (32 - prefixLen)) >>> 0;
      if (((clientInt & mask) >>> 0) === ((netInt & mask) >>> 0)) {
        return true;
      }
      continue;
    }

    const normalizedEntry = normalizeIp(entry);
    if (!normalizedEntry) continue;
    if (normalizedClient.toLowerCase() === normalizedEntry.toLowerCase()) {
      return true;
    }
  }

  return false;
}
