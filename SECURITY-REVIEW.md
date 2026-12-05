# Cram Arcade security review

**Date:** November 29, 2026  
**Reviewed by:** Claude (Anthropic's AI model), working with the developer, Shashank J Reddy  
**Version reviewed:** the `main` branch on this date

## What this is, and what it isn't

This is an AI-assisted review of Cram Arcade's own code, followed by attack tests against a
private copy of the app. It is **not** a professional penetration test or a certified audit,
and it does not cover the companies the app relies on (Vercel, Upstash, Anthropic, Google).

## What was done

1. **Code review** of every server function (`api/`), the sign-in and session code, the
   AI spending limits, and every place the app puts text on the page.
2. **Attack tests**: 33 attacks run against a local copy of the app with fake AI and fake
   Google sign-in, so no real student data or real services were touched.
3. **Fixes** for everything found, and **automated tests** so the fixes stay in place
   (`npm test`, the "security" step).
4. A search of the full code history for passwords or keys committed by mistake (none found).

## What was found and fixed

| # | Weakness | Risk | Fix |
|---|---|---|---|
| 1 | After "Delete my account", the old sign-in kept working for up to 60 days and could save data again | Medium | Deleting an account now ends every sign-in for it, on every device |
| 2 | A student could send made-up "missed questions", filling the teacher's dashboard and the database with any text | Medium | Only questions that are really in the assigned set are counted |
| 3 | One computer could add about 200 fake students to a class, making it full | Medium | New joins per class from one network are limited (80 an hour) |
| 4 | One computer could create classes and crews without limit, filling the database | Medium | Limited per network (20 classes and 30 crews an hour) |
| 5 | One computer could fill a crew leaderboard with fake players | Low | New joins per crew from one network are limited (25 an hour) |
| 6 | No limit on sign-in attempts or on guessing class and crew codes | Low | Sign-ins limited to 60 per 10 minutes per network; 60 wrong codes per 10 minutes; wrong teacher keys are counted and locked out |
| 7 | Microsoft sign-in accepted a token made for any app, so another website a student signed in to could have signed in here as them. Microsoft sign-in is switched off on the live site, so nobody was exposed | High if it had been on | The token must now be one made for Cram Arcade |
| 8 | (Added December 5, 2026.) The AI study sets, practice and tutor still accepted a sign-in from a deleted account, so an old or stolen sign-in could keep using AI credit for up to 60 days (still inside the daily limits and dollar budget) | Low | The AI functions now refuse a sign-in made before the account was deleted, like the account page already did (`tests/ended-session.mjs`) |

## What was attacked and held up

- **Other people's accounts:** reading or changing an account without signing in, with a
  forged sign-in, with a changed user id, or with a cut-down signature. All refused.
- **Teacher dashboards:** opening, changing or deleting a class without the teacher key, or
  with a wrong one. All refused. Student ids are never sent to other students.
- **Script injection:** names, class names and set titles containing script code are stored
  and shown as plain text. The site's Content Security Policy also blocks inline scripts.
- **Fake scores:** huge, negative or over-100% scores are capped; scores from people who
  haven't joined are refused.
- **AI abuse:** requests from other websites are refused; switching fake device ids is
  stopped by per-network limits (12 a minute, 60 a day) and a daily dollar budget;
  oversized notes and unsupported file types are refused.
- **Page headers:** Content Security Policy, no framing by other sites, no inline scripts.

## Known limits, stated plainly

- **Scores are reported by the student's browser.** A determined student can fake their own
  crew score or class result. The server caps them, but can't prove a game was really played.
- **A student is identified by a random id kept in their browser**, not a password. Anyone
  with access to that browser profile is that student.
- **Limits are per network.** A whole school usually shares one address, so the limits are
  set high enough for a school; a very large school could hit them at busy times.
- **Sign-ins last 60 days** and are kept in the browser's storage. Signing out on one device
  doesn't end sign-ins on others (deleting the account does).
- **Not checked:** the open-source packages the build tools use (the package registry was
  unreachable during the review), the Android app's packaging, and the hosting providers.
- **AI answers:** the AI teacher is told to stay on school topics, but no test here tried to
  trick it into saying something inappropriate.
