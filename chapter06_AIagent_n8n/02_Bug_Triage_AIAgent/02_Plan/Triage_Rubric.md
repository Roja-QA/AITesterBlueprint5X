# Triage Rubric — Bug Triage AI Agent

- Author: M Roja
- Role: QA Engineer
- Used by: `RICEPOT_System_Prompt.md` (Context section). If you change a rule here, change it in the prompt too.

---

## 1. Severity: technical impact of the defect
Severity is stored in Jira as a **label**. A bug always has exactly one.

| Severity | Label | Use when the summary/description shows… | Examples |
|---|---|---|---|
| **Critical** | `severity-critical` | Crash, hang, data loss or corruption, a security or privacy exposure, wrong payment/billing, or a **core flow blocked with no workaround** (login, signup, checkout, creating or running a campaign) | 500 error on login; payment charged twice; another user's data visible |
| **Major** | `severity-major` | A main feature is broken or gives wrong results, **but a workaround exists**; wrong data shown or saved; a significant performance problem | Report shows wrong conversion numbers; filter ignored but manual search works |
| **Minor** | `severity-minor` | A non-core feature misbehaves; a UI or validation issue with small functional impact; an easy workaround exists | Tooltip shows the wrong text; sort order wrong on a secondary list |
| **Trivial** | `severity-trivial` | Cosmetic only, with no functional impact | Typo, alignment, colour, icon spacing |

When the evidence fits between two levels, pick the **lower** one, set confidence to Medium or Low, and state what would raise it.

## 2. Priority: business urgency to fix
Allowed values (Jira defaults): **Highest, High, Medium, Low, Lowest**.

Start from the default for the severity, then move **at most one step** using the adjusters.

| Severity | Default priority |
|---|---|
| Critical | Highest |
| Major | High |
| Minor | Medium |
| Trivial | Low |

| Adjuster (only if stated in the ticket) | Effect |
|---|---|
| Environment is **Production**, or the bug is customer-facing or reported by a customer | +1 step |
| Blocks a release, a demo or other testing | +1 step |
| Affects many or all users, or happens **always** | keep / +1 step |
| Only in QA/dev, one rare browser/device, or **intermittent / once** | −1 step |
| Only an internal/admin screen | −1 step |

Highest is the ceiling and Lowest is the floor. Never use an adjuster the ticket text doesn't support.

## 3. Risk / Comments checklist
For every ticket, write short bullets covering:
1. **Impacted area**: the module or page named in the ticket.
2. **User / business impact**: who is affected and how (only what the text supports).
3. **Regression risk**: related flows that might share the defect. Mark these `(Inference — low confidence)`.
4. **Security / data concern**: only if the text mentions data, auth, payment or personal info.
5. **Suggested retest scope**: what QA should re-run after the fix.
6. **Missing information**: mandatory details absent from the ticket (steps, expected, actual, environment, build, browser/device, frequency).

## 4. Confidence
| Level | When |
|---|---|
| High | Steps, expected and actual results, and environment are all present and clear |
| Medium | One or two of the above are missing, but the impact is still clear |
| Low | The description is empty or one line, or the impact is unclear. The card must list the missing info |

## 5. Jira comment template (wiki markup)
```
h3. AI Triage
* *Severity:* Major (was: none)
* *Priority:* High (was: Medium)
* *Confidence:* Medium

h4. Rationale
* Severity: …
* Priority: …

h4. Risks / Impact
* …

h4. Missing information
* …   (or "None")

h4. Suggested retest scope
* …

----
_Triaged by QA Bug Triage Agent — confirmed by <name>_
```
