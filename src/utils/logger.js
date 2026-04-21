// src/utils/logger.js
// Central debug logger. Set localStorage.debug = '*' in browser console to enable all logs.
// Set localStorage.debug = 'graph,algorithms' to enable specific namespaces.
// Set localStorage.debug = '' to silence everything.

const enabledNamespaces = (() => {
  try {
    return (localStorage.getItem('debug') || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
})();

const allEnabled = enabledNamespaces.includes('*');

export function createLogger(namespace) {
  const isEnabled = allEnabled || enabledNamespaces.includes(namespace);

  const log = (...args) => isEnabled && console.log(`[${namespace}]`, ...args);
  const warn = (...args) => isEnabled && console.warn(`[${namespace}]`, ...args);
  const error = (...args) => console.error(`[${namespace}]`, ...args);
  const group = (label, fn) => {
    if (!isEnabled) {
      fn();
      return;
    }
    console.group(`[${namespace}] ${label}`);
    fn();
    console.groupEnd();
  };
  const time = (label) => isEnabled && console.time(`[${namespace}] ${label}`);
  const timeEnd = (label) => isEnabled && console.timeEnd(`[${namespace}] ${label}`);

  return { log, warn, error, group, time, timeEnd };
}
