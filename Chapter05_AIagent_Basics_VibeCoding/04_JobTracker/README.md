# CareerFlow – Personal Job Search Assistant

**Apply. Track. Follow Up. Get Hired.**

A local-first job-search tracker for one job seeker. Everything is stored in the browser's **IndexedDB**: no backend, no login, no API calls.

> CareerFlow is being built in stages from the original Job Tracker (see `Prompts/`). Done so far: data foundation, bug fixes, the UI/branding/navigation stage, the dashboard (Stage 2), follow-ups and timeline (Stage 3), the resume library (Stage 4), interview rounds and the question bank (Stage 5), the Job Match Analyzer (Stage 6) and My Offers (Stage 7).

## Run it

```bash
npm install
npm run dev        # opens http://localhost:5173
```

Keep that terminal open while you use the app (`Ctrl+C` stops it). Production build: `npm run build`, then `npm run preview`.

**Always use http://localhost:5173.** Browser data belongs to the exact address, so the same app on another port would open with an empty board. The dev server is pinned to 5173: if that port is busy it stops with `Port 5173 is already in use` instead of moving elsewhere. Close the other server (or its terminal) and run `npm run dev` again.

**Windows PowerShell:** if `npm` fails with *running scripts is disabled* / *UnauthorizedAccess*, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once, or use `npm.cmd run dev`.

## Pages

The sidebar groups pages under **My job search**, **My career tools** and **Settings**. On tablets and phones (under 1024px wide) it opens from the ☰ menu button.

| Page | Status |
|------|--------|
| Overview | Dashboard: daily tracker and goals, KPIs, charts, recent activity (`#/overview`) |
| My Applications | Kanban board (default page, `#/applications`) |
| Saved Jobs / Wishlist | List of Wishlist jobs with search and *Mark applied* (`#/wishlist`) |
| Follow-up Reminders | Overdue, due today, upcoming and completed follow-ups across all jobs (`#/follow-ups`) |
| Settings & Data Backup | Theme, export/restore, storage status, shortcuts (`#/settings`) |
| My Resumes | Resume library: upload, preview, versions, analytics (`#/resumes`) |
| Interview Calendar | Every interview round as a list or a month calendar (`#/interviews`) |
| Interview Preparation | Personal question bank by category (`#/prep`) |
| Job Match Analyzer | Compare a job description with a resume version; saved analyses (`#/match`) |
| My Offers | Offer details, side-by-side comparison, decision notes and application outcomes (`#/offers`) |

Old `#/board` links still open My Applications.

## Features

- **Board** with 6 columns: Wishlist → Applied → Follow-up → Interview → Offer → Rejected, each with a live count and its own scroll
- **Drag and drop** between columns: mouse, touch (press and hold) and keyboard (focus a card, press Space, use the arrow keys, Space to drop)
- **Add / edit** with one shared form, grouped into Job, Application, Recruiter and Details. It checks:
  - required company name and job title
  - posting URL, recruiter email and phone (7–15 digits) format
  - dates: not in the future; first follow-up not before the saved/applied date
  - **duplicates:** the same posting URL, or the same company and job title (case and spacing ignored). You see which job matches and can go back or *Save anyway*. Another job at the same company (different title) is mentioned under the company name.
- **Job details:** company, title, posting URL (LinkedIn or any site), where you found it, where you applied, location, status, outcome, resume used, salary, first follow-up (when adding), recruiter name, email and phone, job description, notes
- **Cards** show company, title, location, source, status, outcome (when not In Progress), resume, salary, the next follow-up (highlighted when due today or overdue; "+2" when more are scheduled) and the application date with days since applying
- **Separate dates:** *Date saved* and *Date applied*. Wishlist cards show "Saved 3 Dec"; other columns show "Applied 3 Dec · 5d ago"
- **Status history:** every status change (drag or form) is recorded with a timestamp, for later analytics

### Application management (Stage 3)

