// Stands in for fetch. Gives the same answer to every request.
export function fakeFetch(body: unknown, status = 200) {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  return jest.fn(async (_url: unknown, _options?: unknown) =>
    ({ ok: status >= 200 && status < 300, status, text: async () => text }) as Response);
}
