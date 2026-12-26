export const SAB_CTRL_BYTES = 32;
export const SAB_DATA_BYTES = 65536;

export const IDX_SIGNAL = 0;
export const IDX_DATA_LEN = 1;
export const IDX_STOP = 2;

export const SIG_WAIT = 0;
export const SIG_READY = 1;
export const SIG_STOP = 2;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

/**
 * Write a JSON-serializable payload into the shared data buffer.
 * Always call before Atomics.store(ctrl, IDX_SIGNAL, SIG_READY).
 */
export function writeJsonToSab(ctrl, dataBytes, obj) {
  const json = JSON.stringify(obj);
  const encoded = encoder.encode(json);
  const len = Math.min(encoded.byteLength, dataBytes.byteLength);
  dataBytes.set(encoded.subarray(0, len), 0);
  Atomics.store(ctrl, IDX_DATA_LEN, len);
  return len;
}

/**
 * Read a JSON payload from the shared data buffer.
 * CRITICAL: Copies bytes via .slice(0, len) into a non-shared Uint8Array
 * because TextDecoder.decode() throws TypeError on SharedArrayBuffer views.
 */
export function readJsonFromSab(ctrl, dataBytes) {
  const len = Atomics.load(ctrl, IDX_DATA_LEN);
  if (len <= 0) return null;
  const copy = dataBytes.slice(0, len);
  const text = decoder.decode(copy);
  return JSON.parse(text);
}
