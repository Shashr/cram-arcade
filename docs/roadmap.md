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
| Adapts to answers | Done | A wrong or partial answer gets a second explanation, then a simpler follow-up question to confirm it clicked, and a short lead-in (1-3 steps) written for that student before the next section. The planned section stays whole, so nothing is skipped. All in the one grading call, so it costs the same teacher question as before. Checked against the real AI on the live site. |
| Still written up front | Honest limit | The first plan for the whole lesson is still written before it starts, so the outline can be shown. What changes during the lesson is the next section, one at a time, after each answer. |
| Learn from a set or from mistakes | Done | "Learn it with the AI teacher" on a set sends its terms plus what was got wrong in it; "Learn these with the teacher" in Review mistakes builds a lesson around the mistakes. |
| Exact graphs | Done | The teacher gives an equation or points and the app plots them: real axes, ticks and scale. A curve the app can't read is not drawn. Checked in `npm test` (the curve passes through its marked point). |
| Parts of a thing | Changed | Things with complicated real shapes (a cell, the heart, the eye) are now a labelled list of parts and what each does, not a freehand drawing. Less pretty, never wrong. |
| Freehand drawings | Restricted | Only for simple shapes and schematics, at most 5 labels. The server drops a drawing whose labels overlap or run off the board and shows its words instead. Positions inside a drawing still come from the AI and aren't otherwise checked. |
| Real diagrams (photos, textbook figures) | Not built | Would mean fetching licensed images from a library such as Wikimedia Commons. |
| Natural voice | Blocked | Needs an Azure Speech key (`AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION`), which needs an adult's Azure account. Without it the lesson uses the device's own voice. |
| Voice and microphone on real phones | Untested | Not verified on hardware. |

## Stage 4: school readiness

| Item | Status | Notes |
| --- | --- | --- |
| Practice and exam results reach the teacher | Done | For sets from a class: the marks, the level and marks by kind of question. Never the questions' answers or what the student wrote. Shown in each student's recent activity. |
| Teacher assigns practice or a mock exam | Done | An Assignments tab on the class dashboard: type, set, difficulty, length, optional due date (up to 12 per class). Students see them in their Class panel with Start, and "Done: 80%" after. The teacher sees who has done each one, best score, tries, and the weakest kind of question. |
| Permissions | Done | Only the class's teacher key can assign, remove or read results; only students who joined can post results; results are only accepted for sets in that class. Checked in `npm test`. |
| Teacher access across devices | Done, with a condition | A signed-in teacher's class keys travel with their account. A signed-out teacher is now told their access is in this browser only, with a sign-in link. Separate teacher accounts with passwords or school single sign-on are not built. |
| Test study plans | Done | Each planned session suggests what to do: learn it, quick practice, mock exam, review mistakes (in that order, scaled to how many sessions there are). The student can change any session's activity, start it from the plan, or remove it. |
| Assigning to individual students, or grading written answers for the teacher | Not built | |
| Checked with a real teacher and class | Not done | Only the automated school workflow, with the fake sign-in. |

## Stage 5: polish

| Item | Status | Notes |
| --- | --- | --- |
| Screen-by-screen audit | Done | A script walked 22 screens and dialogs at phone and desktop size checking for controls with no name, tap targets under 32px, text under 11.5px and contrast under WCAG AA. Found and fixed: the lesson's Sections button had no name on phones; two text-link controls and two disclosure labels were 22px tall; the game tabs' labels were under 11px on phones; a calendar chip was 3.2:1. |
| Worst-case text | Done | Long unbroken words, long names, non-Latin text and emoji no longer push any page sideways (was broken on Practice, the quiz, the editor and practice sessions). |
| Phone feel | Done from code | Tap flash, double-tap delay, text selection on buttons, input zoom, sticky hover, scroll chaining, status bar colour. Not verified on a real phone. |
| Library | Done | A list with thin rules instead of a grid of rounded cards. |
| Contrast | Done | Placeholders, reminder buttons on hover, calendar chips. |
| Performance | Measured, not changed | About 200 KB compressed for the whole app (scripts 143 KB, styles 45 KB, page 12 KB), cached by the service worker after the first visit. No build step or minifying was added. |
| Real devices | Not done | Nothing in this project has been checked on a physical phone or tablet, with a screen reader, or with real audio. |
| Rounded panels elsewhere | Partly | Practice, Assess and the Create form still use rounded panels. The arcade look (chunky shadows, bouncy motion) is kept on purpose. |


# Product evolution brief (December 2026)

Five stages: A accounts and school profile, B progress dashboard, C admin analytics and
plans, D learning-first rewards and Boss Battle, E overlays and seasonal theme.

