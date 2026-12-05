import { isValidCountyCode } from './kenyaCounties.js';

const STORAGE_KEY = 'bsk_county_code';
const DEFAULT_CODE = '047';
const listeners = new Set();

function readInitialCode() {
  try {
    const saved = globalThis.localStorage?.getItem(STORAGE_KEY);
    return isValidCountyCode(saved) ? saved : DEFAULT_CODE;
  } catch {
    return DEFAULT_CODE;
  }
}

let currentCode = readInitialCode();

export function getSelectedCountyCode() {
  return currentCode;
}

export function setSelectedCountyCode(code) {
  if (!isValidCountyCode(code) || code === currentCode) return currentCode;
  currentCode = code;
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, currentCode);
  } catch {
    // ignore storage errors
  }
  for (const fn of listeners) fn(currentCode);
  return currentCode;
}

export function subscribeSelectedCounty(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
