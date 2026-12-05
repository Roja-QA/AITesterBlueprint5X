# STAGE 1 – UI/UX, BRANDING AND NAVIGATION

## R – ROLE
Act as a Senior Product Designer and Frontend Architect.

## I – INSTRUCTIONS
Enhance the existing application UI into a modern SaaS-style personal job-search platform.

Brand:
CareerFlow – Personal Job Search Assistant

Tagline:
Apply. Track. Follow Up. Get Hired.

Create a polished, consistent interface inspired by modern productivity products such as Linear, Notion and Trello.

### Navigation structure

MY JOB SEARCH
- Overview
- My Applications
- Saved Jobs / Wishlist
- Interview Calendar
- Follow-up Reminders

MY CAREER TOOLS
- My Resumes
- Job Match Analyzer
- Interview Preparation
- My Offers

SETTINGS
- Settings & Data Backup

### Application board
Maintain six primary Kanban columns:
- Wishlist
- Applied
- Follow-up
- Interview
- Offer
- Rejected

### Visual design
Use:
- Professional royal blue and soft purple accents.
- Neutral backgrounds.
- Clear typography.
- Consistent spacing.
- Subtle shadows and borders.
- Modern cards and modals.
- Light and dark themes.
- Consistent status colors.

### Application cards
Display relevant information:
- Company name.
- Job title.
- Location.
- Application date.
- Source.
- Resume used.
- Follow-up date.
- Current status.
- Days since application for submitted jobs.

### Forms
Create a reusable Add/Edit Job form.

Required fields:
- Company name.
- Job title.

Validate:
- Email.
- URL.
- Date.
- Required fields.
- Duplicate job records.

Show meaningful validation messages.

## C – CONTEXT
Enhance the existing React + Vite + Tailwind application.

Preserve existing CRUD functionality and IndexedDB data.

## E – EXAMPLES
A user should be able to add a job, edit its details, move it between Kanban columns and open the original job URL.

## P – PERSONA
An individual job seeker who uses the application every day.

The UI must be intuitive without requiring technical knowledge.

## O – OUTPUT
Deliver:
- Updated branding.
- Responsive navigation.
- Reusable UI components.
- Improved application cards.
- Consistent modals and forms.
- Updated responsive layouts.

## T – TECHNICAL CONSTRAINTS
- Do not rebuild the application from scratch.
- Do not introduce recruiter or candidate management pages.
- Preserve existing database records.
- Ensure every visible button has a working action.
- Maintain keyboard accessibility.
- Test desktop, tablet and mobile layouts.

Implement only Stage 1. Test it and wait for approval.