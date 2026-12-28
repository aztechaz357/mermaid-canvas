import { describe, expect, test } from 'vitest';
import { linksIn } from './links.ts';

// @verifies SPEC-VIEW-050
describe('UT-URL 文字の中の URL', () => {
  test.each([
    ['https://github.com/a?tab=repositories', ['https://github.com/a?tab=repositories']],
    ['資料はhttps://example.com/a。次', ['https://example.com/a']],
    ['（http://localhost:5173/）', ['http://localhost:5173/']],
    ['see (https://example.com/a_(b)).', ['https://example.com/a_(b)']],
    [
      'https://a.example/\nhttps://b.example/, https://a.example/',
      ['https://a.example/', 'https://b.example/'],
    ],
  ])('文字の中の URL を、前後の文と分けて見つける: %s', (label, links) => {
    expect(linksIn(label)).toEqual(links);
  });

  test.each([
    '',
    'example.com',
    'javascript:alert(1)',
    'file:///etc/passwd',
    'command:x',
    'https://',
  ])('http と https の URL でなければ、リンクにしない: %s', (label) => {
    expect(linksIn(label)).toEqual([]);
  });
});
