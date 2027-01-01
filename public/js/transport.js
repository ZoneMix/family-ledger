// The only place that asks the server for anything. The static demo ships
// demo/transport.js in its place, which answers from memory.
export async function transport(method, path, body) {
  const isJson = body !== undefined;
  const res = await fetch(path, {
    method,
    cache: 'no-store',
    headers: { Accept: 'application/json', ...(isJson && { 'Content-Type': 'application/json' }) },
    body: isJson ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, text: await res.text() };
}
