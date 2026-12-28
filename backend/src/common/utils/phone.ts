/** Indian mobile numbers are typed many ways ("98…", "+91-98…", "098…"); the last ten digits identify the line. */
export function phoneKey(phone: string): string {
  return phone.replace(/\D/g, '').slice(-10);
}

/** Number in the form WhatsApp expects. A bare ten-digit number is taken as Indian. */
export function whatsAppNumber(phone: string): string | null {
  const digits = phone.replace(/\D/g, '').replace(/^0+/, '');
  if (digits.length === 10) return `91${digits}`;
  return digits.length > 10 && digits.length <= 15 ? digits : null;
}
