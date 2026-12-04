# STAGE 3 – APPLICATION MANAGEMENT, FOLLOW-UPS AND TIMELINE

## R – ROLE
Act as a Senior Full-Stack Developer specializing in workflow and data management systems.

## I – INSTRUCTIONS

Enhance job application management with advanced tracking.

### Job source tracking
Provide source options:
- LinkedIn.
- Naukri.
- Indeed.
- Glassdoor.
- Company Career Page.
- Referral.
- Other.

Maintain two separate fields:
1. Where the user discovered the job.
2. Where the user actually submitted the application.

### Follow-up manager
Allow the user to:
- Add follow-up dates.
- Record recruiter name.
- Store recruiter email and phone.
- Add follow-up notes.
- Schedule multiple follow-ups.
- Mark follow-ups as completed.
- Reschedule follow-ups.

Show:
- Upcoming follow-ups.
- Due today.
- Overdue follow-ups.
- Completed follow-ups.

### Application timeline
Maintain a chronological activity history.

Record events such as:
- Job added to Wishlist.
- Application submitted.
- Status changed.
- Follow-up scheduled.
- Recruiter contacted.
- Interview scheduled.
- Interview completed.
- Offer received.
- Application rejected.
- Application withdrawn.

Each event should contain:
- Timestamp.
- Event type.
- Description.
- Notes.
- Previous status, where applicable.
- New status, where applicable.

### Filters
Support filtering by:
- Company.
- Job title.
- Status.
- Source.
- Application date.
- Follow-up date.
- Outcome.

### Application outcomes
Support:
- In Progress.
- Offer Accepted.
- Offer Declined.
- Rejected.
- Withdrawn.
- No Response.

No Response must not automatically become Rejected.

## C – CONTEXT
CareerFlow is a personal job-search tracker.

Existing job records and history must be preserved.

## E – EXAMPLES
When the user moves a job from Applied to Interview, add a timeline event with the previous and new status.

When a follow-up is rescheduled, preserve the previous activity instead of silently overwriting its history.

If a duplicate company, job title or URL is detected, warn the user and allow them to decide whether to continue.

## P – PERSONA
A job seeker managing multiple applications and recruiter interactions.

## O – OUTPUT
Deliver:
- Job source tracking.
- Follow-up manager.
- Application timeline.
- Outcome tracking.
- Advanced filters.
- Duplicate warnings.

## T – TECHNICAL CONSTRAINTS
- Avoid duplicate timeline events.
- Preserve activity history.
- Use consistent timestamps.
- Maintain relationships between jobs and follow-ups.
- Do not automatically mark unanswered applications as rejected.
- Reminders are in-app while the application is open; do not claim background notifications work when the browser is closed.

Implement only Stage 3 and wait for approval after validation.