## Stage A: accounts, setting up, real results

| Item | Status | Notes |
| --- | --- | --- |
| Sign-in needed to create | Done | Visitors can look around and play the example set. Creating, the AI teacher, custom practice, mock exams, tests, classes and crews open a popup saying what needs an account. The AI endpoints return 401 without a valid session, so it can't be skipped from the browser console. |
| Email and password accounts | Done | Sign up, sign in, change password. Salted scrypt hashes, per-account lockout after 8 wrong tries in 15 minutes, same answer for a wrong password and an unknown email. |
| Forgotten passwords | Done, with a limit | Reset with a 16-character recovery code shown once at sign-up (and replaceable from the account screen). There is no email service, so there are no emailed reset links and addresses are not verified. Someone who loses both the password and the code can't get back in. |
| Setting up | Done | Five short steps: grade, subjects, hardest subjects and goals, what's coming up, recent results. Grade and one subject are required; the rest can be skipped. "Finish later" leaves a reminder on Home. Editable later from Settings. |
| Grade is used | Done | Sent with study-set and lesson requests so the AI writes at that level. Subjects, goals and marks are never sent to the AI. |
| Tests and assignments | Done | Each has a type and a subject. Removing one now stays removed on other devices (it used to come back on the next sync). |
| Real results | Done | A test whose date has passed asks how it went; results can also be added directly. Labelled as the student's own record, not official grades. |
| Hardest subjects, goals and target average | Collected, not used yet | Saved to the profile. Stage B's dashboard is what uses them; until then they only appear when editing the profile. |
| Existing users | Preserved | Sets and progress on a device stay there and join the account at sign-in. People already signed in with Google are asked to set up on their next visit and can put it off. |
| Android app | Untested | Google sign-in doesn't work inside the app, so it now offers email sign-in. Not checked on a phone. |
| Microsoft sign-in with the new popup | Untested | Not configured on the live site. |

## Stage B: progress

| Item | Status | Notes |
| --- | --- | --- |
| Progress page | Done | A sixth place in the navigation. Marks over time with the student's target, one block per subject with its own chart, the last 7 days' mix of studying, then upcoming tests and results (moved here from the bottom of Home). |
| Focus next on Home | Done | Up to three suggestions from plain rules (a mark to add, a test within a week, mistakes due, only games this week, the subject with the lowest recent marks, no mock exam in two weeks). Each one quotes the numbers it came from. No AI involved. |
| Which set belongs to which subject | Partly | A set made for a test takes that test's subject; otherwise it's matched only when exactly one of the student's subjects fits. Sets can't be assigned to a subject by hand yet, so "Practice here" can read "No study set" for a subject the student has studied. |
| Activity counts | Done, with a limit | Lessons, practice sessions, mock exams and game rounds are counted per day and sync with the account. After a sync between two devices the larger count for a day is kept, so the same day studied on two devices is under-counted rather than doubled. |
| Games and tickets | Done | Three game rounds a day earn tickets; each practice session, lesson or mock exam adds three more (up to twelve). Games are never locked, only their tickets. |

## Stage D: study first, games second

| Item | Status | Notes |
| --- | --- | --- |
| Tickets follow studying | Done (shipped with Stage B) | See "Games and tickets" above. The week's mix on Progress and the "only games this week" suggestion on Home use the same counts. |
| Boss Battle: the answer after a miss | Done | The fight stops on a card with the right answer and the explanation, and waits for "Got it". Nothing counts down while it's open, including The Deadline's clock. It used to flash for two seconds. |
| Boss Battle: missed questions come back | Done | A missed question returns three questions later and is labelled as one you missed. The end screen counts right first time, missed then fixed, and still to learn. |
| Boss Battle: follows how you're doing | Done, within limits | Three levels of question: flashcard matches, the set's quiz questions, and reasoning questions if practice has already built some for the set. Two right in a row moves up, a miss moves down and gives 30% more time on the next two questions; three in a row trims the time by 15%. A set with only flashcards has one level, so only the timer adapts. |
| Other question types in Boss Battle | Not built | Still multiple choice only. Typed and ordering questions would need a different pace of fight. |
| Compared with competitors | Judgement, not measured | Blooket and Gimkit keep asking missed questions and Quizlet's games show the answer after a miss; this now does both. They have live multiplayer; this doesn't. |


## Stage C: what the developers see, and plans

