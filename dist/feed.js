// Bound requests and response-body reads, including browsers without AbortSignal.timeout.
export async function fetchFeed(url, {fetchImpl = fetch, timeoutMs = 10000, read = response => response.json()} = {}) {
  const controller = new AbortController();
  let timer;
  try {
    return await Promise.race([
      (async () => {
        const response = await fetchImpl(url, {cache: 'no-store', signal: controller.signal});
        if (!response.ok) throw Error(`Feed returned HTTP ${response.status}`);
        return await read(response);
      })(),
      new Promise((_, reject) => { timer = setTimeout(() => { controller.abort(); reject(Error('Feed timed out')); }, timeoutMs); }),
    ]);
  } finally { clearTimeout(timer); }
}
export function feedFreshness(value, now = Date.now(), maxAgeMs = 3 * 3600000) {
  const generated = Date.parse(value);
  if (!Number.isFinite(generated)) return 'freshness unknown';
  if (generated > now + 5 * 60000) return 'timestamp ahead of clock';
  return now - generated > maxAgeMs ? 'stale snapshot' : 'recent snapshot';
}
