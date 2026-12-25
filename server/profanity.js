const WORDS = ['fuck', 'fucking', 'fucker', 'shit', 'bitch', 'asshole', 'bastard', 'cunt', 'slut', 'whore', 'dick', 'piss', 'retard', 'nigger', 'nigga'];
const any = new RegExp('\\b(' + WORDS.join('|') + ')\\b', 'i');
const all = new RegExp('\\b(' + WORDS.join('|') + ')\\b', 'gi');
export const hasProfanity = (t) => any.test(String(t));
export const clean = (t) => String(t).replace(all, (w) => w[0] + '*'.repeat(w.length - 1));