| Item | Status | Notes |
| --- | --- | --- |
| Usage counts | Done | Daily totals of sign-ups, sign-ins, AI use (counted by the server) and lessons, sessions, exams, each game, tests and marks added, setups finished (reported by the page). Different active accounts per day, 7 and 30 days, stored as keyed hashes. Grade and subject tallies. No per-student data. |
| Developer dashboard | Done, needs one setting | `/admin.html`. The server answers only for a Google account whose verified address is in `ADMIN_EMAILS`. That setting has to be added in Vercel before it works on the live site. |
| Page-reported counts | Limit | A signed-in student could inflate them with a script. Rate-limited to 240 an hour per account. Good for trends, not for anything that matters. |
| Counting started | Limit | Totals begin from the day this shipped. Accounts made before that aren't in "Accounts", and are never back-filled into the daily history. |
| Plans | Done | Free and Premium differ only in daily AI limits (5/12/20 against 25/60/100 for sets, practice builds and teacher questions). Read on the server for every AI request. |
| Payments | Not built, on purpose | No checkout, no card fields, no payment provider. Premium can only be given to an account by a developer, for testing. |
| Premium features beyond limits | Not built | The Plans screen lists only what the code enforces. |

## Stage E: overlays and seasons

| Item | Status | Notes |
| --- | --- | --- |
| One backdrop | Done | Every dialog (sheets, lesson, sessions, editor, setup) sits on the same dimmed, blurred backdrop that fades in; work screens get a darker one. The page behind no longer scrolls while something is open. |
| Closing animation | Not built | Dialogs still close instantly. A fade-out would mean delaying every close, which the rest of the code (and the tests) assume is immediate. |
| Season system | Done | `seasons.js` picks a season by date and sets `data-season`; each season is one table row plus its styles. A switch in Settings turns it off. |
| Holidays | Done | 1 to 31 December: a string of lights under the top bar on every page, a hat and snow on the sign, a small tree beside the greeting, snow resting on Home's new-set panel, and more snow falling behind Home. Lights twinkle slowly and stop when motion is reduced. |
| Winter | Done | 1 January to 28 February: colder light from above, snow on the sign, and slow snow behind Home only. No snow on study screens, Progress, Assess or Library. |
| Other seasons | Not built | Only the holidays and winter have styles. From 1 March the app looks the way it did before until another season is added. |
| Real devices | Not checked | The backdrop blur and the snow haven't been run on a real phone, where blur can cost frames on older hardware. |

## Consistency pass: one layout, subjects, simpler pages

