import { clientMessage, clock, describeMatter, friendlyDate, matter, monthCells, rupees, shiftMonth, shortRef, slotsBetween, startsAt, today, whatsAppLink, when } from '../src/lib/format';
import { parseServer, practiceAddress, privacyPage } from '../src/lib/server';

describe('dates', () => {
  const lateUtc = Date.parse('2030-01-06T20:00:00Z'); // 1:30 AM on Monday the 7th in Goa

  it('uses the day in Goa, wherever the phone or server is', () => {
    expect(today(0, lateUtc)).toBe('2030-01-07');
    expect(friendlyDate('2030-01-08T00:00:00.000Z', lateUtc)).toBe('Tomorrow');
    expect(startsAt('2030-01-07T00:00:00.000Z', '10:00')?.toISOString()).toBe('2030-01-07T04:30:00.000Z');
    expect(startsAt('2030-01-07', 'soon')).toBeNull();
    expect(when('2030-01-06T03:30:00Z', lateUtc)).toBe('16 h ago');
  });

  it('builds months that start on Monday', () => {
    const cells = monthCells('2030-02'); // the 1st is a Friday
    expect(cells.slice(0, 5)).toEqual([null, null, null, null, '2030-02-01']);
    expect(cells.at(-1)).toBe('2030-02-28');
    expect(shiftMonth('2030-12', 1)).toBe('2031-01');
  });

  it('offers only slots that end by closing time', () => {
    expect(slotsBetween('10:00', '11:30', 30)).toEqual(['10:00', '10:30', '11:00']);
    expect(slotsBetween('10:00', '11:30', 0)).toHaveLength(3);
    expect(clock('00:15')).toBe('12:15 AM');
  });
});

it('writes rupees the Indian way', () => {
  expect([rupees('250000'), rupees(1500.5), rupees('12345678'), rupees(0)]).toEqual(['₹2,50,000', '₹1,500.50', '₹1,23,45,678', '₹0']);
});

it('reads back what the booking forms write', () => {
  const written = describeMatter('Family Law', 'VIDEO_CALL', ' A question about a will ');
  expect(matter(written)).toEqual({ area: 'Family Law', mode: 'Video or phone', text: 'A question about a will' });
  expect(matter('Typed by hand').text).toBe('Typed by hand');
});

it('prepares a WhatsApp message to the right number', () => {
  const text = clientMessage({ status: 'CONFIRMED', preferredDate: '2030-01-07', preferredTime: '10:00', referenceNumber: 'R1', client: { firstName: 'Asha' } } as never);
  expect(text).toBe('Hello Asha, your consultation is confirmed for Mon, 7 Jan 2030 at 10:00 AM. Reference: R1. AB & Co. Legal');
  expect(whatsAppLink('+91-90000 00001')).toBe('https://wa.me/919000000001');
  expect([shortRef('cmy6pugl20004k7a9riesnnnn'), shortRef('DEMO-103')]).toEqual(['RIESNNNN', 'DEMO-103']);
  expect(whatsAppLink('12')).toBeNull();
});

describe('practice address', () => {
  it('accepts what people type and points at the API', () => {
    for (const typed of ['crm.example.com', 'https://crm.example.com/', 'https://CRM.example.com/api/v1']) {
      expect(parseServer(typed)).toEqual({ url: 'https://crm.example.com/api/v1' });
    }
    expect(parseServer('192.168.1.20:3001')).toEqual({ url: 'http://192.168.1.20:3001/api/v1' });
  });

  it('refuses plain http across the internet and nonsense', () => {
    for (const typed of ['http://crm.example.com', 'http://10.evil.com.example', '', 'practice', 'ftp://x.example', 'https://user:pw@x.example']) {
      expect(parseServer(typed)).toHaveProperty('error');
    }
  });
});

it('knows the practice in a store build, and refuses to build with a bad address', () => {
  expect(practiceAddress()).toBe('');
  expect(privacyPage(practiceAddress('https://crm.example.com'))).toBe('https://crm.example.com/privacy');
  expect(() => practiceAddress('http://crm.example.com')).toThrow('https://');
});
