import { useMemo } from 'react';
import { useCityClock } from '../../hooks/useCityClock';
import type { CityClock } from '../../hooks/useCityClock';
import { noAnswer } from '../../lib/cityModel/blocks';
import { clockClasses, weekShares } from '../../lib/clock/week';
import type { WeekShares } from '../../lib/clock/week';
import type { ReachMinutes, ReachPayload } from '../../lib/reach/model';
import { columnsFor } from '../../lib/reach/summary';

export interface ClockAnswerData extends CityClock {
  /** The blocks to draw: the ones the hours belong to, once they are here. */
  blocks: ReachPayload | undefined;
  /** The week's figures, or null while there is no answer. */
  shares: WeekShares | null;
  /** The blocks' colours, all grey while there is no answer. */
  classes: Uint8Array | undefined;
}

/**
 * Who in a city can walk to an open supermarket, from the same functions the
 * map uses. `drawn` is the city's Everyday reach payload, which is usually
 * there first.
 */
export function useClockAnswer(
  cityId: string,
  asked: boolean,
  drawn: ReachPayload | undefined,
  minutes: ReachMinutes,
  slot: number,
): ClockAnswerData {
  const clock = useCityClock(cityId, asked);
  const { availability, hours, payload } = clock;
  const answers = availability === 'ready' && hours?.enough && payload ? hours : null;
  const blocks = answers ? payload : drawn;

  const shares = useMemo(
    () => (answers && blocks ? weekShares(answers, columnsFor(blocks.features), minutes, blocks.meta.metresPerMinute) : null),
    [answers, blocks, minutes],
  );
  const answered = useMemo(
    () =>
      answers && blocks
        ? clockClasses(answers, columnsFor(blocks.features), minutes, blocks.meta.metresPerMinute, slot)
        : undefined,
    [answers, blocks, minutes, slot],
  );
  // Apart from the time, so the model isn't coloured again, grey on grey, at every half hour.
  const grey = useMemo(() => drawn && noAnswer(drawn.features.length), [drawn]);

  return { ...clock, blocks, shares, classes: answered ?? grey };
}
