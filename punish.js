// Punishments: when a game is finished, the winning team(s) each pick a team to give a punishment to. Loaded by the phones AND the host.
// Picks live at punish/<game>/t<winner> = the team number they chose.
(function () {
  'use strict';
  const gameOf = G => (G.lobby || {}).game;
  const stateOf = (G, g) => (g === 'rolltapes' ? G.state : (G[g] || {}).state) || {};
  const pointsOf = (G, g) => {
    const t = { 1: 0, 2: 0, 3: 0 };
    Object.values((g === 'rolltapes' ? G.points : (G[g] || {}).points) || {}).forEach(p => [1, 2, 3].forEach(n => { t[n] += Number((p || {})['t' + n]) || 0; }));
    return t;
  }
  // the team(s) with the most points in this game (nobody if nobody scored)
  const winners = (G, g) => { const t = pointsOf(G, g), best = Math.max(t[1], t[2], t[3]); return best > 0 ? [1, 2, 3].filter(n => t[n] === best) : []; };
  // is this game finished (scoreboard showing) with at least one winner?
  const active = (G, g) => ['rolltapes', 'laura', 'food', 'zoom', 'tester', 'tester2', 'tester3'].includes(g) && stateOf(G, g).phase === 'final' && winners(G, g).length > 0;
  const picks = (G, g) => (G.punish || {})[g] || {};
  window.Punish = { gameOf, pointsOf, winners, active, picks };
})();