- **Sources:** two fields, *Found on* and *Applied through*, each one of LinkedIn, Naukri, Indeed, Glassdoor, Company Career Page, Referral or Other (with your own name, e.g. Instahyre). Older "Company website" values were renamed to Company Career Page; other text you typed is kept and grouped under Other.
- **Outcomes:** In Progress, No Response, Offer Accepted, Offer Declined, Rejected, Withdrawn. The Rejected column and the Rejected outcome always go together: choosing one sets the other, and undoing a rejection returns the card to the column it was in. **No Response is never turned into Rejected automatically.** Withdrawn, Offer Accepted, Offer Declined and Rejected close the application, so its follow-ups stop counting as due.
- **Details panel** (history icon on a card or Wishlist row, or a company in Recent activity): outcome with an optional note, recruiter contact links, follow-ups and the timeline.
- **Follow-ups:** schedule as many as you need, each with notes. *Edit notes* changes a scheduled follow-up's notes (the old text stays on the timeline); *Done* records how it went and can schedule the next one; *Reschedule* keeps every previous date with its reason; *Cancel* keeps the follow-up as cancelled. Nothing is deleted.
- **Follow-up Reminders page:** Overdue, Due today, Upcoming and Completed, plus follow-ups on closed applications and cancelled ones. The sidebar shows how many are overdue or due today. Labels and counts move to "due today" / "overdue" at midnight even if the app stays open. Reminders appear only inside CareerFlow while it is open; **no notifications are sent when the browser is closed.**
- **Timeline:** a chronological history per job. Recorded automatically: job added to Wishlist, application submitted, status changed (with previous and new status), follow-up scheduled / rescheduled / completed / cancelled, interview scheduled / moved / removed, offer received, application rejected, application withdrawn, outcome changed. Added by hand: recruiter contacted, interview completed, note (with an optional past date). Each event has a timestamp, type, description, notes and, where it applies, previous and new status and outcome. A status or outcome change made in the edit form can carry a note.
- **No duplicate events:** each action adds one event (moving to Interview and setting the date in one save is a single "Interview scheduled"); repeating an action that is already done (double click, two tabs) adds nothing.
- **Filters** on My Applications: company, job title, status (shows only that column), source (found on or applied through), outcome, application date range and follow-up date range. They combine with search; *Clear filters* resets them.
- **Unsaved-changes protection:** closing an edited form asks before discarding
- **Delete** with a confirmation dialog
- **Search** by company or role (`/` focuses it), **sort** each column by date
- **Light/dark mode**, **export** to JSON and **import** from JSON (accepts both CareerFlow and old Job Tracker backups)

- **Several tabs at once:** changes appear in every open tab. Saving an edit applies only the fields you changed to the latest saved copy, so a stale tab can't erase another tab's work. Editing a job deleted elsewhere is refused with a message.
- **Storage status:** the app asks the browser to protect its data. The sidebar and Settings show whether the browser agreed; if not, they suggest exporting backups.

Shortcuts: `N` adds a job, `/` focuses search, `Esc` closes dialogs, double-click a card to edit it. Shortcuts ignore Ctrl/Alt/Cmd combinations.

### Resume library (Stage 4)

Resume files and their details are stored in this browser's IndexedDB. **They are never uploaded to a server.**

- **Upload** PDF or DOCX, up to 10 MB, by choosing a file or dragging it onto the upload box. Each file is checked before it is saved:
  - the extension must be `.pdf` or `.docx`, and the contents must match it (a PDF header; for DOCX a readable archive with Word document text)
  - refused with a message that says what to do: other types, old `.doc`, password-protected Word files, empty files, files over 10 MB, a renamed file (e.g. a Word file named `.pdf`), damaged or cut-short files
  - a PDF with no end marker is accepted with a warning to check the preview
- **Details per version:** resume name, file name, target job role, skills, experience level, version, upload date, notes.
- **Versions:** *New version* adds Version 2, 3… of the same resume; its details start from the latest version. The newest is marked **Latest**. Uploading a new resume with a name you already use is refused, with a button to upload it as a new version instead.
- **Rename** renames every version, and updates the resume name shown on the jobs linked to it.
- **Preview:** PDFs open in the browser's own PDF viewer. DOCX files show their text (fonts and layout are not reproduced). If a preview can't be shown, the dialog says so and offers *Download*.
- **Download** saves the original file under its original name.
- **Delete** always asks first. If the version is linked to jobs, the dialog names them; those jobs are unlinked but keep the resume name, so you can still see which resume you sent. *Delete all* removes every version of a resume.
- **Search** name, file name, target role, skills, notes and version ("v2"); **filter** by file type, experience level and used / not used; **sort** by most recent upload, name, or most applications / interviews / offers.
- **Choosing a resume for a job:** the *Resume used* field in the job form lists every version, grouped by resume. CareerFlow suggests the resume whose target role matches the job title (e.g. *AI QA Resume* for "Senior AI QA Engineer") and you can pick any version. *Not in my library* still lets you type a name, as before. The details panel shows the version linked to the job.
- **Resume analytics:** for each version, the number of applications, interviews and offers, and the interview rate; each resume shows totals across its versions. A linked Wishlist job counts as a *saved job*, not an application. Interviews and offers follow the dashboard rules (the job reached Interview or Offer; an accepted or declined offer also counts as an offer). Resume names typed on applications without a link are listed separately, so older data is not lost from view.
- Resume files are **not** included in the JSON backup. Keep your own copies of them.

