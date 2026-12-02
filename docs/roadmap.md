# Cram Arcade roadmap and status

Tracks the master improvement brief (Dec 1, 2026). "Done" means built, covered by `npm test`
and checked on screen. Anything only checked with the fake AI says so.

## Stage 1: core product quality

| Item | Status | Notes |
| --- | --- | --- |
| Set sizes: Quick, Standard, Comprehensive | Done | Quick 6-15 cards, Standard 10-40, Comprehensive 24-60 (up to 24 questions). Comprehensive is an upper limit: the AI is told to stop when the material runs out, and the set says so when it comes back short. |
| Grounded generation | Done | Keeps the material's wording, one idea per card, duplicates dropped on the server, and a "left out" note when part of the material was unclear. Cards from notes or files carry a "From: ..." source label when the AI could tell. |
| Choose an exact number of cards | Not built | The three sizes cover it without another control. Cards can be added or removed in the editor. |
| Edit a set | Done | Cards: edit, add, delete (with undo), reorder. Questions: edit the question, choices, correct answer and explanation; add; delete. Rename and subject. Saves with one button; closing with unsaved changes asks first. |
| Regenerate one card with AI | Not built | Needs a new AI endpoint. |
| Keep the original material | Not possible by design | Notes and files are never stored (see the privacy policy). Source labels on cards are kept through edits. |
| Keep progress through edits | Done | Renaming carries over linked tests, past results, best times and remembered mistakes. Rewording or removing a card drops the AI-built practice questions for that set (they could now be wrong) and any remembered mistakes on questions that no longer exist. |
| Sync and edits | Done | When a set is on both the device and the account, the most recently saved copy wins. |
| Library | Done | Search (names, subjects, every term and answer), subject chips, sort (newest, A to Z, most cards, lowest score), pin to top, edit, delete, last score on each set. Holds 40 sets (was 30); pinned sets are never the ones dropped. |
| Quick practice | Done | One tap from Home, a set, or Practice. 8 questions from this device, so it starts at once. Up to 4 due mistakes come first. Level follows the last practice session on the set. No written answers (they need AI marking). While you answer, the AI writes up to 4 deeper questions and swaps them in for fact questions you haven't reached; this uses one of the day's AI practice builds, and only when the set has fewer than 3 unseen built questions at that level. |
| Customize practice | Done | The old builder, behind a disclosure. Categories keep their names with plain-language labels: remember the facts, work out why, apply it, explain it. |
| Home | Done | Continue studying cards have Quick practice and Open. Phone Home is about a quarter shorter. |
| Navigation labels | Done | Tablet widths show each label under its icon. |

## Stage 2: learning intelligence

| Item | Status | Notes |
| --- | --- | --- |
| Memory of mistakes | Done | Fed by practice sessions, exams and what's missed in the games. Wrong answers return next session, then after 1, 3 and 7 days; four right in a row retires them. |
| Review mistakes | Done | On the Practice page (and a link on Home when any are due): the question, your answer, the right answer, why. Try it again, try a similar question (written by the AI, uses one practice build), or mark it understood. |
| Work on these | Done | Weak topics, kinds of question and formats from recorded marks only: at least 4 marks attempted and 60% or lower. Questions missed more than once. "Getting better" when the last session beats earlier ones by 25 points. Says so plainly when there isn't enough to go on. |
| Synced progress | Done | Signed in: the last 30 results, the last 3 exams in full, and the mistake memory sync with the account. Combined by id, so nothing is counted twice; cleared mistakes stay cleared on other devices. If the account's storage is full, exam papers stay on the device and the rest still syncs. Checked with two browsers on one account in `npm test`, with the fake sign-in; not yet with two real devices. |
| Guests | Done | Results screens and the Practice page say progress is on this device only, with a sign-in link. |
| Offline | Partly | Work done offline is kept on the device and sent at the next successful sync; there is no queue or retry timer beyond that. |
| Built practice questions | Not synced | They stay on the device and are rebuilt on another one. |

## Stage 3: AI teacher

| Item | Status | Notes |
| --- | --- | --- |
| Finds out what you know first | Done | An optional "What do you already know about it?" box. The lesson skips what's known, fixes a misunderstanding first if the answer shows one, and starts where the student gets unsure. |
| Teaches in turns | Done | Every teaching section ends with a question answered in the student's own words (up to 5 a lesson, was 3). |
| Adapts to answers | Done | A wrong or partial answer gets a second explanation, then a simpler follow-up question to confirm it clicked. Any answer can also make the teacher rewrite the next section (shorter and deeper if the student already knows it, slower with the missing piece first if not); the lesson says when it has. All in the one grading call, so it costs the same teacher question as before. |
| Still written up front | Honest limit | The first plan for the whole lesson is still written before it starts, so the outline can be shown. What changes during the lesson is the next section, one at a time, after each answer. |
| Learn from a set or from mistakes | Done | "Learn it with the AI teacher" on a set sends its terms plus what was got wrong in it; "Learn these with the teacher" in Review mistakes builds a lesson around the mistakes. |
| Exact graphs | Done | The teacher gives an equation or points and the app plots them: real axes, ticks and scale. A curve the app can't read is not drawn. Checked in `npm test` (the curve passes through its marked point). |
| Parts of a thing | Changed | Things with complicated real shapes (a cell, the heart, the eye) are now a labelled list of parts and what each does, not a freehand drawing. Less pretty, never wrong. |
| Freehand drawings | Restricted | Only for simple shapes and schematics, at most 5 labels. The server drops a drawing whose labels overlap or run off the board and shows its words instead. Positions inside a drawing still come from the AI and aren't otherwise checked. |
| Real diagrams (photos, textbook figures) | Not built | Would mean fetching licensed images from a library such as Wikimedia Commons. |
| Natural voice | Blocked | Needs an Azure Speech key (`AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION`), which needs an adult's Azure account. Without it the lesson uses the device's own voice. |
| Voice and microphone on real phones | Untested | Not verified on hardware. |

## Stage 4: school readiness

- To build: practice and exam results reaching the teacher dashboard, teacher-assigned
  practice and exams, teacher access tied to sign-in (today it is a key kept in the teacher's
  browser), what-to-do-each-day test plans.

## Stage 5: polish

- Performance, visual consistency, final accessibility pass.
