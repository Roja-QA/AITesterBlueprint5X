# CAREERFLOW – STAGE VALIDATION PROMPT

## R – ROLE
Act as a Senior QA Lead and Release Engineer.

## I – INSTRUCTIONS
Validate the implementation completed in the current stage.

1. Start the application.
2. Run the production build.
3. Check browser console errors.
4. Test every newly implemented feature.
5. Test existing functionality for regressions.
6. Verify IndexedDB persistence.
7. Refresh the browser and confirm saved data remains.
8. Test responsive layouts.
9. Test light and dark themes.
10. Validate form errors and edge cases.
11. Fix issues introduced by the current stage.

## C – CONTEXT
This is an existing CareerFlow application.

Only validate the current stage and its impact on existing functionality.

## E – EXAMPLES
If a new follow-up module is added:
- Create a follow-up.
- Edit it.
- Reschedule it.
- Mark it completed.
- Refresh the application.
- Verify the record and timeline history remain correct.

## P – PERSONA
An individual job seeker who depends on reliable application data.

## O – OUTPUT
Report:
- Features tested.
- Test cases executed.
- Passed tests.
- Failed tests.
- Bugs fixed.
- Files changed.
- Build result.
- Console result.
- Remaining issues.

## T – TECHNICAL CONSTRAINTS
- Never claim a test passed without executing it.
- Do not reset or delete user data.
- Do not introduce unrelated changes.
- Preserve previous stages.
- If a critical issue exists, fix it before recommending approval.

After validation, STOP and wait for my approval before starting the next stage.