### Interview tracker (Stage 5)

- **Rounds:** an application can have any number of interview rounds: HR, Technical, Managerial, Client, or a Custom round with your own name (e.g. "Automation coding"). Each round has a date, time, mode (Online, Phone, In Person), meeting link, interviewer name and contact (email or phone), status and notes. Every round belongs to one application and is stored inside its job record.
- **Statuses:** Not Scheduled (no date yet), Scheduled, Rescheduled, Completed, Passed, Failed. Choosing a date makes a round Scheduled; clearing it makes it Not Scheduled.
- **Checks:** the date is required except for Not Scheduled, can't be before the date you applied, and a round can't be Completed, Passed or Failed before it happens. The meeting link must be a full http(s) link; the contact must be an email or a 7–15 digit phone number.
- **Rescheduling keeps history:** changing the date of a dated round records the old date and time, the new one, when it happened and an optional reason, and sets the status to Rescheduled. Every status change is kept in the round's history and added to the job's timeline. Removing a round asks first and leaves a "round removed" event on the timeline.
- **Preparation & feedback** for each round: questions asked with your answers, topics to improve, interviewer feedback, personal notes. *Add to question bank* copies a question and answer into Interview Preparation.
- **Interview Calendar page:** a list with *Needs an update* (date passed, still Scheduled), *Today*, *Upcoming*, *Not scheduled yet*, *Completed*, and rounds on closed applications; or a month calendar (weeks start on Monday) where you pick a day to see its rounds. Search by company, role, round or interviewer; *Join* opens the meeting link. The sidebar badge counts interviews today and rounds that need an update.
- **Where else rounds appear:** the job's details panel has an *Interviews* section (add, update, notes); the add-job form can create the first round (choose its type); the edit form lists the rounds but doesn't change them; a card in the Interview column shows the next round, e.g. "HR Round 10 Dec · 2:30 PM". The job's `interviewDate`/`interviewTime` now follow the rounds (the earliest Scheduled/Rescheduled round, otherwise the latest dated one), so the dashboard keeps working as before.
- **Question bank (Interview Preparation):** categories Manual Testing, Selenium, Playwright, API Testing, Java, JavaScript / TypeScript, SQL, AI Testing, plus your own. Each question has an answer, tags and a confidence level (To practise, Practising, Confident). Search questions, answers and tags; filter by category and confidence; sort by recent, to practise first, category or A–Z. The same question twice in one category is refused. *Topics to improve* from your rounds are listed at the top.

### Job Match Analyzer (Stage 6)

**This is keyword and rule-based matching, not AI.** It runs entirely in this browser: the resume and the job description are never sent anywhere.

- **Input:** job title, company, job URL (all optional), the job description (required, at least 30 words) and a resume version from My Resumes. *Start from an application* fills these from a saved job; the resume whose target role matches the job title is suggested.
- **Reading the resume:** DOCX text is read from the Word file; PDF text is read by a small built-in reader (no library, no upload). If no text can be read, the page says why and what to do: a password-protected PDF, a scanned image with almost no text, a damaged file, or a file missing from this browser.
- **What is compared:**
  - **Skills** from a fixed list of about 160 testing and software skills (with common spellings, e.g. "RestAssured", "CI/CD"). Each skill the job names is marked *Found*, *Shown through* a more specific skill (MySQL shows SQL) or *Not found*. Skills under a "preferred / nice to have" heading are listed separately. Soft skills are listed but not scored. Whole words only: Java is not found in JavaScript.
  - **Experience:** the years the job asks for, against the total your resume states ("6 years of experience") or, failing that, your role dates added up (overlaps counted once, education dates ignored).
  - **Education** level asked for and found (diploma, bachelor's, master's, PhD).
  - **Responsibilities:** each one is *Shown*, *Partly shown* or *Not shown* by your resume's words and skills.
  - **Important keywords:** the job's most frequent other words and two-word phrases, with word endings ignored (test, tests, testing). The company's name and common job-ad words are left out.
  - **Relevant experience:** the resume lines that mention the job's skills or keywords.
