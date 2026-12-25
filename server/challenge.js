export const TWISTERS = [
  'She sells seashells by the seashore', 'Peter Piper picked a peck of pickled peppers', 'How much wood would a woodchuck chuck if a woodchuck could chuck wood',
  'Red lorry yellow lorry red lorry yellow lorry', 'Fresh fried fish fresh fried fish fresh fried fish', 'I scream you scream we all scream for ice cream',
  'Betty Botter bought some butter but she said the butter is bitter', 'Six slippery snails slid slowly seaward', 'A proper copper coffee pot',
  'Fuzzy Wuzzy was a bear Fuzzy Wuzzy had no hair', 'Round the rugged rocks the ragged rascal ran', 'Thirty three thirsty thieves thought they thrilled the throne',
  'Which witch switched the Swiss wristwatches', 'Unique New York you know you need unique New York',
];
export const phraseFor = (day) => TWISTERS[Math.floor(Date.parse(day + 'T00:00:00Z') / 864e5) % TWISTERS.length];

export const norm = (t) => String(t).toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9\s']/g, ' ').split(/\s+/).filter(Boolean);
// word-level accuracy: longest common subsequence / longer of the two (extra or missing words both cost points)
export function twisterScore(target, said) {
  const a = norm(target), b = norm(said).slice(0, 60);
  if (!b.length) return 0;
  const dp = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
  return Math.round((100 * dp[a.length][b.length]) / Math.max(a.length, b.length));
}
