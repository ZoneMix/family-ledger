// Asking the server, with the answer or an error in words. Paths have no slash in front
// ('api/budget'), so the app can also stand in a folder of a site.
import { transport } from './transport.js';

const NO_LOGIN = 401;

function errorIn(text) {
  try {
    return JSON.parse(text).error;
  } catch {
    return '';   // a proxy's own page, not the server's answer
  }
}

export async function send(method, path, body) {
  let answer;
  try {
    answer = await transport(method, path, body);
  } catch (err) {
    throw new Error('no connection', { cause: err });
  }
  if (answer.status === NO_LOGIN) window.location.assign(`login.html${window.location.hash}`);
  if (answer.status >= 400) throw new Error(errorIn(answer.text) || `http ${answer.status}`);
  return answer.text;
}

export const getText = (path) => send('GET', path);
export const getJson = async (path) => JSON.parse(await getText(path));
