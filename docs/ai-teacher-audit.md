# AI teacher audit (Nov 30, 2026)

What was there before the redesign, found by reading the code and running the app locally
(fake AI services) at 1280, 820 and 390 px wide.

## Starting a lesson
1. The Learn page borrows the Create page's form. The first thing you see is the AI-limit box,
   then one textarea labelled "Paste your notes, type a topic, or attach a file", which mixes
   three different things into one box.
2. There are no example topics and no way to say how deep to go (basics vs advanced) or how
   to be taught (examples, exam prep, step by step). The server prompt is the same for everyone.
3. While a lesson is being made, the only feedback is one line of grey status text. The
   student can't tell if it's working, and nothing says what's happening.

## The classroom
4. No outline. "Step 1 of 11" is the only sense of where you are. The model writes a `plan`,
   but the server throws it away, so the student never sees the sections.
5. The teacher has one state: talking or not. "Talking" is switched on before the audio has
   loaded, so the robot looks like it's speaking while nothing plays. When the natural voice
   fails, it silently falls back; when no voice works at all, nothing tells the student.
6. Controls are a row of mixed buttons plus a raw white `<select>` for the voice. On phones they
   wrap onto three rows and push the board up to about half the screen.
7. Closing the lesson (× or Esc) loses your place. Reopening a saved lesson starts from step 1.

## Questions
8. The answer is spliced into the lesson. After it finishes, the next lesson step is drawn on
   the answer's page (the page logic walks back to the answer's "clear" step), so the board
   mixes the answer and the lesson.
9. There's no "back to the lesson" control and nothing on screen says you're in an answer.
10. The question's context is the whole lesson, but not where the student is right now, so
    answers can't say "what I just drew".
11. Loading is a grey line of text; the teacher doesn't look like it's thinking.

## Understanding
12. There are no checks during the lesson. The only check is 2-4 multiple-choice questions at
    the very end. Nothing asks the student to explain anything in their own words, and nothing
    adapts to what they get wrong.

## The end
13. The end screen is the multiple-choice quiz on the board and two buttons. No summary of what
    was covered, no takeaways, and nothing about what to review.

## Kept as is (working)
- Lesson generation (Claude, forced tool use, page breaks, sketches, 3D, flow simulations).
- File reading (PDF, Word, photos) and its size and cost checks.
- Voice providers (Azure, on-device Kokoro, device voice) and their fallbacks.
- Usage limits, sessions, saving lessons as study sets.

## Backend limits (not solved, stated honestly)
- Each understanding check the student answers is graded by Claude and counts as one of their
  daily teacher questions (10 for guests, 20 signed in). Skipping is always allowed, and when
  the questions run out, the check shows what a good answer includes instead of a grade.
- Lessons made before this change have no sections, checks or takeaways. The outline falls back
  to the lesson's pages, and those lessons simply have no checks.
