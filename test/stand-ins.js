// Puts stand-ins in place of the 2 packages, so the tests need no install. Import it first.
import { registerHooks } from 'node:module';

const STAND_INS = {
  '@actual-app/api': new URL('./engine.js', import.meta.url).href,
  // Takes every call and serves nothing.
  express: 'data:text/javascript,const any = new Proxy(function () {}, { get: () => any, apply: () => any }); export default any;',
};

registerHooks({
  resolve: (name, context, next) => (STAND_INS[name] ? { url: STAND_INS[name], format: 'module', shortCircuit: true } : next(name, context)),
});
