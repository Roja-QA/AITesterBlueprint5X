# STAGE 8 – FINAL QA AND COMPETITION READINESS

## R – ROLE
Act as a Senior QA Lead, Automation Test Engineer, Security Reviewer and Release Manager.

## I – INSTRUCTIONS

Perform a complete end-to-end quality assessment of CareerFlow.

### Functional testing
Validate:

1. Add, edit and delete jobs.
2. Kanban drag-and-drop.
3. Search, filters and sorting.
4. Daily application tracker.
5. Dashboard calculations.
6. Daily goals.
7. Job source tracking.
8. Follow-up manager.
9. Application timeline.
10. Resume upload and download.
11. Resume versioning.
12. Interview scheduling.
13. Interview question bank.
14. Job Match Analyzer.
15. Offer management.
16. Application outcomes.
17. JSON import and export.

### Data testing
Validate:
- IndexedDB persistence.
- Browser refresh persistence.
- Database migrations.
- Import and export.
- Duplicate handling.
- Relationships between jobs, resumes, interviews, follow-ups and offers.
- Legacy data compatibility.

### UI testing
Validate:
- Desktop.
- Tablet.
- Mobile.
- Light theme.
- Dark theme.
- Empty states.
- Loading states.
- Error states.
- Form validation.
- Keyboard accessibility.

### Security and privacy
Check:
- Local data storage.
- File validation.
- Safe import handling.
- No unintended external data transmission.
- No sensitive data in console logs.

### Performance
Check:
- Initial application load.
- Large job lists.
- Search performance.
- Rendering performance.
- Large resume files.
- Dashboard calculations.

## C – CONTEXT
CareerFlow is a personal job-search application that should be ready for a live competition demonstration.

All features must work together.

## E – EXAMPLES
If an application moves from Applied to Interview:
- The Kanban status must update.
- The timeline must record the change.
- Dashboard statistics must update.
- The interview module must allow related interviews.
- Data must persist after refresh.

## P – PERSONA
A competition evaluator assessing the usability, completeness, reliability and technical quality of the application.

## O – OUTPUT
Provide:
1. Complete QA report.
2. Test cases executed.
3. Actual pass/fail results.
4. Bugs identified.
5. Bugs fixed.
6. Remaining issues.
7. Build status.
8. Browser console status.
9. Final demonstration flow.
10. Release-readiness assessment.

## T – TECHNICAL CONSTRAINTS
- Do not claim unexecuted tests passed.
- Do not delete existing user data.
- Do not reset IndexedDB.
- Fix regressions before declaring completion.
- Do not hide known issues.
- Preserve all existing functionality.

Run the production build and validate the application.

Do not make a release-readiness claim until the actual test results support it.