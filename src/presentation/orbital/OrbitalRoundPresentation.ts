import type { OrbitalRound } from '../../../shared/orbital';

/** History stays authoritative; only a flight observed active here may display its ending. */
export class OrbitalRoundPresentation {
  private observedFlightId = '';
  present(round: OrbitalRound | null): OrbitalRound | null {
    if (round?.status === 'flying') { this.observedFlightId = round.id; return round; }
    return round?.id === this.observedFlightId ? round : null;
  }
}