- **Scores**, each with *How this was calculated*:
  - **Technical skill match:** required skills count 2 points, preferred 1; points found ÷ points possible.
  - **Experience match:** your years ÷ years required, capped at 100%.
  - **Keyword match:** keywords found ÷ keywords listed; needs at least 5 keywords, otherwise it is not scored.
  - **Overall:** skills 50%, experience 25%, keywords 25%. A part that can't be scored (e.g. the job states no years) is left out and the rest are re-weighted, and the explanation says so.
  - 75%+ is a *Strong match*, 50–74% a *Partial match*, below 50% a *Low match*.
- **Recommendations:** skills to highlight (only skills already in your resume), job wording to use *when it truly describes your work*, experience sections to improve, and gaps to prepare for. **It never suggests adding a skill or experience you don't have**; missing skills are listed as gaps to prepare for.
- **About this score:** every result lists the limits: a fixed skill list, words not proficiency, simple year and degree patterns, PDF layout loss, and that employers use their own rules.
- **Saved analyses:** *Save analysis* stores the job, the resume version (its name is kept even if the resume is later renamed or deleted) and the full result. The *Saved* view groups analyses by job description, shows the latest result per resume version side by side, and lets you search, open, re-run, analyze another resume for the job, delete one analysis or all for a job (both confirmed).
- **Compare versions:** run the same job description against several resume versions at once and see them side by side, with the best one marked; *Save all* keeps them.
- Saved analyses are included in the JSON backup; restoring adds or updates them and never deletes any.

### My Offers (Stage 7)

A personal record of the offers you receive, not a payroll or compensation tool. Everything stays in this browser.

- **Offer details:** company, job title, status, date received, offer expiry date, currency, **total CTC as stated**, **fixed salary**, **variable pay** (at target), **bonus** (one-time or yearly), benefits, work location, work mode (On-site, Hybrid, Remote), notice period in days, expected joining date and notes.
- **Pay is never calculated.** The stated CTC is kept as the company stated it and is never worked out from its parts. Under each offer, a note explains how the parts relate to it (e.g. "The other ₹1,00,000 of the stated CTC is made up of items not entered here"). There is **no take-home or in-hand estimate**: that depends on tax rules and deductions the app doesn't know.
- **Checks:** company and title are required; at least a total CTC or a fixed salary; amounts are yearly figures in digits (`1800000` or `18,00,000`, not "18 LPA") with a live reading aid ("= ₹18,00,000 a year (18 lakh)"); fixed or variable can't exceed the CTC, nor can fixed + variable; notice period is 0–365 whole days; the received date can't be in the future; joining and expiry dates can't be before it (and are checked for a likely wrong year). Warnings (not errors) for a fixed salary under 30% of CTC, an expiry after the joining date, a passed expiry date on an open offer, or a second accepted offer.
- **Statuses:** Received, Under Review, Accepted, Declined, Expired. An offer is **never set to Expired automatically**: when the expiry date has passed it is flagged with a *Mark as expired* button. Offers expiring within 3 days, or past their expiry date, show a badge on *My Offers* in the sidebar.
- **History is kept:** every status change is recorded with its time, and every edit to the amounts, dates, location, work mode or notice period keeps the old and new values (e.g. a revised CTC). Shown under *History* on each offer.
- **Linked to applications:** choose the application an offer came from (one offer per application). Linking moves the application to the Offer column. Accepting sets its outcome to Offer Accepted and declining to Offer Declined; moving the offer back to Received or Under Review sets the outcome back to In Progress. Each change is added to the application's timeline with a note. The application's details panel shows the linked offer. Deleting an offer (after confirming) doesn't change the application; deleting an application keeps its offer.
- **Compare:** choose 2–4 offers to see side by side: job title, status, fixed salary, variable pay, total stated CTC, bonus, benefits, location, work mode, joining date, notice period, expiry, pros, cons and your preference score. When all offers use the same currency, the highest fixed, variable and CTC figures are marked "Highest". Offers in different currencies are shown as entered, **not converted**, and nothing is marked.
- **Decision support:** for each offer, pros and cons (one per line), decision notes, and a 1–5 rating against your **personal priorities** (e.g. Pay, Learning and growth, Work-life balance), each with Low, Medium or High importance. You can edit the priorities. The **preference score** is your ratings weighted by importance: Σ(importance × rating) ÷ Σ(importance × 5) over the rated priorities. It reflects only your own ratings.
- **Outcomes:** counts of applications by outcome (In Progress, Offer Accepted, Offer Declined, Rejected, Withdrawn, No Response), with lists for each showing when the outcome was set and its note. *Record an outcome* marks an open application as Rejected, Withdrawn or No Response with a note. Applications in the Offer column without offer details are listed with *Add offer details*.
- **Dashboard:** the Overview has an *Offers* card (offers by status and upcoming decision deadlines) and an *Application outcomes* card.

