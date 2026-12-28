/** The same choices as the website's booking form (frontend/src/app/(public)/book/page.tsx). */
export const PRACTICE_AREAS = [
  'Civil & Criminal Litigation (Goa Courts)',
  'Property & Conveyancing (RERA / Title)',
  'Family Law & Succession (Goa Civil Code)',
  'Business & Commercial Advisory',
  'Notary & Preliminary IP Guidance',
];

export const MODES = [
  { value: 'IN_PERSON', label: 'In person' },
  { value: 'VIDEO_CALL', label: 'Video or phone' },
];

export const isEmail = (text: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim());
export const isPhone = (text: string) => {
  const digits = text.replace(/\D/g, '').length;
  return digits >= 10 && digits <= 15;
};
