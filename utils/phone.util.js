/** Strip to digits and reduce to 10-digit Indian mobile local number. */
export function normalizeIndianPhone(input) {
  let digits = String(input || '').replace(/\D/g, '');
  if (digits.length >= 12 && digits.startsWith('91')) {
    digits = digits.slice(-10);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  return digits;
}

/** Valid Indian mobile: 10 digits starting with 6–9. */
export function isValidIndianMobile(input) {
  const local = normalizeIndianPhone(input);
  return /^[6-9]\d{9}$/.test(local);
}

/** Candidate stored formats for lookup (legacy + canonical). */
export function phoneLookupCandidates(input) {
  const local = normalizeIndianPhone(input);
  if (!local) return [];
  return Array.from(new Set([local, `+91${local}`, `91${local}`, `0${local}`]));
}

export default {
  normalizeIndianPhone,
  isValidIndianMobile,
  phoneLookupCandidates,
};