### Overview dashboard

Everything is worked out from the jobs stored in IndexedDB; nothing is hard-coded.

- **Daily application tracker** with Daily / Weekly / Monthly views: jobs saved, applications submitted, follow-ups completed and interviews attended in the current day, week (Monday start) or month.
- **Daily goals** (save, apply, follow up): stored in the database and included in backups. The weekly and monthly targets are the daily goal × the days so far; a met goal shows a tick and "Goal met".
- **Application activity** chart: applications per day (14 days), week (12 weeks) or month (12 months). Hover or focus it and use the arrow keys to read values; every chart has a *View as table* option.
- **Date filter** (Today, This week, This month, All time, Custom) for the KPIs, charts and activity. Cards marked **Now** show the current state.
- **KPIs:** jobs saved, Wishlist, applications, pending follow-ups (with overdue), interviews scheduled, offers, rejections.
- **Charts:** jobs by status, applications by source, conversion (application → interview, interview → offer), resume performance.
- **Recent activity** from the job timelines; click a company to open its details panel. Events converted from older records whose real time is unknown are left out.
- **Applications by source** can be grouped by *Found on* or *Applied through*.
- **Follow-up done:** a *Done* button next to a card's follow-up completes that follow-up, with optional notes and the next date.
- **Interviews** are counted per job from its derived interview date (see Stage 5), not per round.

How the numbers are counted:

| Number | Rule |
|--------|------|
| Saved | each job once, on its *Date saved* |
| Applications | each job once, on its *Date applied*. Wishlist jobs never count; moving between columns never adds another |
| Offers, rejections | once, on the day the job first moved to that status. Jobs from the original Job Tracker have no move dates, so they count only in *All time* |
| Reached interview | the job was ever in Interview or Offer, or has an interview date |
| Interview attended / scheduled | attended once the date (and time, if given) has passed; scheduled while still ahead |
| Follow-ups completed | one per follow-up marked done, on the day it was marked |
| Pending follow-ups | scheduled follow-ups on open applications (In Progress or No Response, not Rejected); overdue = due before today |
| Application → interview | applications in the period that reached interview ÷ applications in the period |
| Interview → offer | of those, the ones that reached Offer ÷ the ones that reached interview |

### Date rules

- Moving a job out of Wishlist sets *Date applied* to today if it's empty.
- Moving it back to Wishlist clears *Date applied*. The status history keeps the earlier moves.
- *Date saved* can't be later than *Date applied*; it's adjusted automatically if needed.

## Data

IndexedDB database `job-tracker` (the name is kept from the original app so existing data is found). Current version: **8**.

| Store     | Key  | Contents |
|-----------|------|----------|
| `jobs`    | `id` | One record per job (index on `status`) |
| `backups` | `id` | Automatic snapshots taken before an upgrade or a JSON import |
| `settings` | `key` | User settings kept with the data: `dailyGoals` (v3), `offerPriorities` (v8, once you save your own) |
| `resumes` | `id` | One record per resume version (index on `familyId`) (v5) |
| `resumeFiles` | `id` | The file bytes of each version, under the same `id`: `{ id, data: ArrayBuffer, type, name }` (v5) |
| `questions` | `id` | The interview question bank (index on `category`) (v6) |
| `analyses` | `id` | Saved Job Match analyses (index on `jobKey`) (v7) |
| `offers` | `id` | Job offers (index on `jobId`) (v8) |

