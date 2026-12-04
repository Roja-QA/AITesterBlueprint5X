/**
 * Job timeline events: the event types and the helpers that create and
 * append them. Shared by the job model and the interview model.
 */
import { newId, str } from './core.js';

export const TIMELINE_TYPES = {
  wishlist_added: 'Job added to Wishlist',
  applied: 'Application submitted',
  status_changed: 'Status changed',
  followup_scheduled: 'Follow-up scheduled',
  followup_rescheduled: 'Follow-up rescheduled',
  followup_edited: 'Follow-up notes edited',
  followup_completed: 'Follow-up completed',
  followup_cancelled: 'Follow-up cancelled',
  recruiter_contacted: 'Recruiter contacted',
  interview_scheduled: 'Interview scheduled',
  interview_rescheduled: 'Interview rescheduled',
  interview_cancelled: 'Interview date removed',
  interview_completed: 'Interview completed',
  // Stage 5: interview rounds
  interview_round_added: 'Interview round added',
  interview_passed: 'Interview round passed',
  interview_failed: 'Interview round failed',
  interview_status_changed: 'Interview status changed',
  interview_round_removed: 'Interview round removed',
  offer_received: 'Offer received',
  rejected: 'Application rejected',
  withdrawn: 'Application withdrawn',
  outcome_changed: 'Outcome changed',
  note: 'Note',
};

/** Events the user can add by hand from the job panel. */
export const MANUAL_EVENT_TYPES = ['recruiter_contacted', 'interview_completed', 'note'];

export function makeEvent(type, at, fields = {}) {
  return {
    id: newId(),
    at,
    type,
    description: fields.description || TIMELINE_TYPES[type],
    notes: str(fields.notes).trim(),
    fromStatus: fields.fromStatus || '',
    toStatus: fields.toStatus || '',
    fromOutcome: fields.fromOutcome || '',
    toOutcome: fields.toOutcome || '',
    followUpId: fields.followUpId || '',
    interviewId: fields.interviewId || '',
    ...(fields.migrated ? { migrated: true } : {}),
  };
}

const REPEAT_WINDOW_MS = 5000;
/** The same event recorded twice within a few seconds (double click, two tabs) is kept once. */
function isRepeat(a, b) {
  return a.type === b.type && a.description === b.description && a.notes === b.notes
    && a.followUpId === b.followUpId && (a.interviewId || '') === (b.interviewId || '')
    && a.toStatus === b.toStatus && a.toOutcome === b.toOutcome
    && Math.abs(Date.parse(a.at) - Date.parse(b.at)) < REPEAT_WINDOW_MS;
}

export function appendEvents(timeline, events) {
  const out = [...(timeline || [])];
  for (const e of events) if (!out.slice(-10).some((old) => isRepeat(old, e))) out.push(e);
  return out;
}
