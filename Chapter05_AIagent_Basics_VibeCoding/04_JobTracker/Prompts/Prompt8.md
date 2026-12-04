# STAGE 5 – MY INTERVIEW TRACKER

## R – ROLE
Act as a Senior React Developer and Productivity Application Specialist.

## I – INSTRUCTIONS

Build a comprehensive personal interview management module.

### Interview rounds
Support:
- HR Round.
- Technical Round.
- Managerial Round.
- Client Round.
- Custom Round.

Allow multiple rounds for one job application.

### Interview details
Store:
- Company.
- Job title.
- Round name.
- Interview date.
- Interview time.
- Mode: Online, Phone, or In Person.
- Meeting URL.
- Interviewer name.
- Interviewer contact.
- Interview status.
- Notes.

### Interview status
- Not Scheduled.
- Scheduled.
- Completed.
- Passed.
- Failed.
- Rescheduled.

### Interview preparation
Allow the user to record:
- Questions asked.
- Answers.
- Topics to improve.
- Interviewer feedback.
- Personal notes.

### Personal question bank
Create categories:
- Manual Testing.
- Selenium.
- Playwright.
- API Testing.
- Java.
- JavaScript / TypeScript.
- SQL.
- AI Testing.

Allow users to add, edit, search and organize questions.

### Interview calendar
Display upcoming interviews and completed interviews in a calendar or chronological view.

## C – CONTEXT
All interviews must be associated with the correct job application.

Store information locally in IndexedDB.

## E – EXAMPLES
A QA Automation interview may have three rounds:
1. Technical screening.
2. Automation coding.
3. Managerial discussion.

Each round must have its own date, status and feedback.

## P – PERSONA
An individual job seeker preparing for multiple interviews.

## O – OUTPUT
Deliver:
- Interview tracker.
- Interview calendar.
- Multiple-round support.
- Interview notes.
- Question bank.

## T – TECHNICAL CONSTRAINTS
- Support multiple rounds per application.
- Preserve interview history.
- Validate dates and URLs.
- Keep data persistent.
- Handle rescheduling without losing previous information.

Implement only Stage 5 and wait for approval.