### Question record

| Field | Type |
|-------|------|
| id | UUID |
| category | one of the 8 categories, or your own |
| question, answer | string |
| tags | string[] |
| confidence | `new` \| `practising` \| `confident` |
| source | where it was asked, e.g. "Acme – HR Round", or empty |
| createdAt, updatedAt | ISO timestamps |

### Offer record

| Field | Type |
|-------|------|
| id | UUID |
| jobId | linked application, or empty |
| company, role, location, benefits, notes | string |
| currency | `INR` \| `USD` \| `EUR` \| `GBP` \| `AED` \| `SGD` \| `CAD` \| `AUD` |
| ctc, fixed, variable, bonus | yearly amount as stated, or `null` |
| bonusType | `one_time` \| `annual` |
| workMode | `onsite` \| `hybrid` \| `remote`, or empty |
| noticePeriodDays | 0–365, or `null` |
| receivedDate, joiningDate, expiryDate | `YYYY-MM-DD` (joining and expiry may be empty) |
| status | `received` \| `under_review` \| `accepted` \| `declined` \| `expired` |
| statusHistory | `[{ status, at, note }]` |
| revisions | `[{ at, changes: [{ field, from, to }] }]` |
| decision | `{ pros: string[], cons: string[], notes, ratings: { [priorityId]: 1–5 } }` |
| createdAt, updatedAt | ISO timestamps |

### Analysis record

| Field | Type |
|-------|------|
| id | UUID |
| jobKey | `jd-<hash>-<length>` of the job description; the same description gives the same key, which groups resume versions |
| jobTitle, company, jobUrl, jobDescription | as entered |
| jobId | the application it started from, or empty |
| resumeId, resumeFamilyId | the resume version compared |
| resumeLabel, resumeFileName | snapshot, e.g. "QA Resume – Version 2" |
| engineVersion | version of the matching rules (1) |
| result | scores with explanations, skills, experience, education, responsibilities, keywords, relevant experience, recommendations |
| createdAt | ISO timestamp |

The resume's text is not stored; it is read from the file again when needed.

### Interview round (inside a job's `interviews`)

| Field | Type |
|-------|------|
| id | UUID |
| type | `hr` \| `technical` \| `managerial` \| `client` \| `custom` |
| name | round name (required for custom) |
| date, time | `YYYY-MM-DD` and `HH:MM`, or empty |
| mode | `online` \| `phone` \| `in_person`, or empty |
| meetingUrl, interviewerName, interviewerContact, notes | string |
| status | `not_scheduled` \| `scheduled` \| `rescheduled` \| `completed` \| `passed` \| `failed` |
| prep | `{ questions: [{ id, question, answer }], topics, feedback, personalNotes }` |
| reschedules | `[{ fromDate, fromTime, toDate, toTime, at, reason }]` |
| history | `[{ status, at, migrated? }]` |
| createdAt, updatedAt, migrated? | ISO timestamps; `migrated` on rounds made from an older interview date |

### Resume record

| Field | Type |
|-------|------|
| id | UUID; the file is stored under the same id in `resumeFiles` |
| familyId | shared by all versions of one resume |
| name | resume name, the same on every version |
| version | 1, 2, 3… within the family |
| fileName, fileType, fileSize | original file name, `pdf` \| `docx`, bytes |
| targetRole | string |
| skills | string[] |
| experienceLevel | `entry` \| `mid` \| `senior` \| `lead`, or empty |
| notes | string |
| uploadDate | `YYYY-MM-DD` |
| createdAt, updatedAt | ISO timestamps |

### Job record

