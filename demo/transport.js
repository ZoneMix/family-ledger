// demo/transport.js: stands in for public/js/transport.js in the static demo
// (demo/build.js puts it there). The page answers itself, and a reload starts over.
import { createDemo } from '../demo/answers.js';

const answer = createDemo();

export async function transport(method, path, body) {
  // Copied, as over a network, so the page can never change the budget by accident.
  const { status, body: value } = await answer(method, `/${path}`, structuredClone(body));
  return { status, text: JSON.stringify(value) };
}
