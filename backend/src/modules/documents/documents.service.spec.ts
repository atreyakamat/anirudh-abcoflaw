import { DocumentType } from '@prisma/client';
import { resolveInsideUploads } from './document-storage.js';
import { displayName, matchesDeclaredType } from './documents.service.js';

describe('matchesDeclaredType', () => {
  it('accepts real signatures', () => {
    expect(matchesDeclaredType(Buffer.from('%PDF-1.7 ...'), DocumentType.PDF)).toBe(true);
    expect(matchesDeclaredType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d]), DocumentType.PNG)).toBe(true);
    expect(matchesDeclaredType(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), DocumentType.JPG)).toBe(true);
    expect(matchesDeclaredType(Buffer.from([0x50, 0x4b, 0x03, 0x04]), DocumentType.DOCX)).toBe(true);
  });

  it('rejects a script renamed to look like a PDF or image', () => {
    const script = Buffer.from('<script>alert(1)</script>');
    for (const type of [DocumentType.PDF, DocumentType.PNG, DocumentType.JPG, DocumentType.DOCX]) {
      expect(matchesDeclaredType(script, type)).toBe(false);
    }
  });
});

describe('resolveInsideUploads', () => {
  it('allows files within the upload directory', () => {
    expect(resolveInsideUploads('/srv/uploads/abc/1-file.pdf', '/srv/uploads')).toBe('/srv/uploads/abc/1-file.pdf');
  });

  it('blocks traversal and sibling-prefix escapes', () => {
    expect(() => resolveInsideUploads('/srv/uploads/../etc/passwd', '/srv/uploads')).toThrow();
    expect(() => resolveInsideUploads('/srv/uploads-evil/x.pdf', '/srv/uploads')).toThrow();
    expect(() => resolveInsideUploads('/etc/passwd', '/srv/uploads')).toThrow();
  });
});

describe('displayName', () => {
  it('decodes percent-encoded names and leaves ordinary ones alone', () => {
    expect(displayName('Sale%20deed.pdf')).toBe('Sale deed.pdf');
    expect(displayName('100% final.pdf')).toBe('100% final.pdf');
  });
});
