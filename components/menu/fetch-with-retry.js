const RETRIES = 3;
const TIMEOUT_MS = 5000;

/**
 * @param {number} ms
 */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Formats an error including its `cause`, which `fetch` uses for the real reason.
 * @param {unknown} error
 * @returns {string}
 */
export function describeError(error) {
  if (!(error instanceof Error)) {
    return String(error);
  }
  const cause = /** @type {{ code?: string, message?: string } | undefined} */ (
    error.cause
  );
  const detail = cause
    ? [cause.code, cause.message ?? String(cause)].filter(Boolean).join(": ")
    : "";
  return detail ? `${error.message} (${detail})` : error.message;
}

/**
 * Fetches `url`, retrying network errors, HTTP 429 and 5xx with backoff.
 * Returns the last response, which may still be 429/5xx; throws the last network error.
 * @param {string} url
 * @param {RequestInit} [init]
 * @returns {Promise<Response>}
 */
export async function fetchWithRetry(url, init = {}) {
  for (let attempt = 1; ; attempt++) {
    const last = attempt > RETRIES;
    try {
      const res = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (last || (res.status !== 429 && res.status < 500)) {
        return res;
      }
      console.log(
        `\n⚠️ HTTP ${res.status}, retry ${attempt}/${RETRIES} [${url}]`,
      );
    } catch (error) {
      if (last) {
        throw error;
      }
      console.log(
        `\n🔥 ${describeError(error)}, retry ${attempt}/${RETRIES} [${url}]`,
      );
    }
    await sleep(1000 * 2 ** (attempt - 1));
  }
}

/**
 * Like `Promise.all(items.map(fn))`, but runs at most `limit` calls at a time.
 * @template T, R
 * @param {T[]} items
 * @param {number} limit
 * @param {(item: T) => Promise<R>} fn
 * @returns {Promise<R[]>}
 */
export async function mapLimit(items, limit, fn) {
  /** @type {R[]} */
  const results = Array.from({ length: items.length });
  const queue = items.entries();
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      for (const [i, item] of queue) {
        results[i] = await fn(item);
      }
    }),
  );
  return results;
}
