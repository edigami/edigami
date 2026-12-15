/**
 * Returns true when the first segment of the text is an `ST` header for a
 * transaction set 834 (Benefit Enrollment and Maintenance).
 */
export function isBenefitEnrollment(text: string): boolean {
  const first = text
    .split('~')
    .map((segment) => segment.trim())
    .find((segment) => segment.length > 0);
  return first?.startsWith('ST*834*') ?? false;
}
