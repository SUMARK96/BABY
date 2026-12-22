/**
 * Converts Arabic-Indic and Extended Arabic-Indic digits to ASCII digits.
 */
export function toLatinDigits(input: string): string {
  return input
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

export interface NormalizedPhoneResult {
  valid: boolean;
  normalized: string; // digits only in international E.164 format without '+'
  display: string;
}

/**
 * Normalizes a WhatsApp phone number for deduplication and Meta Cloud API delivery.
 * Supports UAE local formats (`05XXXXXXXX` -> `9715XXXXXXXX`) as well as any
 * international number with country code (`+966...`, `00965...`, `971...`).
 */
export function normalizeWhatsAppNumber(rawInput: string): NormalizedPhoneResult {
  const latin = toLatinDigits(rawInput).trim();
  const trimmed = latin.replace(/[\s\-().]/g, "");

  let digits = trimmed;
  if (digits.startsWith("+")) {
    digits = digits.slice(1);
  } else if (digits.startsWith("00")) {
    digits = digits.slice(2);
  }

  digits = digits.replace(/\D/g, "");

  // UAE local mobile shorthand (05X XXX XXXX -> 9715XXXXXXXX)
  if (/^05\d{8}$/.test(digits)) {
    digits = `971${digits.slice(1)}`;
  } else if (/^5\d{8}$/.test(digits)) {
    digits = `971${digits}`;
  }

  // Strip a single accidental leading trunk zero after no country code check
  const valid = /^\d{8,15}$/.test(digits) && !digits.startsWith("0");

  return {
    valid,
    normalized: digits,
    display: valid ? `+${digits}` : latin,
  };
}
