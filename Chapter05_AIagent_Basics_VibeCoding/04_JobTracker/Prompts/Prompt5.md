# STAGE 2 – DASHBOARD, ANALYTICS AND DAILY APPLICATION TRACKER

## R – ROLE
Act as a Senior React Developer and Data Visualization Engineer.

## I – INSTRUCTIONS

Build a dynamic personal job-search dashboard.

### KPI cards
Display:
- Total jobs saved.
- Wishlist jobs.
- Applications submitted.
- Pending follow-ups.
- Interviews scheduled.
- Offers received.
- Rejections.

### Daily application tracker
Track:
- Jobs saved today.
- Applications submitted today.
- Follow-ups completed today.
- Interviews attended today.

Provide daily, weekly and monthly views.

### Daily goals
Allow the user to set goals such as:
- Save 5 jobs per day.
- Apply to 3 jobs per day.
- Complete 2 follow-ups per day.

Show progress against each goal.

### Analytics
Create charts for:
- Applications by month.
- Jobs by status.
- Applications by source.
- Application-to-interview conversion.
- Interview-to-offer conversion.
- Resume performance.
- Daily and weekly application activity.

### Activity section
Display recent activities such as:
- Job added.
- Application submitted.
- Status changed.
- Follow-up completed.
- Interview scheduled.
- Offer received.

### Filters
Provide:
- Today.
- This week.
- This month.
- Custom date range.

## C – CONTEXT
All information must be calculated from actual IndexedDB records.

The dashboard must reflect the user's real job-search activity.

## E – EXAMPLES
If a job is saved to Wishlist today, count it as a saved job.

If the user submits it tomorrow, count it as an application submitted tomorrow.

Do not count the same job as a new application every time its status changes.

## P – PERSONA
An individual job seeker who wants to measure daily consistency and application performance.

## O – OUTPUT
Provide:
- Functional dashboard.
- KPI cards.
- Daily goals.
- Interactive analytics.
- Date filters.
- Recent activity.

## T – TECHNICAL CONSTRAINTS
- No hardcoded statistics.
- No fake chart data.
- Wishlist must not count as submitted applications.
- Avoid double-counting.
- Define conversion formulas clearly.
- Use real timestamps and event history.
- Handle empty states correctly.
- Keep calculations efficient.

Implement only Stage 2, validate all calculations and wait for approval.