| Field          | Type |
|----------------|------|
| id             | UUID |
| company, role  | string, required |
| linkedinUrl    | http(s) URL or empty |
| source         | where the job was found: a listed source or your own text |
| appliedVia     | where the application was sent: same choices; empty while in Wishlist |
| location       | string |
| resume         | string: the resume's name (kept as it was before Stage 4) |
| resumeId       | id of the linked resume version, or empty (v5). When set, `resume` holds that version's label, e.g. "AI QA Resume – Version 1" |
| salary         | string |
| jobDescription | string |
| notes          | string |
| contactName, contactEmail, contactPhone | the recruiter; email and phone format checked |
| followUps      | `[{ id, dueDate, notes, status: scheduled \| done \| cancelled, createdAt, doneAt, doneNotes, cancelledAt, reschedules: [{ from, to, at, notes }] }]` |
| timeline       | `[{ id, at, type, description, notes, fromStatus, toStatus, fromOutcome, toOutcome, followUpId, interviewId, migrated? }]`, oldest first |
| outcome        | `in_progress` \| `no_response` \| `offer_accepted` \| `offer_declined` \| `rejected` \| `withdrawn` |
| interviews     | interview rounds (v6), see above |
| interviewDate, interviewTime | `YYYY-MM-DD` and `HH:MM`, or empty; worked out from `interviews` |
| status         | `wishlist` \| `applied` \| `followup` \| `interview` \| `offer` \| `rejected` |
| savedAt        | `YYYY-MM-DD` |
| appliedAt      | `YYYY-MM-DD`, or empty while in Wishlist |
| statusHistory  | `[{ status, at, migrated? }]` |
| createdAt, updatedAt | ISO timestamps |

All timestamps (`at`, `createdAt`, `doneAt`…) are ISO times; all calendar dates are your local `YYYY-MM-DD`. Follow-ups and timeline events live inside their job, so they are saved, exported and deleted together with it; a follow-up event's `followUpId` points at a follow-up of the same job, and an interview event's `interviewId` at one of its rounds.

### Migrations

Migrations live in `src/db.js` and run once, in order, when the app opens an older database. If a step fails, the whole upgrade is rolled back and the old data is left untouched.

- **v1 → v2:** saves a snapshot of all v1 jobs in `backups`, then upgrades each job. The old `dateApplied` becomes `savedAt` for Wishlist jobs and `appliedAt` for the rest. New fields start empty, and each job gets one history entry for its current status, marked `migrated`.

- **v2 → v3:** adds the `settings` store for daily goals. Job records are not touched.

- **v3 → v4 (Stage 3):** saves a snapshot of all jobs in `backups` (`pre-v4-…`), then converts each job: the completed-follow-up log and the next follow-up date become entries in `followUps`; a timeline is built from the status history and follow-ups (events whose real time is unknown are marked `migrated`); the outcome is set (Rejected for jobs in the Rejected column, In Progress otherwise); "Company website" sources become Company Career Page. Nothing you entered is dropped.

- **v4 → v5 (Stage 4):** adds the `resumes` and `resumeFiles` stores. Job records are not changed: the typed `resume` names stay as they are, and `resumeId` reads as empty until you pick a library version for a job.

- **v5 → v6 (Stage 5):** adds the `questions` store, saves a snapshot of all jobs in `backups` (`pre-v6-…`), then gives each job an `interviews` list. A job's single interview date becomes one round named "Interview", marked `migrated`: Completed if the date has passed, otherwise Scheduled. Jobs without an interview date get an empty list. Nothing else changes.

- **v6 → v7 (Stage 6):** adds the `analyses` store. No existing record is changed.

- **v7 → v8 (Stage 7):** adds the `offers` store. No existing record is changed; applications already in the Offer column are listed in My Offers → Outcomes so you can add their details.

Backups exported from v8 on also carry offers and your offer priorities; restoring adds or updates offers and never deletes any. Backups exported from v7 on also carry saved job match analyses; restoring one adds or updates them and never deletes any. Backups exported from v6 on also carry the question bank; restoring one adds or updates those questions and never deletes any. Backups exported from v3 on also carry the daily goals; restoring an older backup leaves your goals as they are. Restoring a backup from any earlier version converts its jobs the same way as the migration.

If another tab still has the old version open, the upgrade waits and the page says so.

## Project structure

