# Is the AI right? Traceability, reports and the accuracy test

Three parts that work together:

1. **Traceability**: every AI-written set and question can be traced to what wrote it.
2. **Reports**: students can say an answer is wrong.
3. **The accuracy test**: we measure how often answers are right, and publish the number.

Developers use `/checks.html` (linked from the dashboard). Students see `/accuracy.html`.

## Traceability

`api/_trace.js`. Each AI reply gets an id: `S-` for a set, `P-` for a batch of practice
questions, `Q-` for a Quick help answer. The server keeps the model that answered, the version
of our instructions, the date and what kind of material it came from. It doesn't keep the
material or who asked.

The instructions' version is a fingerprint of the prompts themselves, so changing a word changes
the version. Nobody has to remember to bump a number.

The id is saved with the set, follows it into practice questions, mistakes and class sets, and is
shown under the set's list of terms. Sets made before December 24, 2026 have no id.

## Reports

`report.js` and `api/quality.js`. "Report a problem" is on AI-written flashcards, quiz questions
(after answering), practice and exam questions, and Quick help. It isn't on match, boss battles
or The Tower yet, or on the voice tutor. The same question reported twice is one report with a
count. Reports are kept for 400 days, newest 1,000.

**Never work out the accuracy from reports.** Most wrong answers are never reported.

## The accuracy test

`api/_evalcases.js` holds the cases, `api/_evals.js` the checking and the sums.

1. For each of 42 cases (7 subjects, 4 topics and 2 pages of notes each) the app makes a set and
   six practice questions, through the same functions students' requests use.
2. Claude Sonnet 5.6 answers every question itself. It is never shown our answer.
3. Every disagreement goes to a person. So does a random tenth of the agreements.
4. The score is worked out from those.

How it counts:

- A question a person calls bad (confusing, or two right answers) counts as **not right**.
- If the random check finds mistakes both models missed, the same share is taken off the
  answers nobody looked at.
- The margin is a 95% Wilson interval on the number of answers tested. It treats answers as
  independent, and doesn't add the uncertainty of the random check, so the true margin is a
  little wider.
- Flashcards are reported separately. The checker sees the card and judges it, which is a
  weaker test than answering blind.

A result can be published only when the run is finished, every quiz and practice answer that
needs a person has been checked, and there are at least 200 answers. If the model or
instructions change, the page marks the published result out of date.

Not measured here: marking of written answers, put-in-order questions, Quick help, and sets made
from uploaded files. The voice tutor has its own test, below.

### Running it

Quick look: 7 cases, about 80 answers, not publishable. Full test: 42 cases, about 450 answers.
Each asks twice before spending. Keep the page open while it runs; if it closes, press Continue.

It uses the server's own Anthropic key, with its own limits, separate from the students' daily
AI budget:

| Setting | Default | What it does |
| --- | --- | --- |
| `EVAL_RUN_BUDGET_USD` | 6 | A run stops before it can cost more |
| `EVAL_MONTHLY_BUDGET_USD` | 15 | All runs in a month |
| `EVAL_CHECK_MODEL` | `claude-sonnet-5-6` | The model that checks |
| `EVAL_PRICE_IN_PER_M`, `EVAL_PRICE_OUT_PER_M` | 2, 10 | Its price. Change these with the model |
| `EVAL_MIN_TO_PUBLISH` | 200 | Fewest answers that can be published |

### When to run it

- A quick look after changing a prompt.
- A full test after changing the model, or before showing the number to a school.
- Keep the cases as they are so runs can be compared. If you must change them, bump
  `CASES_VERSION`.

## The tutor test

The voice tutor can't be tested like a quiz: what matters is a whole lesson, spoken and drawn.

1. `api/_tutorcases.js` holds 24 lessons. Each is what a pretend student types, an answer key
   worked out by hand, what a good tutor has to do, and which drawing was asked for.
2. "Run" on `/checks.html` opens the Learn page in a new tab. `tutor-test.js` types the student's
   part into the real page, so it is the real tutor, the real tools and the real board. Every word,
   tool call and drawing is recorded.
3. Some problems are read straight from the recording: a drawing that was asked for and never
   appeared, a turn nobody answered, an error the student was shown.
4. Claude Sonnet 5.6 reads the recording with the answer key and quotes what is wrong. The
   transcript is of speech, so it ignores spelling and mishearings.
5. A person marks each objection as real or not. Until then it counts as real.

The score is **lessons with nothing wrong**. It is a hard test on purpose: one wrong sentence or one
missing drawing fails the lesson. Teaching style (talking too long, not asking anything) is listed but
not counted.

It runs silently, saves nothing about the pretend student, and doesn't use tutor time or count as
use. It does use the Google key's own limits. The student types instead of speaking, so problems
with hearing the student are not covered. Keep the tab in front: browsers slow down hidden tabs.
