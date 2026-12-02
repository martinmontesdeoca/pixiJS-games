import { BETS } from '../shared/protocol.js';
import { RACE_ENTRIES } from '../shared/racing.js';
import { raceWinner, racePayout } from '../server/game/raceMath.js';
for (const horse of RACE_ENTRIES) for (const betMinor of BETS) {
  let payoutMinor = 0;
  for (let ticket = 0; ticket < 100; ticket++) payoutMinor += racePayout(betMinor, horse.id, raceWinner({ integer: () => ticket }));
  if (payoutMinor !== betMinor * 96) throw new Error(`RTP mismatch: horse ${horse.id}, stake ${betMinor}`);
  console.log(`Horse ${horse.id + 1}, stake ${betMinor}: exact RTP ${(payoutMinor / betMinor).toFixed(2)}%`);
}
