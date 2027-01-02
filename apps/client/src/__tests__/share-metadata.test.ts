import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';

const CLIENT = path.resolve(__dirname, '../..');
const page = new DOMParser().parseFromString(readFileSync(path.join(CLIENT, 'index.html'), 'utf8'), 'text/html');
const meta = (name: string) => page.querySelector(`meta[property="${name}"], meta[name="${name}"]`)?.getAttribute('content');

// Link previews need an absolute URL, and Vite copies public/ to the root of the build.
it.each(['og:image', 'twitter:image'])('%s is an image that the app serves', (name) => {
  const image = new URL(meta(name) ?? '');

  expect(image.origin).toBe('https://oriens.luisgosampaio.com');
  expect(existsSync(path.join(CLIENT, 'public', image.pathname)), image.pathname).toBe(true);
});

it('uses the small card that fits the square icon and credits no other account', () => {
  expect(meta('twitter:card')).toBe('summary');
  expect(meta('twitter:site')).toBeUndefined();
});
