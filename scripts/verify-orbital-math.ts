import assert from 'node:assert/strict';
import { sampleOrbitalCrash, orbitalPayout } from '../server/game/orbitalMath.js';
import { BETS } from '../shared/protocol.js';

const tickets = 1_000_000, counts = new Uint32Array(2002);
for (let ticket = 0; ticket < tickets; ticket++) {
  const collapse = sampleOrbitalCrash({ integer: (maximum) => { assert.equal(maximum, tickets); return ticket; } });
  counts[collapse] = (counts[collapse] ?? 0) + 1;
}
assert.equal(counts.reduce((sum, count) => sum + count, 0), tickets);
let survivors = counts[2001] ?? 0, minimum = 1, maximum = 0, checked = 0;
const rows: { target: string; survivalPercent: string; grossReturnPercent: string }[] = [];
for (let target = 2000; target >= 110; target--) {
  for (const betMinor of BETS) {
    const grossReturn = survivors * orbitalPayout(betMinor, target) / (tickets * betMinor);
    assert.ok(grossReturn > .95997 && grossReturn <= .96, `Return outside budget at ${betMinor}/${target}`);
    minimum = Math.min(minimum, grossReturn); maximum = Math.max(maximum, grossReturn); checked++;
  }
  if ([110, 150, 200, 300, 500, 1000, 2000].includes(target)) rows.push({ target: `${target / 100}x`,
    survivalPercent: (survivors / tickets * 100).toFixed(4),
    grossReturnPercent: (survivors * orbitalPayout(100, target) / tickets).toFixed(6) });
  survivors += counts[target] ?? 0;
}
console.table(rows.reverse());
console.log(`Verified ${tickets} tickets, ${checked} bet/target combinations. Gross return: ${(minimum * 100).toFixed(6)}%–${(maximum * 100).toFixed(6)}%.`);
console.log('Deterministic model verification; finite play sessions do not guarantee this return.');
