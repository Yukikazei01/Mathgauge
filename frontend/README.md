# MathGauge frontend demo

Run these commands from the `frontend` folder.

```sh
npm ci
npm run dev
```

Open [MathGauge on port 3847](http://localhost:3847). Use the synthetic participant code `MG-DEMO`, choose Grade 5 or 6 and one topic, and check the facilitator confirmation to start. Use sample entries throughout the learner demo. For the teacher workspace, choose **Teacher sign in** and **Sign in as demo teacher**.

## Navigation

| Route | Purpose |
| --- | --- |
| `/`, `/student/onboarding` | Entry and facilitator confirmation. `/join` redirects to onboarding. |
| `/student/assessment/{sessionId}`, `/student/complete/{sessionId}` | Resume the current item or reopen the thank-you page in the original demo browser. |
| `/teacher/login`, `/teacher/forbidden` | Synthetic role and access states. Protected deep links resume after demo sign-in. |
| `/teacher/dashboard`, `/teacher/students`, `/teacher/students/{studentId}` | Find a participant and open their six-topic competency profile. The shared demo participant uses `/teacher/students/mg-demo` after completing a run. |
| `/teacher/sessions/{sessionId}` | Recorded placement chart, equivalent table, and response evidence. |
| `/teacher/reviews`, `/teacher/reviews/{sessionId}/{evidenceId}` | Queue, original evidence, teacher decisions, and instructional recommendations. |
| `/teacher/item-bank`, `/teacher/item-bank/{itemId}` | Synthetic item quality checks. For example, open `add-unlike-fractions`. |
| `/teacher/tests` | Publish a same-topic fixed test from the item bank, choose its question order, and share its code or learner link. |
| `/teacher/reports` | Apply research filters, preview the row count, and download the same filtered result. |

## Learner demo

- The participant code is a fixed demo value. The mock records learner grade and facilitator confirmation and selects unused items by topic and current placement. Only enumerated sample inputs are recognized. Integers, decimals, fractions, mixed numbers, units, and shape names have fixture aliases. Exact comparison is the default contract, with ±0.01 represented only by approximate-item fixtures. Unknown input is rejected without advancement. A scripted Unclear result gives a retry and appears in teacher evidence after the run closes. It never counts as an attempt or changes placement.
- A nonblank explanation is stored verbatim and receives the item's scripted evidence. A confirmed blank explanation records rule-derived `Misunderstanding` without model evidence. The learner receives only the current prompt, answer format, progression, and operation status.
- The browser-scoped demo store lasts two hours from creation and is cleared on server restart. Refreshing restores the current item, and tab session storage retains current drafts and retry IDs. Closed runs appear in the same browser's signed-in teacher workspace and reports. Signing out removes teacher access while the browser workspace remains available for another demo sign-in.

### Facilitator walkthrough

Use `MG-DEMO`, either grade, the indicated topic, and a nonblank sample explanation such as “I used the steps in the problem” for each response.

| Run | Topic | Sample answers in order | Expected result |
| --- | --- | --- | --- |
| Promotion and demotion | Fractions | `3/4`, `1/2`, `3 1/2`, `1/5` | Question 3 is Developing. Question 5 returns to Beginning. Choose **End assessment** and confirm. Question 1 has Correct reasoning at 60.01 with 0.4002 confidence. Question 3 has competing misconception candidates. |
| Current-tier exhaustion | Geometry | `pentagon`, `rectangle` | The Beginning pool runs out. This is the scripted heuristic path, with reviewed-text answer results and no model score. |
| Ten-item cap | Whole Numbers and Operations | `385`, `446`, `864`, `63`, `210`, `36`, `432`, `77`, `17`, `4,480` | The run closes after ten accepted responses, with an unused Proficient item still available. |
| Unresolved evaluation | Decimals | `0.95`, `2.03`, `36 hundredths`, then `0.36` | The third question stays active after the Unclear result and advances only after the resolved answer. |

After the Fractions run, sign in as demo teacher in the same browser. Open its latest session from the dashboard or the `MG-DEMO` learner profile. Review question 1, correct its label to **Neither**, add a synthetic note and initials, and save. Approve or edit the suggested instructional focus. Download the **Teacher reviews** table filtered to Fractions, then locate the run by its session ID. The CSV preserves the original score and label alongside the reviewed label.

To reach the thank-you page by exhaustion in that run, answer question 5 with `1/2` and a sample explanation. For the full teacher workflow, also open the Item Bank, mark all five checks for `add-unlike-fractions` as **Pass**, save it as **Mark reviewed**, and confirm the updated state in the list. To isolate the new review in Reports, filter **Teacher reviews** by **Fractions**, **Scripted model evidence**, and the run's UTC end date.

The prototype's binary ladder treats anything short of full success as a failure and resets the opposite streak. Here full success requires Correct answer and Correct reasoning, so a resolved Developing response counts as a failure. The prototype allowed some Partial reasoning to qualify as valid and searched adjacent tiers on exhaustion. The demo follows the requested stricter success rule and current-tier stop.

The specified PDF and a canonical calibrated reference implementation were not present in this checkout. Boundary cases use the supplied score and matching rules. The checked-in Python classifier currently uses legacy class names and explanation-only inputs. Future FastAPI work owns exact parsing, DistilBERT prompt-plus-explanation inference, held-out calibration, tuned misconception matching, persistence, and authorization. The demo reads fixed scores, labels, confidence, probabilities, and match states from its fixtures.

## Teacher demo

- The sign-in page uses synthetic roles and a demo-only cookie. **Other demo states** includes administrator, unauthorized, expired, empty workspace, and service error scenarios. Review changes are shared across teacher routes in the browser demo workspace.
- The dashboard counts completed records, pending flagged responses, and unique participant codes with at least one attempted answer. Early-ended records with responses contribute to learners assessed. Answer accuracy uses graded responses as its denominator and displays the fraction.
- The competency profile shows the latest completed record with responses per topic by default, with early-ended evidence and older records available in history. The session chart shows the initial placement and each recorded placement after an answer.
- The review queue opens on pending responses. Filter by topic, grade, mode, and status. For a preloaded Correct reasoning label below 0.60 confidence, open question 2 in `fractions-apr20`. Its score, probabilities and evidence ID are synthetic.
- Item review keeps the original evidence and ladder history separate from confirm, correct, or review-later decisions. Demo saves use initials and timestamps, with revision checks for stale edits and a stable retry identifier. A future API must supply the reviewer’s authenticated identity.
- A completed review can produce a saved-service instructional proposal. Approving or editing it records a separate recommendation and retains its source suggestion. Original evidence and recorded placement remain immutable.
- Participant registration is beyond the current demo. The teacher contract defines the create shape for a future `POST /api/students` adapter.
- The Item Bank uses a separate synthetic fixture set with draft MATATAG competency descriptions. The 55-item Streamlit reference bank stays in the Python prototype. Save five passing checks to make a pending item eligible for batch review, or record a revision need and note.
- **Custom tests** default to one attempt per participant code. The teacher can set a higher limit before publishing. Learners can use the code from a different browser on the same server and should use their assigned synthetic participant code consistently. An attempt counts when started, including an early exit. Returning with the same code in the same browser resumes an active attempt. Questions and order are fixed at publication, and results belong to the publishing teacher's demo workspace. Codes, results, and limits expire with that workspace or on server restart. Real learner identity and durable attempt limits require backend integration.
- Research reports use inclusive UTC session-end dates and preview the same authorized, filtered records as the CSV endpoint. Session, response, and teacher-review exports use participant codes. Response exports use the latest saved teacher review, and the teacher-review table shows saved review revisions. Free-form review notes and reviewer initials are outside the export schema.
- CSVs label scripted model evidence and heuristic evidence separately and count complete, partial, missing, and inapplicable model evidence. Formula-like text receives a literal-text prefix for spreadsheet opening. FastAPI will need to enforce dataset access and filtering before real exports are enabled.

## Service contracts

- `src/features/demo` owns deterministic assessment fixtures, the progression service, and the shared browser workspace. Public learner contracts live in `src/features/learner`. Answer keys, saved evidence, and facilitator metadata stay on the server.
- A future FastAPI adapter needs a participant-code session contract, consent and assent confirmation, anonymous response submissions with idempotency, and an authorized teacher evidence view. The existing FastAPI endpoints use room codes and `student_name` and do not yet provide this contract.
- `src/features/teacher` owns the teacher fixtures, demo access, and review service. Item difficulty, response tier, and session placement remain separate. Production account verification and role enforcement require FastAPI.
- See the [architecture handoff](../PROJECT_CONTEXT.md#frontend-first-milestone-handoff) for the OpenAPI comparison, proposed endpoints, field and state mappings, persistence, and model-evaluation milestones.

## Checks and deployment

```sh
npm run lint
npm test
npx tsc --noEmit
npm run build
```

The milestone verified both synthetic workflows in Chromium, including keyboard-only learner completion and a filtered teacher-review CSV from the same run. Fourteen routes were checked at 360, 768, and 1280 CSS pixels, with a separate native 200% browser zoom pass. Accessible names, error focus, and the chart's table alternative were checked using the browser accessibility tree and automated axe checks. A manual screen-reader pass and other browser engines remain outside this verification.

The existing Python checks also passed. Run `python -m unittest test_pipeline` from the repository root and `uv run --no-project --with pytest --with-requirements requirements.txt python -m pytest tests -q` from `backend`.

Production builds disable demo pages and endpoints unless the runtime server sets `MATHGAUGE_DEMO_ENABLED=1`. Enable this only for a synthetic-data demo. Deploying the real app requires backend-enforced teacher authorization, participant access, and durable session storage.

To verify the standalone build locally in PowerShell, from `frontend` after `npm run build`:

```powershell
Copy-Item -LiteralPath '.next/static' -Destination '.next/standalone/.next/static' -Recurse -Force
Copy-Item -LiteralPath 'public' -Destination '.next/standalone/public' -Recurse -Force
$env:HOSTNAME = '127.0.0.1'
$env:PORT = '3847'
$env:MATHGAUGE_DEMO_ENABLED = '1'
node .next/standalone/server.js
```
