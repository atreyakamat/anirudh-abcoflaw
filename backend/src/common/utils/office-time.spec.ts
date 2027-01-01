import { consultationStart, formatOfficeTime, officeDay } from './office-time.js';
import { phoneKey, whatsAppNumber } from './phone.js';

describe('office time', () => {
  it('is already the next day in Goa while the server is still on the previous UTC day', () => {
    const now = new Date('2030-01-06T20:00:00Z'); // 1:30 AM on the 7th in Goa
    expect(officeDay(0, now)).toEqual(new Date('2030-01-07T00:00:00Z'));
    expect(officeDay(1, now)).toEqual(new Date('2030-01-08T00:00:00Z'));
  });

  it('reads a stored date and time as Goa time and rejects nonsense', () => {
    expect(consultationStart(new Date('2030-01-07T00:00:00Z'), '10:00')).toEqual(new Date('2030-01-07T04:30:00Z'));
    expect(consultationStart(new Date('2030-01-07T00:00:00Z'), 'noon')).toBeNull();
  });

  it('formats times for people', () => {
    expect([formatOfficeTime('00:30'), formatOfficeTime('12:00'), formatOfficeTime('16:05')]).toEqual(['12:30 AM', '12:00 PM', '4:05 PM']);
  });
});

describe('phone numbers', () => {
  it('treats the usual ways of writing one Indian number as the same line', () => {
    expect(new Set(['9876543210', '+91-9876543210', '09876543210', '+91 98765 43210'].map(phoneKey)).size).toBe(1);
  });

  it('adds the country code only when it is missing', () => {
    expect(whatsAppNumber('09876543210')).toBe('919876543210');
    expect(whatsAppNumber('+44 7700 900123')).toBe('447700900123');
    expect(whatsAppNumber('12345')).toBeNull();
  });
});
