/**
 * Generate a browser fingerprint using available browser APIs
 */
export async function generateFingerprint(): Promise<string> {
  const components: string[] = [];

  // Screen resolution
  components.push(`${window.screen.width}x${window.screen.height}`);
  components.push(`${window.screen.colorDepth}`);

  // Timezone
  components.push(Intl.DateTimeFormat().resolvedOptions().timeZone);

  // Language
  components.push(navigator.language);

  // User agent
  components.push(navigator.userAgent);

  // Hardware concurrency
  components.push(String(navigator.hardwareConcurrency || 0));

  // Platform
  components.push(navigator.platform);

  // Combine all components
  const fingerprintString = components.join('|');

  // Hash using SubtleCrypto
  const encoder = new TextEncoder();
  const data = encoder.encode(fingerprintString);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

  return hashHex;
}