| Item | Status | Notes |
| --- | --- | --- |
| One content width | Done | Home, Learn, Practice, Assess, Progress, Library and New study set share one 960px column. |
| One page header | Done | The same header on every main page: title, one line of help, one action on the right. Learn, Practice and Assess carry their mark. |
| One colour per mode | Done | Learn blue, Practice green, Assess pink, in the tabs, page marks, the week's mix and the practice list. Yellow stays the colour for the main action. |
| Names | Done | "New study set", "Lesson", "Study set", with a small AI badge where the AI made it. |
| Spacing scale | Partly | 8, 16, 24, 32 are used by the shared layout and everything added in this pass. Older components (games, boss battle, lesson whiteboard) keep their own spacing. |
| Navigation | Done | Tickets say "tickets" and show the level beside them. Settings is a cog in the top right corner, next to your initial (first name beside it on wide screens). Prize counter, Crew and Class sit in the side rail on wide screens and in the account menu otherwise. The footer holds only legal links. |
| Background | Done | The moving background shows on Home only. |
| Subjects | Done | Every new set or lesson gets a subject: yours if you pick one, otherwise the AI files it under one of your subjects. You can add your own subject, change a set's subject from the Library or the editor, and common misspellings are corrected ("pysch" becomes "Psychology"). |
| Grouping by subject | Done | Library, the Practice set menu and the Assess picker all list sets under their subject. |
| Existing sets | Done by hand, once | The owner's existing sets were read and filed under a subject on the live site after this shipped. Other students' older sets stay under "No subject" until they pick one. |
| Home | Done | Greeting, then Focus next (three things at most) and the new-set bar, then Recent sets last (the owner's choice after trying it the other way round). Mistakes to review appear once, in Focus next. "Study it three ways" goes once there are three sets. |
| Home calendar | Removed (Dec 2026, to declutter) | The month now lives only in the full calendar, opened from the menu. |
| Learn | Done | Your lessons first with a New lesson button. A new lesson asks for the topic only; notes, files, subject and style sit behind "Add notes or options". |
| Practice | Done | What to work on sits directly under the set menu. |
| Assess | Done | The scrolling box is gone: chosen sets as chips, a search box once there are six sets, and subjects that fold. |
| Progress | Done | Readable contrast, a smaller chart, "Add 2 marks to see your trend." until there are two, subjects with nothing recorded folded away, and "You marked this as hard" only shown while the marks agree. |
| Library filters | Done | Type (lesson or study set), source (AI, your own, class) and subject filter independently, with a count and a way to clear them. |
| Closing animation | Not built | Same reason as above. |
| Real devices | Not checked | Checked in a desktop browser at phone, tablet and desktop sizes only. |

## After the first classmates tried it

| Item | Status | Notes |
| --- | --- | --- |
| Practice order | Done | Games first, then question sessions, then what to work on. |
| A colour for each way to play | Done | Flashcards yellow, Quiz blue, Match green, Boss battle red, The Tower purple; the three question sessions teal, sky and coral. The colour is on the icon, the border and a tint of the row. |
| Large monitors | Done | From 1500px wide, text, spacing and the page width grow with the screen, so the page keeps about the same share of the screen (64%) as on a laptop. Laptops and smaller are unchanged. A few fixed-size controls (small buttons, the set menu) stay their laptop size. |
| Difficulty | Done | Easy, Medium, Hard, or "Adapts to you" (the default), chosen on Practice and used by Quiz, Boss battle and The Tower. Easy is multiple choice. Medium adds typed answers. Hard is mostly typed answers and reasoning questions, with shorter timers and tougher bosses. Harder levels pay more tickets. |
| Adapting | Done | Two right in a row moves up a level, a miss moves down one, inside the range chosen. "Adapts to you" starts from how the last games on that set went. |
| Typed answers | Done | One to three words, checked the same forgiving way as practice sessions (case, accents and a small typo don't count against you). Only made from cards and questions whose answer is short enough to type, and never from a "which of these" question. |
| Quiz | Changed | Ten questions a round, with the answers shuffled so the right one isn't always in the same place. |
| Match report | Done | After Quiz, Boss battle and The Tower: accuracy, average time per question (and how that compares with your own earlier games), fastest right answer, longest think, best streak, typed answers right, answers a minute, the game's own numbers, and a bar for every question. Kept on the device. |
| More bosses | Done | Twelve in all. New: the Pop Quiz Phantom (ambush questions), the Procrastinator (heals if you're slow), the Curve Dragon (fire questions cost two hearts or hit for 2.5x), the All-Nighter (drains health back, a streak wins a heart), the Spelling Bee (typed answers only), the Time Thief (a 60-second clock you win time back on), the Double-or-Nothing Bandit (bet on your answer), the Brain Freeze Yeti (no timer, hits that double). Each has its own drawing, arena, lines and way of standing. |
| Choosing a boss | Done | A roster of all twelve, showing which are beaten and the best rank. |
| Boss battle look and feel | Partly | Added: arenas in three depths that slide against each other, things that move in each arena, a fighter that breathes, blinks and winds up before a swing, a bigger move and a held frame for critical hits, bosses that look around and each idle differently, streak call-outs, and a lit-up arena on a boss's special turn. Not done from the brief: hand-drawn frame-by-frame animation, per-arena music, a redrawn fighter, new sound effects (the existing ones are reused). |
| Blitz | Removed (Dec 2026, to declutter) | Was: 60 seconds; a streak scores more; the clock waits while a wrong answer is shown. |
| The Tower | Done | No clock; a floor per right answer, harder as you climb, three slips, a slip back every fifth floor. |
| Daily quests | Done | Three a day, the same for everyone that day: one is always real study (a practice session, lesson or mock exam), two are game goals. Progress only moves with answers; tickets are claimed once. |
| Syncing the new records | Done | Tower floors (and old Blitz scores, kept), how you are doing on each set, bosses beaten, today's quests, the match-report history and the chosen difficulty are saved to the account. Two devices merge by keeping the better record; a quest claimed on either stays claimed. Signing out clears them from the device. |

## Tower world, boss levels, courses and a clearer tutor board

| Item | Status | Notes |
| --- | --- | --- |
| The Tower's world | Done | A pixel-art stone tower over a lava canyon, drawn on a canvas beside the question: a block drops onto the top for each right answer, you climb the ladder and the camera follows, the lava rises with each slip and reaches you on the third, windows light on floors you've cleared, landings carry banners, and your best floor is flagged. Rules, scoring and questions are unchanged. Reduced motion shows still frames. |
| Back to Bosses | Done | On every briefing and fight. Mid-fight it asks first and holds the timer; leaving ends only that fight. |
| Boss briefing and fight spacing | Done | Two columns with room around the rules, a larger Start button, and more room for the question and answers; one column on phones. |
| Boss levels | Done | The four original bosses are open at level 1. The rest open at levels 2 to 6 (Phantom and Procrastinator 2, Dragon and All-Nighter 3, Spelling Bee and Time Thief 4, Bandit 5, Yeti 6), using the level you already earn from tickets. A boss already beaten stays open. Locked bosses show as silhouettes with the level they need. |
| Learn by chapter | Done for MHF4U | Advanced Functions, 8 chapters and 42 sections, numbered to match the McGraw-Hill Ryerson book. The outline is in our own words (what to be able to do, and a common mistake); no textbook text is stored or shown. Picking a section hands the tutor that outline. Other courses: not added. |
| Quick help (chat in the corner) | Done | Dec 2026. A button in the bottom corner on every page except Learn and an open study set (so it can't answer a game's questions); a practice session or mock exam covers it. Short answers from Claude (`/api/practice`, action `ask`, the same model as study sets and marking), with the open set or course, the page and the grade as context. When the student needs teaching it offers a lesson; yes opens Learn with the request typed in and the question attached (`tutor.teach`), ready to start. Own daily allowance (40 signed in, 10 as a visitor, `AI_DAILY_ASK_*`), inside the same dollar budget. Chats are not stored. Tests: tests/helper.mjs. |
| Redesign: four experiences, equal weight | Built on branch `redesign`, waiting for approval | Dec 2026. **Navigation:** Games is its own place (Home, Learn, Practice, Games, Assess, then Progress and Library); on phones the bar holds six and Progress moves to the account menu. **Home:** "One study set, four ways to use it" (Learn, Practice, Play, Assess) with the journey line, shown to everyone. **Practice:** Quick practice leads, Review mistakes beside it, a five-game strip, Custom practice always open, quests and history below. **Games:** a page of five game cards with Boss battle featured, the set picker and the difficulty. **Assess:** "Mock exams" in three steps (material, options, summary with the Start button; the summary stays in view on wide screens), past exams as cards. One colour per experience: Learn blue, Practice green, Games orange, Assess pink. No game, practice, exam or account logic changed. |
| Boss battle lock | Built on branch `redesign` | Dec 2026. A set's bosses open after one finished practice session on that set (quick or custom, 5 questions or more). Per set. Locked buttons show a lock and say how to open it; the locked screen starts quick practice. Sessions finished before the rule count. Saved with the account (`study.practised`). A mock exam does not unlock it. |
| Light through slits (simulation engine) | Done | Dec 2026. One engine in sims.js for single-slit diffraction, Young's double slit and a grating. The tutor sends settings only (`show_demo` with demo `light_interference`: set-up, wavelength, slit width, slit spacing or lines per mm, slits lit, screen distance); the brightness at every point comes from the Fraunhofer equations with exact angles. Sliders, a pointer read-out (position, brightness, path difference) and the exact fringe spacing, dark bands and order angles returned to the tutor. Covers SPH4U chapters 9 and 10. Opened by the tutor only; there is no way to open it from a menu yet. |
| Biology 12 (SBI4U) | Outline, tutor context, drawings and progress done; textbook text not ingested | Dec 2026. 5 units, 12 chapters, 34 sections in the order of McGraw-Hill Ryerson Biology 12 (2011), with each section's starting page. Shown by unit. Five new checked drawings (population growth, action potential, feedback loops, membrane transport, nephron) and a Grade 12 version of respiration and photosynthesis. A section is Completed after two correct practice answers; saved with the account. **Not done, on purpose:** the book's text, figures and questions are not stored, searched or shown, because no copy of the book is in the project and no permission to use it in a shared product has been confirmed. See docs/chapter-matrix.md for what is not drawn yet. |
| Tutor graphs | Done | A function is plotted from its formula by the app (a small parser, no eval), so curves, asymptotes and intercepts are exact. |
| Tutor pictures | Done | 56 colour illustrations the tutor can place and label (cells, a neuron, an atom, lab kit, circuits parts and more), inked then coloured in. Anything outside that set is still drawn from boxes, arrows and labels. |


## Checked diagrams: accuracy before looks

The tutor no longer draws a maths or science diagram freehand when the app can draw it exactly. It sends a specification (`draw_diagram`), and `diagrams.js` takes it through five steps: read the specification, check it against the subject's rules, compute everything that can be computed, draw it from those numbers, then check the drawing itself. A diagram that fails any step is not shown; the tutor is told why and explains in words instead.

| Item | Status | Notes |
| --- | --- | --- |
| Mathematics | Done for 2 kinds | Triangle (solved from sides and angles, drawn to scale, side labels checked for proportion) and the unit circle (exact coordinates and radians). Graphs of functions were already plotted from the formula. |
| Physics | Done for 8 kinds | Vector addition, free-body diagrams (gravity is always straight down, the normal force always at right angles to the surface, balance checked), projectile motion, series and parallel circuits (solved, Kirchhoff's laws hold), field round a wire, force on a moving charge, reflection, refraction and total internal reflection, lenses and mirrors (rays meet at the computed image), transverse, longitudinal and standing waves. |
| Chemistry | Done for 5 kinds | Lewis structures (valence, octet and formal charge checked, lone pairs computed, shape named), reactions (atoms and charge must balance; an unbalanced one is refused with the balanced version), Bohr models for the first 20 elements, ionic bonding, energy profiles. |
| Biology | Done for 7 kinds | Animal, plant and bacterial cells (a part the cell doesn't have is refused), DNA structure, replication, transcription and translation worked out from the sequence, Punnett squares for one or two genes, mitosis in order, food webs (arrows from food to eater, loops refused), energy pyramids, the double circulation. |
| Checking the drawing | Done | Labels are moved off lines and off each other by the shortest distance, and never nearer to something else than to what they name. If a label can't be placed cleanly the diagram is refused as too crowded. Nothing is stretched: one scale both ways. Every diagram says whether it is to scale, has exact angles only, is schematic, or is a model. |
| Tests | Done | `tests/diagrams.mjs`: 38 checks that measure the drawings (directions, lengths, counts, positions) against the science, plus 163 specifications checked for labels on lines and labels that could be misread. The browser test draws on the tutor's board at desktop and phone width and confirms a wrong specification draws nothing. |
| Course level | Partly | The tutor is told to match the student's course and their notes' wording. The diagrams themselves don't yet change with grade. |
| Not covered yet | Open | Meiosis, sex-linked and codominant crosses, body systems other than circulation, cell respiration and photosynthesis pathways, fused-ring and skeletal organic structures, orbitals, the periodic table, titration curves, collisions, torque, electric field lines, interference patterns, circle geometry, 3D shapes, statistics charts. For these the tutor explains in words or uses its older drawing tools, which are not checked. |
| Seen on real devices | Open | Checked in a test browser at desktop and phone width only. Phone labels on the cell diagrams are small. |

## Vectors, more diagrams, cartoon scenes, and a quiet board

| Item | Status | Notes |
| --- | --- | --- |
| Vectors in component form | Done | Drawn by the app on graph paper: each vector starts exactly where the last ended, vectors are written in square brackets and points in round ones, every tip is marked with its coordinates, the resultant is computed. Adding (tip to tail or parallelogram), subtracting, a vector between two points, and three dimensions. A wrong resultant is refused. |
| Freehand sketches of exact things | Done | If the tutor tries to sketch vectors, a free-body diagram, a triangle, a ray diagram, a Punnett square and so on by hand, the app sends it back and names the checked diagram to use. |
| Nothing spoken on the board | Done | The caption strip is removed. What the tutor says is in the chat only. A note longer than a short line is sent back as "that is a spoken sentence". |
| Thirteen more checked diagrams | Done | Meiosis, sex-linked crosses, incomplete dominance and codominance, the digestive, respiratory and urinary systems, photosynthesis and cellular respiration, circle sectors, solids, box plots, collisions (momentum and energy checked), torque, electric field lines (traced from the field itself), double-slit fringes, orbital diagrams (first 36 elements, with the chromium and copper exceptions), the periodic table, titration curves (pH solved at every point). 35 kinds in all. |
| Course level | Partly | Cells have a basic level that names only the main parts. Other diagrams don't change with grade yet. |
| Cartoon scenes | First version | `draw_scene`: a night-sky card with a big title and characters with faces (happy, sleepy, cool in sunglasses, sad, surprised, angry) that pop in, move, bounce, shake, grow and fade to act out a story. Eight body shapes, ten colours, dashed "spots" to stand on. No narration is written on it. Not yet: a mascot, scene changes within one card, sound. |
| Still not covered | Open | Skeletal and fused-ring organic structures, the nervous and endocrine systems, circle theorems, histograms and scatter plots, interference from thin films or gratings, rotational dynamics beyond a balanced beam. |
| Checked with a live voice lesson | Open | The daily tutor limit was reached, so the tools were called directly on the live site instead of by the tutor in a spoken lesson. |

## The last gaps

| Item | Status | Notes |
| --- | --- | --- |
| Six more checked diagrams (41 kinds) | Done | Histograms, scatter plots with the least-squares line and r, five circle theorems (angles measured from the drawn points), diffraction gratings (beams at the exact angles), thin films (phase flips counted), skeletal formulas for chains, benzene, cyclohexane and naphthalene (carbon's four bonds checked, formula counted). The nervous system (a reflex arc) and the endocrine system (blood glucose control) join the body systems. |
| Course level | Done for 5 kinds | `level: "basic"` for Grade 9–10: cells, body systems, photosynthesis and respiration, the periodic table, free-body diagrams. The tutor is told to pass it for younger students. |
| Cartoon scenes | Done | Atlas the robot sits in the corner of every scene; characters can start hidden and appear later; the title can change mid-story for a second or third beat; spots are large enough that their label stays visible. |
| Still open | Open | Rotational dynamics beyond a balanced beam, skeletal formulas with branches longer than a methyl group or substituents on naphthalene, stereochemistry, mechanisms with curly arrows. |

## Atlas 2.0: a tutor that does what it says

What was wrong, what caused it, and what changed. Tested with `tests/atlas.mjs` (a stand-in plays the live voice model) and `tests/diagrams.mjs`.

| Problem | Cause found in the audit | What changed | Status |
| --- | --- | --- | --- |
| "I'm preparing a practice question" and nothing appears | The only practice tool wrote a whole set in the background through a second AI request, into the Practice tab, never onto the board | `pose_problem`: one call puts one question in the chat with an answer box and on the board, with its diagram. The old tool is kept for whole sets | Done |
| Chat says [2, 5] + [4, −1], board shows other vectors | The tutor spoke its numbers and separately typed numbers into the drawing tool; nothing compared them | One problem object holds the question, values, diagram, answer and working. A diagram whose values aren't in the question is refused before anything is shown. For vectors, circuits and collisions the app computes the answer and the working itself | Done |
| Promises without actions; apologies without fixes | Nothing checked whether a request or a promise led to a tool call | Each student request is classified (practice, diagram, fix, missing, working, simpler). At the end of the tutor's turn, an unmet request or an empty promise gets one firm instruction; if it is still unmet the student is told plainly | Done |
| Drawing instructions in the chat (x=5, shape="arrow") | The chat shows the transcript of the tutor's voice, and the model sometimes read a tool call aloud | The transcript is cleaned of tool calls, JSON, SVG and key="value" runs before it is shown, and the tutor is told to call the tool instead. Ordinary maths such as "x = 5" is left alone | Done |
| Diagram finished before the explanation | Drawings ran on their own timer | A checked diagram is built whole and hidden, checked in the page, then revealed in steps. Each step waits for the tutor's next sentence, delayed by the audio still queued, and everything finishes when the turn ends. Pause, finish-now and replay buttons; reduced motion draws at once; an interruption finishes the drawing immediately | Done; timing is per sentence, not per word (the voice service gives no word timestamps) |
| "Drew …" in chat for a drawing that failed | The chat line was added when the tool was called | Every figure has a state. The chat says "Drew …" only when it is published; a failure removes the partial drawing, tells the student, and tells the tutor nothing is on the board | Done |
| "That diagram is wrong" led to another guess | The tutor could not see what was on the board | `check_board` returns the current problem and each figure's values, computed results and state; `replace_diagram` swaps a figure in place and refuses a replacement that still mismatches the question | Done |
| Sine and cosine graph unreadable; no phase shift shown | Static sketch | `show_demo` phase_shift: blue sine, red cosine, a dashed cosine that slides right by t to π/2 and lands on sine, with play, pause, replay, reset and a slider. `function_graph` plots up to three functions from their formulas with labelled curves and exact intercepts | Done |
| Diffraction and interference drawn as loops and flat lines | Freehand sketches | `diffraction` (straight wavefronts in, semicircles centred on the slit out, same spacing both sides) and `superposition` (wave A, wave B and their point-by-point sum on one scale; unequal amplitudes leave a wave). A live superposition demo with phase and amplitude sliders | Done |
| Practice without working | Answers only | Working is always Given, Find, Rule, numbered steps, Final answer, Check; held back until the student answers or asks; shown in the chat and written on the board. A problem with fewer than two steps is refused | Done |
| Unexpected topics improvised badly | Only freehand sketch available | `concept_map`: sequence (with loops back), cycle, hierarchy or comparison. The app checks the structure (every link joins real boxes, cycles close, trees are trees) and labels the result as a model; it cannot check the facts, and says so on the diagram | Done; factual accuracy still rests on the tutor and the student's notes |
| "Couldn't reach the tutor" | A single failed request was final | Requests retry once after a dropped connection, a timeout or a 502–504. A voice failure leaves the lesson running in writing. A tool that throws no longer breaks the turn | Done |
| Not done | | Word-level voice timing; working computed by the app for more than vectors, circuits and collisions (others use the tutor's steps, structure-checked); a live voice lesson has not been run against these changes | Open |

## Three courses to learn by chapter

| Item | Status | Notes |
| --- | --- | --- |
| Calculus and Vectors (MCV4U) | Done | 8 chapters, 43 sections, numbered as in the McGraw-Hill Ryerson book. |
| Physics (SPH4U) | Done | 12 chapters, 72 sections in 5 units, numbered as in Nelson Physics 12, including the application, issue and journal sections so homework numbers line up. |
| One bar per course | Done | Each course has its own bar; opening one shows only that course, and each remembers its own open chapter. |
| What is stored | Done | Only chapter and section order from each book's table of contents. Every goal and common mistake is written in our own words; no textbook text, questions or figures are stored or shown. Where the app has a checked diagram for a section, the tutor is pointed to it. |
| Not done | Open | The outlines have not been checked against a teacher's course plan; schools sometimes skip or reorder sections. |

## Atlas across the three Grade 12 courses

| Item | Status | Notes |
| --- | --- | --- |
| Practice answers stay hidden | Done | A practice diagram is drawn with the unknown marked "?" and every label that equals the answer left off; the unknown ray or resultant is not drawn. The working and the solved diagram appear once the student answers or opens the solution. The tutor cannot write or draw the answer while the question is open. Tested with Snell's law (30°, air to water), vectors and a circuit. |
| Hints | Done | Up to three per problem (the rule, what to substitute, the next operation), checked so none contains the answer. |
| Promises are kept | Done | A promise to draw or to give a question is matched to the kind of tool that does it. One reminder; if the tutor still does nothing, the server writes the diagram or question in a fixed form and the app validates and shows it. A late tool call is not treated as a broken promise. |
| The exercise is kept | Done | A new question replaces an unanswered one only when the student asks for another. "I have a question" is no longer read as a request for a practice question. |
| Course context | Done | Choosing a section sets the course, chapter and section for the lesson, shown above the chat; the tutor is told the checked visuals for that chapter, and each problem records its course. |
| Seven new exact diagrams | Done | Sign chart, motion graphs, circular motion, energy bars, orbit, lines and planes in three-space, energy levels (52 kinds in all). Function graphs now do tangents, secants, derivative curves and curve analysis (turning points, inflection points, asymptotes, holes). |
| All 28 chapters tested | Done | See docs/chapter-matrix.md and tests/chapters.mjs. |
| Not verified | Open | None of this has been run against the real voice model: whether it now speaks the answer aloud, how often the rescue is needed, and whether the larger tool list is accepted, can only be seen in a live lesson. |
| Not built | Open | Listed per chapter in docs/chapter-matrix.md (for example mapping diagrams, spacetime diagrams, solenoids, three planes at once). Speech timing is still per sentence, not per word. |

## Accounts, classes and crews in Supabase

| Item | Status | Notes |
| --- | --- | --- |
| Tables | Done | `supabase/schema.sql`: accounts (profile, plan, streak), account_data, email_logins, email_index; group_meta, group_values, group_fields for classes and crews, with the views class_students and crew_members. Row level security on, no policies; only the server's service key can run the functions. |
| Adapter | Done | `api/_db.js` routes account, class and crew keys to Supabase once the switch is made; everything else stays in Redis. Without SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY the app behaves exactly as before. |
| Switch | Done | Developer page → Storage: copies everything, checks the counts, switches, then sweeps up anything other servers wrote to Redis in the following seconds. Refuses if Supabase can't be reached or the schema is an older copy. One way. |
| Daily ping | Done | Vercel cron calls `/api/ping` once a day, so a free project isn't paused for inactivity; it also clears classes and crews past their date. |
| Tests | Done | `tests/supabase.mjs` runs the move against a real local PostgreSQL; `CRAM_TEST_SUPABASE=on npm test` runs the whole suite with accounts, classes and crews in Postgres. |
| Not verified | Open | The real Supabase API has not been called yet: the stand-in runs the same SQL but not Supabase's own REST layer. The developer page's status line is the first real check. |
| Classes and crews are not fully relational | Open | Their records are stored as the app writes them (values and named fields) and exposed through views. Progress and history are JSON inside a field; a later pass could give them their own columns. |
| Still in Redis | Open | Usage counters, including each account's activity record (`an:p:*`), plus limits and ended sessions. |
| Old copies | Open | After the switch the Redis copies are kept as a backup and no longer updated; deleting an account, class or student removes both. They should be cleared once Supabase has run cleanly for a while. |
