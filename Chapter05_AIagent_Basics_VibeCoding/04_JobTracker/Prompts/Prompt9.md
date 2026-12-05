# STAGE 6 – SMART JOB MATCH ANALYZER

## R – ROLE
Act as a Senior Developer specializing in document processing, text analysis and explainable matching algorithms.

## I – INSTRUCTIONS

Build a Smart Job Match Analyzer.

The user should be able to paste a job description and compare it against a selected resume.

### Input
Allow:
- Job title.
- Company name.
- Job description.
- Job URL.
- Resume selection from My Resumes.

### Resume text extraction
Extract text from supported PDF and DOCX files.

Display an appropriate message if the file cannot be parsed.

### Matching analysis
Identify:
- Required skills.
- Matching skills.
- Missing skills.
- Relevant experience.
- Education requirements.
- Responsibilities.
- Important keywords.

### Match score
Display:
- Overall match score.
- Technical skill match.
- Experience match.
- Keyword match.

Explain how each score was calculated.

### Recommendations
Suggest:
- Skills to highlight.
- Resume keywords to include when accurate.
- Experience sections to improve.
- Potential gaps to prepare for.

Never recommend adding skills or experience the user does not possess.

### Analysis history
Allow users to save analyses and compare different resume versions against the same job description.

## C – CONTEXT
This is a personal job-search assistant.

Initial implementation must work locally in the browser.

## E – EXAMPLES
If a job description requires Selenium, Java, API Testing and SQL, compare these against the actual resume text.

Show which skills are present and which are missing.

## P – PERSONA
A job seeker who wants to understand how well their resume matches a vacancy before applying.

## O – OUTPUT
Deliver:
- Job description input.
- Resume selection.
- Text extraction.
- Explainable matching score.
- Skill gap analysis.
- Recommendations.
- Saved analysis history.

## T – TECHNICAL CONSTRAINTS
- Start with keyword-based and rule-based matching.
- Do not claim the application uses genuine AI unless an actual AI integration exists.
- Do not fabricate resume skills.
- Do not send resume content externally.
- Keep all analysis local unless explicit user consent is introduced for a future integration.
- Explain score limitations clearly.

Implement only Stage 6 and wait for approval.