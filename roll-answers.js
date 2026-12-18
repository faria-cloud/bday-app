// Answers and typo-forgiving matching. Only the HOST page loads this file.
(function () {
  'use strict';

  const TITLES = [
    'Up', 'Pulp Fiction', 'The Wolf of Wall Street', 'Get Out', 'Fight Club',
    'The Truman Show', 'The Hangover', 'Romeo and Juliet', 'The Godfather'
  ];

  // Extra accepted spellings (the title itself is always accepted).
  const ALIASES = [
    [], [], ['wolf of wall street'], [], [], ['truman show'], ['hangover'],
    ['romeo & juliet', 'romeo + juliet', 'romeo juliet'], ['godfather']
  ];

  // matches the accent marks that NFD splits off letters (code points 768 to 879)
  const ACCENTS = new RegExp('[' + String.fromCharCode(768) + '-' + String.fromCharCode(879) + ']', 'g');

  // lower case, no accents, "&" and "+" become "and", no punctuation or spaces, leading "the" dropped
  function norm(s) {
    s = String(s).toLowerCase().normalize('NFD').replace(ACCENTS, '');
    s = s.replace(/[&+]/g, ' and ');
    s = s.replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
    s = s.replace(/^the /, '');
    return s.replace(/ /g, '');
  }

  function distance(a, b) {
    const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) dp[0][j] = j;
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        dp[i][j] = Math.min(
          dp[i - 1][j] + 1,
          dp[i][j - 1] + 1,
          dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
        );
      }
    }
    return dp[a.length][b.length];
  }

  // How many wrong letters we forgive: none for very short titles (like "Up"), about a third of the letters otherwise.
  function allowed(len) { return len <= 3 ? 0 : Math.max(1, Math.ceil(len * 0.3)); }

  function matches(roundNumber, text) {
    const guess = norm(text);
    if (!guess) return false;
    const i = roundNumber - 1;
    return [TITLES[i], ...ALIASES[i]].some(t => {
      const target = norm(t);
      return distance(guess, target) <= allowed(target.length);
    });
  }

  // Is this guess close enough to this one target? (same typo forgiveness as above)
  function close(guess, targetText) {
    const g = norm(guess), t = norm(targetText);
    return !!g && distance(g, t) <= allowed(t.length);
  }

  (typeof window !== 'undefined' ? window : globalThis).RTT_ANSWERS = { TITLES, matches, norm, close };
})();
