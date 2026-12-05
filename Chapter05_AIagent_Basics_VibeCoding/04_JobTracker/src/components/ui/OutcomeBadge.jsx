import { OUTCOME_BY_ID } from '../../constants.js';
import Tag from './Tag.jsx';

/**
 * Outcome label. In Progress is the default and isn't shown unless `always`;
 * Rejected is already shown by the status badge, so it's skipped there too.
 */
export default function OutcomeBadge({ outcome, always = false, className = '' }) {
  const o = OUTCOME_BY_ID[outcome];
  if (!o || (!always && (o.id === 'in_progress' || o.id === 'rejected'))) return null;
  return (
    <Tag tone={o.tone} className={className} title={`Outcome: ${o.label}`}>
      <span className="sr-only">Outcome: </span>{o.label}
    </Tag>
  );
}