```
src/
  App.jsx                   wires pages, form, dialogs, import/export, theme
  routes.js                 sidebar groups and pages (ready or "Soon")
  db.js                     IndexedDB access and versioned migrations
  constants.js              statuses, outcomes, job sources
  utils.js                  date labels, follow-up labels, sorting, search match
  index.css                 Tailwind setup and brand colour tokens (royal blue, soft purple)
  services/core.js          shared date, id and text helpers
  services/jobModel.js      job record rules: create, update, move, outcomes, follow-ups, timeline, upgrade, import checks
  services/filters.js       My Applications filters
  services/jobValidation.js form validation and duplicate detection
  services/analytics.js     dashboard calculations: ranges, KPIs, tracker, goals, series, conversion, activity
  hooks/useJobs.js          jobs state backed by IndexedDB
  hooks/useGoals.js         daily goals in the settings store, synced across tabs
  hooks/useResumes.js       resume library backed by IndexedDB, synced across tabs
  services/resumeFiles.js   file type/size/content checks, DOCX text for previews
  services/resumeModel.js   resume records, versions, search/filter/sort, usage analytics, suggestions
  services/timeline.js      timeline event types and helpers (no duplicate events)
  services/interviewModel.js interview rounds: validation, add/update/reschedule/remove, upgrade, calendar lists
  services/questionModel.js question bank: validation, duplicates, search/filter/sort
  hooks/useQuestions.js     question bank backed by IndexedDB, synced across tabs
  services/pdfText.js       PDF text reader (built-in, no library): fonts, object streams, word gaps
  services/resumeText.js    text of a stored resume version (PDF or DOCX), with clear errors
  services/skillCatalog.js  skills list with spellings and what each skill shows
  services/matchText.js     shared text normalising and job-description keys
  services/matchAnalyzer.js rule-based matching, scores with explanations, recommendations, limitations
  services/analysisModel.js saved analysis records: create, clean, group by job, compare versions
  hooks/useAnalyses.js      saved analyses backed by IndexedDB, synced across tabs
  services/offerModel.js    offers: validation, amounts, history, expiry, priorities and preference score, outcomes
  hooks/useOffers.js        offers and offer priorities backed by IndexedDB, synced across tabs
  hooks/useHashRoute.js     page navigation through the URL hash (#/applications)
  hooks/usePersistentStorage.js  asks the browser to keep the data and reports the answer
  pages/OverviewPage.jsx    Overview dashboard
  pages/ApplicationsPage.jsx  My Applications (header, search, board)
  pages/BoardPage.jsx       Kanban board and drag-and-drop
  pages/WishlistPage.jsx    Saved Jobs list
  pages/FollowUpsPage.jsx   Follow-up Reminders
  pages/ResumesPage.jsx     My Resumes library and resume analytics
  pages/InterviewsPage.jsx  Interview Calendar (list and month view)
  pages/PrepPage.jsx        Interview Preparation question bank
  pages/MatchPage.jsx       Job Match Analyzer: form, result, compare, saved analyses (loaded on demand)
  pages/OffersPage.jsx      My Offers: offers, comparison, outcomes (loaded on demand)
  pages/SettingsPage.jsx    Settings & Data Backup
  components/
    layout/AppShell.jsx     sidebar on desktop, menu drawer on tablet/phone
    layout/Sidebar.jsx      brand, Add job, grouped navigation, storage status, theme
    ui/                     Button, StatusBadge, OutcomeBadge, Tag, PageHeader, EmptyState, SearchInput, FormField, Segmented
    charts/                 ColumnChart, BarList, Meter, ChartCard (with "View as table")
    dashboard/              ActivityTracker, KpiGrid, RangeFilter, ActivityFeed, GoalsDialog, OfferCards
    FollowUpDoneDialog.jsx  completes a follow-up with notes and the next date
    resumes/                upload, edit/rename and preview dialogs; file download
    interviews/             round dialog (details, reschedule, preparation) and question dialog
    match/                  analysis result and resume version comparison table
    offers/                 offer card, offer form, decision notes, priorities, comparison, outcomes
    JobPanel.jsx            details panel: outcome, interviews, recruiter, follow-ups, timeline
    FiltersPanel.jsx        filters for My Applications
    Column.jsx, JobCard.jsx board column and card
    PostingLink.jsx         link to the original posting (LinkedIn or other site)
    JobFormModal.jsx        reusable add/edit form
    ErrorBoundary.jsx       recovery screen for unexpected errors
    ConfirmDialog.jsx, Modal.jsx, Icons.jsx
```

Tech: React 19, Vite, Tailwind CSS v4, `idb`, `@dnd-kit/core`.

> Data lives in this browser profile only. Export a backup before clearing site data or switching browsers.
