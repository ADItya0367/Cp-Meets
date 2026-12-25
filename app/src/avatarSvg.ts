// Original illustrated-people generator: the same name always gives the same person.
// Pure code (no imports) so the app, the web demo and the tests can all use it.
const SKIN: [string, string][] = [['#f7d9c4', '#e9bda1'], ['#f2c9a8', '#dfaa85'], ['#e2ac82', '#c88b62'], ['#c78a64', '#a96d49'], ['#a46b48', '#8a5438'], ['#7b4b33', '#633a2b']];
const HAIR = ['#1b1612', '#3b2819', '#5e3b22', '#9a622d', '#caa04e', '#8e8f96', '#b5432b', '#2a3a66'];
const CLOTH = ['#5b5bff', '#e8644a', '#2f8f6b', '#f0b34a', '#2b2f4a', '#c0508a', '#3aa6b9', '#e9e4da'];
const BG = ['#dfe3ff', '#ffe2d8', '#d8f0e5', '#fdebc8', '#e1e4ee', '#f6dae8', '#d7edf1', '#ece7dd'];

function rng(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
const pick = <T,>(r: () => number, a: T[]) => a[Math.floor(r() * a.length)];

export function avatarSvg(seed: string, size = 64): string {
  const r = rng(seed.trim().toLowerCase() || 'x');
  const [skin, shade] = pick(r, SKIN), hair = pick(r, HAIR), cloth = pick(r, CLOTH), bg = pick(r, BG);
  const style = Math.floor(r() * 7), mouth = Math.floor(r() * 4), brow = Math.floor(r() * 3);
  const glasses = r() < 0.28, beard = style !== 3 && r() < 0.22, freckles = r() < 0.15, collar = Math.floor(r() * 2);
  const id = 'a' + Math.floor(r() * 1e9).toString(36);
  const darker = (c: string) => c; // hair stays flat; shading is done with overlays below
  let back = '', front = '';
  switch (style) {
    case 0: front = `<path d="M19.5 30 C18.5 17 25 12.5 32 12.5 C40 12.5 45.5 17.5 44.5 30 C42 24.5 38 21.5 32 21.5 C26 21.5 22 24.5 19.5 30Z" fill="${hair}"/>`; break; // crop
    case 1: front = `<path d="M19 31 C16.5 15 28 9 37 12 C45 14.5 48 22 45 31 C43 24.5 38 20.5 30 21.5 C25 22.5 21 25.5 19 31Z" fill="${hair}"/>`; break; // side part
    case 2: back = `<path d="M16.5 33 C14.5 14 24 8 32 8 C42 8 49.5 15 47.5 33 L49 55 L15 55Z" fill="${hair}"/>`; front = `<path d="M19 29 C21 19.5 27 16.5 32 16.5 C38 16.5 43 19.5 45 29 C41 23.5 37 21.5 32 21.5 C27 21.5 23 23.5 19 29Z" fill="${hair}"/>`; break; // long
    case 3: back = `<circle cx="32" cy="22" r="17.5" fill="${hair}"/><circle cx="19" cy="27" r="6" fill="${hair}"/><circle cx="45" cy="27" r="6" fill="${hair}"/>`; front = `<path d="M20 29 C21.5 21 26.5 18.5 32 18.5 C37.5 18.5 42.5 21 44 29 C40.5 24.5 36.5 23 32 23 C27.5 23 23.5 24.5 20 29Z" fill="${hair}"/>`; break; // curls
    case 4: back = `<circle cx="32" cy="9.5" r="6.5" fill="${hair}"/>`; front = `<path d="M19.5 30 C18.5 17 25 13 32 13 C40 13 45.5 17.5 44.5 30 C42 24.5 38 21.5 32 21.5 C26 21.5 22 24.5 19.5 30Z" fill="${hair}"/>`; break; // bun
    case 5: front = `<path d="M20.5 28 C21 19 26.5 16 32 16 C37.5 16 43 19 43.5 28 C41 23 37 20 32 20 C27 20 23 23 20.5 28Z" fill="${hair}" opacity="0.55"/>`; break; // shaved
    default: back = `<path d="M17 36 C14.5 15 24 9 32 9 C41 9 49.5 15 47 36 C46 40 45 41 43 41 L43 30 L21 30 L21 41 C19 41 18 40 17 36Z" fill="${hair}"/>`; front = `<path d="M19.5 29 C21 20 27 16.5 32 16.5 C38 16.5 43 20 44.5 29 C41 23.5 37 21 32 21 C27 21 23 23.5 19.5 29Z" fill="${hair}"/>`; // bob
  }
  const browD = brow === 0 ? ['M23.2 27.4 Q26.4 25.8 29.6 27.1', 'M34.4 27.1 Q37.6 25.8 40.8 27.4'] : brow === 1 ? ['M23.2 27 L29.6 26.6', 'M34.4 26.6 L40.8 27'] : ['M23.2 27.8 Q26.4 26.4 29.6 26.6', 'M34.4 26.6 Q37.6 26.4 40.8 27.8'];
  const mouthSvg = [
    `<path d="M27.6 40 Q32 44.2 36.4 40" fill="none" stroke="#7a3b32" stroke-width="1.5" stroke-linecap="round"/>`,
    `<path d="M27.2 39.4 Q32 46 36.8 39.4Z" fill="#8c3a36"/><path d="M28.4 39.7 Q32 41.2 35.6 39.7 L35.2 41 Q32 42.3 28.8 41Z" fill="#fff"/>`,
    `<path d="M28.4 40.8 Q32 42.6 35.6 40.8" fill="none" stroke="#7a3b32" stroke-width="1.5" stroke-linecap="round"/>`,
    `<path d="M27.8 40.2 Q31 43 36.6 39.6" fill="none" stroke="#7a3b32" stroke-width="1.5" stroke-linecap="round"/>`][mouth];
  const clothes = `<path d="M3 64 C5 52 18 47.5 32 47.5 C46 47.5 59 52 61 64Z" fill="${cloth}"/><path d="M3 64 C5 52 18 47.5 32 47.5 C46 47.5 59 52 61 64Z" fill="#000" opacity="0.08"/>`;
  const neckline = collar === 0 ? `<path d="M25.5 47.5 C28 53.5 36 53.5 38.5 47.5 C36 49.6 28 49.6 25.5 47.5Z" fill="${shade}"/><path d="M25.5 47.5 C27 55 37 55 38.5 47.5 L38.5 50 C36 57 28 57 25.5 50Z" fill="${skin}"/>` : `<path d="M24.5 47.8 L32 57 L39.5 47.8 C37 50 27 50 24.5 47.8Z" fill="${skin}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64"><defs><clipPath id="${id}"><circle cx="32" cy="32" r="32"/></clipPath></defs><g clip-path="url(#${id})">`
    + `<rect width="64" height="64" fill="${bg}"/>${back}${clothes}`
    + `<path d="M26 37 H38 V47.5 C35 51 29 51 26 47.5Z" fill="${shade}"/>${neckline}`
    + `<ellipse cx="19.8" cy="33" rx="2.2" ry="3.2" fill="${skin}"/><ellipse cx="44.2" cy="33" rx="2.2" ry="3.2" fill="${skin}"/>`
    + `<ellipse cx="32" cy="31" rx="12.6" ry="14.6" fill="${skin}"/>`
    + `<path d="M32 45.4 C24 45.4 19.6 40 19.6 33 C20.5 38 24 41.4 32 41.4 C40 41.4 43.5 38 44.4 33 C44.4 40 40 45.4 32 45.4Z" fill="${shade}" opacity="0.35"/>`
    + (beard ? `<path d="M20.5 34 C21 43.5 26 47 32 47 C38 47 43 43.5 43.5 34 C41 38.4 37 39.4 32 39.4 C27 39.4 23 38.4 20.5 34Z" fill="${hair}"/>` : '')
    + front
    + `<ellipse cx="24" cy="37" rx="3" ry="2" fill="#ff7b72" opacity="0.16"/><ellipse cx="40" cy="37" rx="3" ry="2" fill="#ff7b72" opacity="0.16"/>`
    + (freckles ? `<g fill="${shade}" opacity="0.7"><circle cx="25" cy="35.4" r=".5"/><circle cx="27" cy="36.4" r=".5"/><circle cx="23.5" cy="36.6" r=".5"/><circle cx="39" cy="35.4" r=".5"/><circle cx="37" cy="36.4" r=".5"/><circle cx="40.5" cy="36.6" r=".5"/></g>` : '')
    + `<path d="${browD[0]}" fill="none" stroke="${hair === '#caa04e' ? '#8a6a2c' : hair}" stroke-width="1.4" stroke-linecap="round"/><path d="${browD[1]}" fill="none" stroke="${hair === '#caa04e' ? '#8a6a2c' : hair}" stroke-width="1.4" stroke-linecap="round"/>`
    + `<circle cx="26.6" cy="31.6" r="1.55" fill="#231b19"/><circle cx="37.4" cy="31.6" r="1.55" fill="#231b19"/><circle cx="27.1" cy="31.1" r=".5" fill="#fff"/><circle cx="37.9" cy="31.1" r=".5" fill="#fff"/>`
    + `<path d="M32 33.2 Q30.6 37.4 32.6 38" fill="none" stroke="${shade}" stroke-width="1.1" stroke-linecap="round"/>`
    + mouthSvg
    + (glasses ? `<g fill="none" stroke="#25252e" stroke-width="1.1"><circle cx="26.6" cy="31.6" r="4.7"/><circle cx="37.4" cy="31.6" r="4.7"/><path d="M31.3 31.2 Q32 30.4 32.7 31.2"/></g>` : '')
    + `</g></svg>`;
  return svg;
}
