import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import type { Question } from '../../store/compareStore';
import { BODY } from '../../theme';

const QUESTIONS: readonly { id: Question; label: string }[] = [
  { id: 'needs', label: 'Everyday needs' },
  { id: 'clock', label: 'Open supermarkets' },
];

/** What is asked of both cities. */
function QuestionSwitch({ question, onAsk }: { question: Question; onAsk: (question: Question) => void }) {
  return (
    <ToggleButtonGroup
      exclusive
      size="small"
      value={question}
      // Pressing the chosen one gives null: there is always a question.
      onChange={(_event, next: Question | null) => next && onAsk(next)}
      aria-label="What to compare"
    >
      {QUESTIONS.map(({ id, label }) => (
        <ToggleButton
          key={id}
          value={id}
          sx={{
            px: 1.25,
            py: 0.25,
            fontFamily: BODY,
            fontSize: '0.75rem',
            textTransform: 'none',
            whiteSpace: 'nowrap',
            '&:not(.Mui-selected)': { color: 'rgba(255,255,255,0.72)' },
          }}
        >
          {label}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}

export default QuestionSwitch;
