# Learn, Practice, Assess: how Cram Arcade is organised (Dec 1, 2026)

## Before

Five places in the navigation: Home, Learn, Create, Library, Class. Games were only reachable
by opening a set. Every question in the app was multiple choice (or a flashcard). Nothing
after a game said what to do next, and there was no exam.

## Now

| Place | What it's for | What's in it |
| --- | --- | --- |
| **Home** | What to do next | Your current set, the three sections, upcoming tests |
| **Learn** | Understand it | AI teacher lessons, understanding checks, follow-up questions, your past lessons |
| **Practice** | Strengthen it | Practice sessions (level, focus, length), and the five games: flashcards, quiz, match, boss battle, The Tower |
| **Assess** | Check it | Mock exams (sets, level, length, timed or not), past exams to review |
| **Library** | Your material | Saved sets and lessons, "New study set" |

**Create** is a button in the header on every page, and the first thing on Home.

### Home, in order (Dec 1 redesign)

1. **Create a study set**: "What are you studying today?", a topic box and one primary
   button, plus three other ways in (notes/PDF/photo, voice, your own cards).
2. **Continue studying**: up to three recent sets with the last real result on each. Hidden
   for someone with no sets.
3. **Study it three ways**: Learn, Practice, Assess, one card each, listing what's inside.
4. **Upcoming tests**: a compact list with Add a test and the calendar.
5. **Rewards, friends and class**: level and tickets, Prize counter, Crew and Class, in one
   quiet row at the bottom.

The header holds only the five places, Create, the ticket count and the account. Sound moved
into the account panel. Creating a set ends on the set itself with a "ready and saved"
message, a list of every term to check, and a button into Practice.

### Navigation by screen size

- **Wide screens (1100px and up)**: a rail down the left side holds the five places, then
  Prize counter, Crew, Class and Calendar, with the AI set allowance at the bottom. The same
  buttons are moved there, not copied, so there is one set of controls.
- **Tablets and small laptops**: the five places sit in the header. On narrow bars each label
  sits under its icon, so nothing is an unlabelled icon.
- **Phones**: the five places are a bar along the bottom.

### Where the AI set limit shows

How many AI study sets are left today (3 a day as a guest, 5 signed in) is shown under the
create box on Home, at the top of the Create form, and in the side rail on every page.

## One question model

`practice.js` runs practice sessions and exams from one question shape:

- **Category** (what it asks you to do): knowledge, thinking, application, communication
- **Level**: easy, medium, hard
- **Topic**: named by the AI and reused across questions on the same idea
- **Format**: multiple choice, true or false, fill in the blank, short answer, calculation,
  put in order, written answer
- Expected answer, explanation, and for written answers 2-4 marking points and a model answer

Six formats are marked in the browser. Written answers are marked by Claude against the
marking points, in one request per session, and every AI mark is labelled as a guide. When
the AI says it wasn't sure, the student is told. If marking isn't available, written answers
are left out of the score and shown with their marking points, never guessed.

Easy knowledge questions are made from the set itself with no AI. Everything else is written
by Claude from the set's terms, facts and lesson, and kept with the set on that device, so
the next session at that level usually needs no AI.

## Feedback

Every practice session, exam, quiz, match round, flashcard pass and boss battle ends with:
what happened (score, accuracy, right and wrong, time), what to review (the questions missed,
the right answer and why), and what to do next.

Strengths and weaknesses are only stated for a topic or question type the student attempted
at least twice. Blank answers are not counted as evidence. The level suggestion on the
Practice page needs two sessions at that level, not one.

## The cycle

- A lesson ends with "Start a practice session".
- Practice results point to Learn (a weak topic, filled in for the AI teacher), to more
  Practice (missed questions, a weak question type, the next level up or down), and to Assess.
- Exam results point back to Learn and Practice, then to a retake.
- Game feedback offers the missed questions again, the AI teacher, or a mock exam.

## Limits to know about

- **AI allowance.** Building questions and marking written answers each count as one
  "AI practice" use: 6 a day for guests, 12 signed in (set with `AI_DAILY_PRACTICE_*`),
  inside the same dollar budget as everything else. A typical exam uses 2 (write it, mark it).
- **Results stay on the device.** Practice and exam results are not synced to the account
  and are not sent to teachers. Class reports still cover the quiz, flashcards and boss battle
  only.
- **Built questions stay on the device** too, so a second device builds its own.
- **Exams reuse questions** already built for a set at that level before writing new ones
  (least recently seen first), so a student who has practised a lot at one level may meet a
  familiar question.
- **Marking by AI can be wrong.** It is labelled, shows which marking points it counted, and
  shows a model answer so a student or teacher can check it.

## Not built yet (kept out of the interface)

Adaptive practice that changes level mid-session, more interactive formats (diagrams to
label, drag to match), exam results in class reports, and syncing results across devices.

### Settings

One sheet, opened from Home's last row (the side rail on wide screens) or from the account
panel: sound effects, the teacher's voice, text size, reduce motion, the default size for new
AI sets, timed or untimed mock exams, the tour, the policies, where your data is kept, and
"Erase this device" (asks twice; keeps only the device id that counts the day's AI use).
