// SHA-256 that works in Node and in the browser (Web Crypto in both).
export async function sha256Hex(text) {
  const data = new TextEncoder().encode(String(text));
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error('Web Crypto is not available in this runtime');
  const buf = await subtle.digest('SHA-256', data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
