// demo/router.js: the part of Express that src/api.js uses, without Express: app.get(path,
// ...handlers), a :name in a path, req.params, req.query, req.body, res.status(), res.json().

export function createRouter() {
  const routes = [];
  const add = (method) => (path, ...handlers) => {
    const names = [...path.matchAll(/:(\w+)/g)].map(([, name]) => name);
    routes.push({ method, names, pattern: new RegExp(`^${path.replace(/:\w+/g, '([^/]+)')}$`), handlers });
  };

  // Resolves to { status, body } once the last handler is done.
  async function handle(method, url, body) {
    const { pathname, searchParams } = new URL(url, 'http://demo.invalid/');
    const route = routes.find(r => r.method === method && r.pattern.test(pathname));
    if (!route) return { status: 404, body: { error: 'not found' } };
    const values = route.pattern.exec(pathname).slice(1).map(decodeURIComponent);
    const req = { params: Object.fromEntries(route.names.map((name, i) => [name, values[i]])), query: Object.fromEntries(searchParams), body };
    const answer = { status: 200, body: null };
    const res = {
      status(code) { answer.status = code; return res; },
      json(value) { answer.body = value; },
    };
    const run = (i) => route.handlers[i]?.(req, res, () => run(i + 1));
    await run(0);
    return answer;
  }

  return { app: { get: add('GET'), post: add('POST'), patch: add('PATCH') }, handle };
}
