export type SourceErrorKind = 'offline' | 'timeout' | 'limit' | 'badData' | 'server';

// The one error type that every outside source throws.
export class SourceError extends Error {
  constructor(public readonly kind: SourceErrorKind, message: string) {
    super(message);
    this.name = 'SourceError';
  }
}

export type Fetcher = (url: string, options?: { signal?: AbortSignal; headers?: Record<string, string> }) => Promise<Response>;

const TIMEOUT_MS = 15_000;

export async function requestText(url: string, fetcher: Fetcher = fetch, headers?: Record<string, string>): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetcher(url, { signal: controller.signal, ...(headers && { headers }) });
    const text = await response.text();
    if (response.ok) return text;
    const isLimit = response.status === 429 || /limit/i.test(text);
    throw new SourceError(isLimit ? 'limit' : 'server', `Status ${response.status}`);
  } catch (error) {
    if (error instanceof SourceError) throw error;
    throw new SourceError(controller.signal.aborted ? 'timeout' : 'offline', String(error));
  } finally {
    clearTimeout(timer);
  }
}

export async function requestJson(url: string, fetcher?: Fetcher, headers?: Record<string, string>): Promise<unknown> {
  const text = await requestText(url, fetcher, headers);
  try {
    return JSON.parse(text);
  } catch {
    throw new SourceError('badData', 'The answer is not JSON');
  }
}
