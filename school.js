// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Accounts and school life: the sign-in popup visitors see, email and password accounts,
// setting up your grade and subjects, and the real results you type in after a test.
// Loads after app.js, practice.js and sets.js and uses their helpers ($, el, player, ...).

/* ---------- Visitors ----------
   A visitor can look around and play the built-in example set. Making or saving anything of
   their own, and everything that uses AI, needs an account. The server enforces the same
   rule, so this is here to explain it, not to guard it. */
const isSignedIn = () => Boolean(safeGet(SESSION_KEY) && account.profile);
// Until the site's settings have loaded nothing is blocked here (the server still refuses).
const gateOn = () => account.config?.signInRequired === true;
const isVisitor = () => gateOn() && !isSignedIn();
function paintVisitor() {
  document.documentElement.toggleAttribute("data-visitor", isVisitor());
  const hint = $("set-school-hint");
  if (hint) hint.textContent = schoolSummary();
  renderNudge();
}

let gateFor = ""; // what the visitor was trying to do, in words that finish "sign in to ..."
function openGate(what) {
  gateFor = what || "";
  if ($("account").open) renderAccount(); else openSheet("account");
}
// True when the person may carry on; otherwise it opens the sign-in popup.
function needAccount(what) {
  if (!isVisitor()) return true;
  openGate(what);
  return false;
}
$("account").addEventListener("close", () => { gateFor = ""; });

const GATES = [
  { sel: "#home-create-form, #home-upload, #home-voice, #own-form", what: "create study sets" },
  { sel: "#make-form", what: "create study sets" },
  { sel: "#tutor-composer, #tutor-start, .t-idea", what: "talk with the AI tutor" },
  { sel: "#tutor-vform", what: "find videos" },
  { sel: "#mode-custom, #custom-practice", what: "build your own practice" },
  { sel: "#eb-start", what: "sit a mock exam" },
  { sel: "#test-add-toggle, #cal-connect, #cal-outlook, #result-add-toggle", what: "track your tests and results" },
  { sel: "#open-crew", what: "join a crew" },
  { sel: "#open-class", what: "join or run a class" },
  { sel: "#set-school", what: "set up your subjects" },
];
function gateCheck(e) {
  if (!(e.target instanceof Element)) return;
  const asked = e.type === "click" && e.target.closest("[data-signin]");
  let what = asked ? asked.dataset.signin : "";
  if (!asked) {
    if (!isVisitor()) return;
    // A click on empty space inside a form isn't an attempt to use it.
    if (e.type === "click" && !e.target.closest("button, input, textarea, select, label, summary, a")) return;
    const hit = GATES.find((g) => e.target.closest(g.sel));
    if (!hit) return;
    what = typeof hit.what === "function" ? hit.what() : hit.what;
  }
  e.preventDefault();
  e.stopImmediatePropagation();
  openGate(what);
}
document.addEventListener("click", gateCheck, true);
document.addEventListener("submit", gateCheck, true);

// A sign-in that ran out part-way through: the server says so, and the popup explains.
const plainFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const res = await plainFetch(input, init);
  if (res.status === 401 && init?.method === "POST" && /\/api\/(generate|tutor|practice)$/.test(String(input))) {
    res.clone().json().then((d) => {
      if (!d.signIn) return;
      // Only a request that carried the sign-in can prove the sign-in has ended.
      if (init.headers?.authorization && safeGet(SESSION_KEY)) signOut(true);
      paintVisitor();
      openGate("keep going");
    }).catch(() => { /* not ours to explain */ });
  }
  return res;
};

/* ---------- Usage counts for the developers ----------
   One line to the server each time something is finished: which kind of thing, nothing
   else. No set titles, answers or marks are sent, and it only happens when signed in.
   If it fails, nothing is retried and nothing is shown: it's never worth interrupting study. */
// One "the app was opened" a visit, for "when do people use it" (sign-ins alone miss everyone who stays signed in).
let openCounted = false;
function countOpen() { if (!openCounted && safeGet(SESSION_KEY)) { openCounted = true; trackEvent("open"); } }
setTimeout(countOpen, 1500);
// The Android app is rarely reloaded: coming back after 30 minutes or more away counts as another open
// (and the streak on Home is refreshed, since the day may have changed).
let hiddenAt = 0;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (hiddenAt && Date.now() - hiddenAt >= 30 * 60 * 1000) {
    openCounted = false;
    countOpen();
    if (typeof loadStreak === "function") loadStreak();
  }
  hiddenAt = 0;
});
function trackEvent(name, extra = {}) {
  const session = safeGet(SESSION_KEY);
  if (!session) return;
  fetch(API + "/api/admin", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${session}` }, body: JSON.stringify({ action: "event", name, ...extra }), keepalive: true }).catch(() => {});
}

// For the developers' totals: how far this mark moved from the student's previous mark in the
// same subject. Only the number of points is sent, never the marks, the test or the subject.
function markChange(test) {
  if (!test?.result || !test.course) return {};
  const before = (player.tests || []).filter((t) => t !== test && t.result && t.course === test.course && t.date <= test.date)
    .sort((a, b) => b.date.localeCompare(a.date) || (b.result.at || 0) - (a.result.at || 0))[0];
  return before ? { change: Math.round((test.result.pct - before.result.pct) * 10) / 10 } : {};
}

/* ---------- Plans ----------
   The server decides the plan and its limits; this only shows them. Nothing is on sale. */
function noteAccount(reply) {
  if (!reply) return;
  if (reply.plan) account.plan = reply.plan;
  if (reply.plans) { account.plans = reply.plans; account.pricing = reply.pricing; }
  account.admin = reply.admin === true;
}
const planName = () => (account.plans?.[account.plan]?.name || "Free");
function planRow() {
  const wrap = el("div", "plan-rows");
  const row = el("button", "pref-row");
  row.type = "button";
  row.id = "open-plans";
  row.append(el("span", "", "Your plan"), el("span", "pref-state", planName()), el("span", "pref-go", "›"));
  row.lastChild.setAttribute("aria-hidden", "true");
  row.addEventListener("click", () => { $("account").close(); openSheet("plans"); });
  wrap.append(row);
  if (account.admin) {
    const dev = el("a", "pref-row", "");
    dev.href = "admin.html";
    dev.id = "open-admin";
    dev.append(el("span", "", "Developer dashboard"), el("span", "pref-go", "›"));
    wrap.append(dev);
  }
  return wrap;
}
async function renderPlans() {
  const body = $("plans-body");
  const config = await getConfig();
  const plans = account.plans || config.plans, pricing = account.pricing || config.pricing;
  body.replaceChildren();
  if (!plans) { body.append(el("p", "", "Couldn't load the plans. Check your connection and open this again.")); return; }
  const mine = isSignedIn() ? (account.plan || "free") : "";
  body.append(el("p", "plans-lead", pricing?.onSale ? "" : "Everything in Cram Arcade is free right now. Premium isn't on sale yet, so there's nothing to buy and no card to enter."));
  const table = el("table", "plans-table");
  const head = el("tr", "");
  head.append(el("th", "", ""));
  for (const id of ["free", "premium"]) {
    const th = el("th", mine === id ? "is-mine" : "", plans[id].name);
    th.scope = "col";
    if (mine === id) th.append(el("span", "plans-mine", "Your plan"));
    head.append(th);
  }
  const thead = el("thead", "");
  thead.append(head);
  const tbody = el("tbody", "");
  const line = (label, a, b) => {
    const tr = el("tr", "");
    const th = el("th", "", label);
    th.scope = "row";
    tr.append(th, el("td", mine === "free" ? "is-mine" : "", a), el("td", mine === "premium" ? "is-mine" : "", b));
    tbody.append(tr);
  };
  line("AI study sets", `${plans.free.sets} a day`, `${plans.premium.sets} a day`);
  line("AI practice builds and marking", `${plans.free.practice} a day`, `${plans.premium.practice} a day`);
  line("Live time with the AI tutor", `${plans.free.tutor * 10} min a day`, `${plans.premium.tutor * 10} min a day`);
  line("Games, flashcards, quick practice, mock exams, Progress, classes", "Included", "Included");
  line("Price", "Free", pricing?.onSale ? `$${pricing.monthlyUsd} a month` : `$${pricing.monthlyUsd} a month is being considered`);
  table.append(thead, tbody);
  body.append(table);
  body.append(el("p", "muted small", mine === "premium" ? "A developer gave this account Premium to test it. Nothing was charged."
    : "The limits above are the only difference today, and they're enforced on the server. Other Premium ideas aren't built, so they aren't listed."));
}

/* ---------- The sign-in popup ---------- */
let emailMode = "login"; // login | signup | reset
function field(labelText, input, hint) {
  const wrap = el("div", "auth-field");
  const label = el("label", "label", labelText);
  label.htmlFor = input.id;
  wrap.append(label, input);
  if (hint) wrap.append(el("p", "muted small auth-hint", hint));
  return wrap;
}
function textField(id, type, extra = {}) {
  const input = document.createElement("input");
  input.id = id;
  input.type = type;
  input.className = "text-input";
  Object.assign(input, extra);
  return input;
}
// A password box with a Show button, so a typo is easy to spot on a phone.
function passwordField(id, autocomplete) {
  const box = el("div", "pw-box");
  const input = textField(id, "password", { autocomplete, maxLength: 200 });
  const show = el("button", "pw-show", "Show");
  show.type = "button";
  show.setAttribute("aria-pressed", "false");
  show.setAttribute("aria-label", "Show password");
  show.addEventListener("click", () => {
    const on = input.type === "password";
    input.type = on ? "text" : "password";
    show.textContent = on ? "Hide" : "Show";
    show.setAttribute("aria-pressed", String(on));
  });
  box.append(input, show);
  return { box, input };
}

function emailBox() {
  const box = el("div", "email-auth");
  if (emailMode !== "reset") {
    const seg = el("div", "seg auth-seg");
    seg.setAttribute("role", "radiogroup");
    seg.setAttribute("aria-label", "Sign in or create an account");
    for (const [mode, text] of [["login", "Sign in"], ["signup", "Create account"]]) {
      const b = el("button", "seg-btn", text);
      b.type = "button";
      b.setAttribute("role", "radio");
      b.setAttribute("aria-checked", String(emailMode === mode));
      b.dataset.authMode = mode;
      b.addEventListener("click", () => { emailMode = mode; renderAccount(); });
      seg.append(b);
    }
    box.append(seg);
  } else {
    box.append(el("h3", "auth-title", "Reset your password"));
    box.append(el("p", "muted small", "Use the recovery code you were given when you created your account. Cram Arcade doesn't send emails, so there is no reset link."));
  }
  const form = el("form", "auth-form");
  form.id = "email-form";
  form.noValidate = true;
  const email = textField("auth-email", "email", { autocomplete: "email", maxLength: 120, inputMode: "email" });
  email.setAttribute("autocapitalize", "none");
  email.spellcheck = false;
  const status = el("p", "status");
  status.id = "account-status";
  status.setAttribute("role", "status");
  const submit = el("button", "btn btn-primary auth-go", emailMode === "signup" ? "Create my account" : emailMode === "reset" ? "Set new password" : "Sign in");
  submit.type = "submit";
  let name = null, code = null;
  if (emailMode === "signup") {
    name = textField("auth-name", "text", { autocomplete: "given-name", maxLength: 60 });
    form.append(field("First name", name));
  }
  form.append(field("Email", email));
  if (emailMode === "reset") {
    code = textField("auth-code", "text", { autocomplete: "off", maxLength: 24, placeholder: "ABCD-EFGH-JKLM-NPQR" });
    code.setAttribute("autocapitalize", "characters");
    code.spellcheck = false;
    form.append(field("Recovery code", code));
  }
  const pw = passwordField("auth-password", emailMode === "login" ? "current-password" : "new-password");
  form.append(field(emailMode === "login" ? "Password" : emailMode === "reset" ? "New password" : "Password", pw.box, emailMode === "login" ? "" : "At least 8 characters."));
  const row = el("div", "auth-row");
  row.append(submit);
  if (emailMode === "login") {
    const forgot = el("button", "link-btn", "Forgot your password?");
    forgot.type = "button";
    forgot.id = "auth-forgot";
    forgot.addEventListener("click", () => { emailMode = "reset"; renderAccount(); });
    row.append(forgot);
  } else if (emailMode === "reset") {
    const back = el("button", "link-btn", "Back to sign in");
    back.type = "button";
    back.addEventListener("click", () => { emailMode = "login"; renderAccount(); });
    row.append(back);
  }
  form.append(row, status);
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fail = (text, input) => { status.className = "status error"; status.textContent = text; input?.focus(); };
    const address = email.value.trim();
    if (name && !name.value.trim()) return fail("Add your first name.", name);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(address)) return fail("Type your email address, like name@school.org.", email);
    if (code && code.value.replace(/[^a-z0-9]/gi, "").length < 16) return fail("The recovery code has 16 letters and numbers.", code);
    if (!pw.input.value) return fail("Type your password.", pw.input);
    if (emailMode !== "login" && pw.input.value.length < 8) return fail("Use a password of at least 8 characters.", pw.input);
    submit.disabled = true;
    const payload = emailMode === "signup" ? { action: "signup", email: address, password: pw.input.value, name: name.value.trim() }
      : emailMode === "reset" ? { action: "reset", email: address, recoveryCode: code.value, password: pw.input.value }
        : { action: "login", email: address, password: pw.input.value };
    const ok = await signIn(payload, status);
    if (ok) emailMode = "login";
    else submit.disabled = false;
  });
  box.append(form);
  return box;
}

// Everything the account sheet shows to someone who isn't signed in.
function renderSignedOut(body, config) {
  const head = el("div", "signin-head");
  if (gateFor) {
    const why = el("h3", "signin-why", `You need to sign in to ${gateFor}.`);
    why.id = "gate-why";
    head.append(why);
    head.append(el("p", "signin-sub", "It's free. Your study sets, results and progress are saved to your account, so they're on every device you use."));
  } else {
    head.append(el("p", "signin-sub", "Sign in to keep your study sets, results and progress on every device. Anything already on this device comes with you."));
  }
  if (account.error) head.append(el("p", "status error", account.error));
  body.append(head);

  const providers = el("div", "signin-buttons");
  if (config.microsoftClientId && !NATIVE && emailMode !== "reset") {
    const ms = brandButton("microsoft", true);
    ms.addEventListener("click", () => microsoftLogin("signin"));
    providers.append(ms);
  }
  const holder = el("div", "gsi-holder");
  holder.id = "gsi-button";
  // Google doesn't allow its web sign-in inside the Android app, so the app uses email.
  const google = Boolean(config.googleClientId) && !NATIVE && emailMode !== "reset";
  if (google) providers.append(holder);
  if (providers.children.length) body.append(providers);

  if (config.emailSignIn) {
    if (providers.children.length) body.append(el("p", "auth-or", "or use your email"));
    body.append(emailBox());
  } else {
    const status = el("p", "status");
    status.id = "account-status";
    status.setAttribute("role", "status");
    body.append(status);
  }
  const consent = el("p", "muted small form-note");
  consent.innerHTML = 'By signing in you agree to the <a href="terms.html">Terms of Use</a>. We save your name, email and progress so they sync between devices. <a href="privacy.html">Privacy Policy</a>';
  body.append(consent);
  if (gateFor && isVisitor()) {
    const look = el("p", "small signin-look");
    const tryIt = el("button", "link-btn", "Play the example set instead");
    tryIt.type = "button";
    tryIt.addEventListener("click", () => { $("account").close(); $("try-example").click(); });
    look.append("Just looking? ", tryIt, ".");
    body.append(look);
  }
  if (!google) return;
  loadGoogle().then((g) => {
    if (!holder.isConnected) return;
    g.accounts.id.initialize({ client_id: config.googleClientId, callback: (r) => signIn({ action: "signin", credential: r.credential }) });
    g.accounts.id.renderButton(holder, { theme: "filled_black", size: "large", shape: "pill", text: "signin_with" });
  }).catch((err) => {
    // Google's button couldn't load (offline, or blocked on a school network). With email
    // sign-in right there, just take the empty space away; without it, say what happened.
    if (!holder.isConnected) return;
    holder.remove();
    if (config.emailSignIn) {
      if (!providers.children.length) { providers.remove(); body.querySelector(".auth-or")?.remove(); }
      return;
    }
    const status = $("account-status");
    if (status) { status.classList.add("error"); status.textContent = err.message; }
  });
}

// Shown once, straight after creating an account or resetting a password.
function recoveryPanel() {
  const box = el("div", "recovery");
  box.id = "recovery";
  box.append(el("h3", "auth-title", "Save your recovery code"));
  box.append(el("p", "", "If you forget your password, this code is the only way back into your account. Cram Arcade doesn't send emails, so there is no reset link."));
  const code = el("p", "recovery-code", account.recoveryCode);
  code.id = "recovery-code";
  box.append(code);
  box.append(el("p", "muted small", "Write it down or save it in your notes app. It's shown this once."));
  const row = el("div", "auth-row");
  const copy = el("button", "btn", "Copy the code");
  copy.type = "button";
  copy.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(account.recoveryCode); copy.textContent = "Copied"; } catch { copy.textContent = "Select it and copy"; }
  });
  const done = el("button", "btn btn-primary", "I've saved it");
  done.type = "button";
  done.id = "recovery-done";
  done.addEventListener("click", () => { account.recoveryCode = ""; enterApp(true); });
  row.append(done, copy);
  box.append(row);
  return box;
}

// For accounts that sign in with email: change the password, or get a fresh recovery code.
function passwordBox() {
  const box = document.createElement("details");
  box.className = "pw-change";
  box.append(el("summary", "", "Password and recovery code"));
  const form = el("form", "auth-form");
  form.noValidate = true;
  const current = passwordField("pw-current", "current-password");
  const next = passwordField("pw-new", "new-password");
  const status = el("p", "status");
  status.setAttribute("role", "status");
  const save = el("button", "btn", "Change password");
  save.type = "submit";
  const fresh = el("button", "link-btn", "Get a new recovery code");
  fresh.type = "button";
  const row = el("div", "auth-row");
  row.append(save, fresh);
  form.append(field("Current password", current.box), field("New password", next.box, "At least 8 characters. Leave empty if you only want a new recovery code."), row, status);
  const run = async (body, done) => {
    status.className = "status";
    if (!current.input.value) { status.classList.add("error"); status.textContent = "Type your current password first."; current.input.focus(); return; }
    save.disabled = fresh.disabled = true;
    try {
      const data = await accountApi({ ...body, current: current.input.value });
      done(data);
    } catch (err) {
      status.classList.add("error");
      status.textContent = err.message;
    }
    save.disabled = fresh.disabled = false;
  };
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (next.input.value.length < 8) { status.className = "status error"; status.textContent = "Use a new password of at least 8 characters."; next.input.focus(); return; }
    run({ action: "password", password: next.input.value }, () => { current.input.value = next.input.value = ""; status.textContent = "Password changed."; });
  });
  fresh.addEventListener("click", () => run({ action: "recovery" }, (data) => { account.recoveryCode = data.recoveryCode; renderAccount(); }));
  box.append(form);
  return box;
}

// Called by signIn() once someone is in.
function afterSignIn() {
  paintVisitor();
  if (typeof loadStreak === "function") loadStreak();
  renderTests();
  if (account.recoveryCode) return; // the sheet is showing the code; its button carries on from here
  enterApp(false);
}
// After signing in from the popup: close it and carry on. New accounts set up their subjects first.
function enterApp(fromCode) {
  const sheet = $("account");
  if (!sheet.open) return; // signed in some other way (a redirect, another tab): the nudge on Home covers it
  if (needsSetup()) { sheet.close(); openOnboarding(); }
  else if (gateFor) sheet.close();
  else if (fromCode) renderAccount();
}

/* ---------- Grade, subjects and goals ---------- */
const GRADES = [["6", "6"], ["7", "7"], ["8", "8"], ["9", "9"], ["10", "10"], ["11", "11"], ["12", "12"], ["college", "College"], ["other", "Other"]];
// `subject` matches the subject a study set can have, so sets and results line up later.
const COURSE_IDEAS = [
  ["Math", "Math"], ["English", "English"], ["Biology", "Science"], ["Chemistry", "Science"], ["Physics", "Science"],
  ["History", "History"], ["Geography", "Geography"], ["Computer science", "Computer science"], ["Economics", "Business"],
  ["Spanish", "Languages"], ["French", "Languages"], ["Art", "Arts"], ["Music", "Arts"], ["Health", "Health"],
];
const GOALS = [["grades", "Raise my grades"], ["exam", "Get ready for a big exam"], ["keepup", "Keep up week to week"], ["cram", "Stop last-minute cramming"], ["understand", "Understand it, not just memorise it"]];
const TYPES = { test: "Test", quiz: "Quiz", exam: "Exam", assignment: "Assignment", project: "Project", presentation: "Presentation" };
const MAX_COURSES = 12;

const myCourses = () => player.profile?.courses || [];
const courseName = (id) => myCourses().find((c) => c.id === id)?.name || "";
const gradeLabel = (g) => (!g ? "" : g === "college" ? "College" : g === "other" ? "" : `Grade ${g}`);
const needsSetup = () => isSignedIn() && !player.profile?.onboarded;
// Ontario secondary school (OSSD): tests are written and marked by the four achievement-chart
// categories (Knowledge/Understanding, Thinking, Communication, Application), so mock exams can focus on one.
const isOSSD = () => player.profile?.ossd === true;
function schoolSummary() {
  if (!isSignedIn() && gateOn()) return "Sign in to set these up.";
  const p = player.profile;
  if (!p?.grade && !myCourses().length) return "Not set up yet.";
  const n = myCourses().length;
  return [gradeLabel(p.grade), `${n} ${n === 1 ? "subject" : "subjects"}`].filter(Boolean).join(", ");
}
function fillCourseSelect(select, value = select.value) {
  select.replaceChildren(new Option("No subject", ""), ...myCourses().map((c) => new Option(c.name, c.id)));
  select.value = myCourses().some((c) => c.id === value) ? value : "";
}
function typeSelect(id, value = "test") {
  const select = document.createElement("select");
  select.id = id;
  select.className = "text-input";
  select.append(...Object.entries(TYPES).map(([k, v]) => new Option(v, k)));
  select.value = value;
  return select;
}
// "Quiz in Biology". Nothing for a plain test with no subject, which needs no label.
function assessmentTag(test) {
  const course = courseName(test.course);
  const type = TYPES[test.type] || "";
  if (!course) return type && test.type !== "test" ? type : "";
  return `${type || "Test"} in ${course}`;
}
function saveProfile(changes) {
  player.profile = { courses: [], hard: [], goals: [], ...(player.profile || {}), ...changes, updatedAt: Date.now() };
  savePlayer();
  paintVisitor();
}

// A reminder on Home for someone signed in who hasn't set up yet (or chose "Finish later").
function renderNudge() {
  let nudge = $("setup-nudge");
  if (!needsSetup()) { nudge?.remove(); return; }
  if (nudge) return;
  nudge = el("div", "setup-nudge");
  nudge.id = "setup-nudge";
  const text = el("p", "");
  text.append(el("strong", "", "Set up your subjects. "), "Two minutes, and your tests and results are organised by class.");
  const go = el("button", "btn btn-small btn-primary", "Set up");
  go.type = "button";
  go.addEventListener("click", () => openOnboarding());
  nudge.append(text, go);
  $("create-hero").before(nudge);
}

const ob = { step: 0, draft: null, edit: false };
const OB_STEPS = [
  { id: "grade", short: "Grade", title: "Which grade are you in?", sub: "Study sets and lessons are written for this level." },
  { id: "courses", short: "Subjects", title: "Which subjects are you taking?", sub: "Pick the ones you want to track. You can change them any time." },
  { id: "focus", short: "Focus", title: "What do you want to work on?", sub: "Both are optional." },
  { id: "coming", short: "Coming up", title: "Anything coming up?", sub: "Add tests, quizzes or assignments you already know about. Skip this if there's nothing yet." },
  { id: "results", short: "Results", title: "How did your last few go?", sub: "Optional. A couple of recent marks give you a starting point to compare against." },
];
function openOnboarding(edit = false) {
  if (!needAccount("set up your subjects")) return;
  const p = player.profile || {};
  ob.draft = { ossd: p.ossd === true, grade: p.grade || "", courses: (p.courses || []).map((c) => ({ ...c })), hard: [...(p.hard || [])], goals: [...(p.goals || [])], target: p.target || "" };
  ob.edit = edit || Boolean(p.onboarded);
  ob.step = 0;
  $("ob-later").textContent = ob.edit ? "Close" : "Finish later";
  renderOb();
  const dialog = $("onboard");
  if (!dialog.open) dialog.showModal();
}
function chipButton(text, on, role = "checkbox") {
  const b = el("button", "chip ob-chip", text);
  b.type = "button";
  if (role === "radio") { b.setAttribute("role", "radio"); b.setAttribute("aria-checked", String(on)); } else b.setAttribute("aria-pressed", String(on));
  return b;
}
function renderOb() {
  const step = OB_STEPS[ob.step];
  const steps = $("ob-steps");
  steps.replaceChildren(...OB_STEPS.map((s, i) => {
    const li = el("li", i < ob.step ? "done" : i === ob.step ? "now" : "");
    if (i === ob.step) li.setAttribute("aria-current", "step");
    li.append(el("span", "visually-hidden", `Step ${i + 1}: ${s.short}${i < ob.step ? " (done)" : ""}`));
    return li;
  }));
  const body = $("ob-body");
  body.replaceChildren();
  body.append(el("p", "ob-count", `Step ${ob.step + 1} of ${OB_STEPS.length}`));
  const title = el("h2", "ob-title", step.title);
  title.id = "ob-title";
  title.tabIndex = -1;
  body.append(title, el("p", "ob-sub", step.sub));
  OB_RENDER[step.id](body);
  $("ob-back").hidden = ob.step === 0;
  $("ob-next").textContent = ob.step === OB_STEPS.length - 1 ? (ob.edit ? "Done" : "Finish") : "Next";
  $("ob-status").textContent = "";
  $("ob-status").className = "status ob-status";
  body.scrollTop = 0;
}
const OB_RENDER = {
  grade(body) {
    const group = el("div", "ob-grades");
    group.setAttribute("role", "radiogroup");
    group.setAttribute("aria-labelledby", "ob-title");
    for (const [value, text] of GRADES) {
      const b = chipButton(text, ob.draft.grade === value, "radio");
      b.dataset.grade = value;
      b.addEventListener("click", () => {
        ob.draft.grade = value;
        group.querySelectorAll("[role=radio]").forEach((x) => x.setAttribute("aria-checked", String(x === b)));
      });
      group.append(b);
    }
    body.append(group);
    // Ontario high-school students get mock exams by achievement-chart category (K/U, T/I, C, A).
    const ossd = el("div", "ob-ossd");
    const chip = chipButton("Ontario high school (OSSD)", ob.draft.ossd);
    chip.addEventListener("click", () => { ob.draft.ossd = !ob.draft.ossd; chip.setAttribute("aria-pressed", String(ob.draft.ossd)); });
    const hint = el("small", "", "Mock exams can then focus on one part of KTAC: Knowledge, Thinking, Communication or Application.");
    hint.id = "ob-ossd-hint";
    chip.setAttribute("aria-describedby", hint.id);
    ossd.append(chip, hint);
    body.append(ossd);
  },
  courses(body) {
    const picked = el("div", "ob-chips");
    picked.setAttribute("role", "group");
    picked.setAttribute("aria-labelledby", "ob-title");
    const paint = () => {
      picked.replaceChildren();
      const names = new Set(ob.draft.courses.map((c) => c.name.toLowerCase()));
      const all = [...COURSE_IDEAS.map(([name, subject]) => ({ name, subject })), ...ob.draft.courses.filter((c) => !COURSE_IDEAS.some(([n]) => n.toLowerCase() === c.name.toLowerCase()))];
      for (const idea of all) {
        const on = names.has(idea.name.toLowerCase());
        const b = chipButton(idea.name, on);
        b.dataset.course = idea.name;
        b.addEventListener("click", () => {
          if (on) {
            const gone = ob.draft.courses.find((c) => c.name.toLowerCase() === idea.name.toLowerCase());
            ob.draft.courses = ob.draft.courses.filter((c) => c !== gone);
            ob.draft.hard = ob.draft.hard.filter((id) => id !== gone.id);
          } else if (ob.draft.courses.length >= MAX_COURSES) {
            return obError(`That's the most subjects you can track (${MAX_COURSES}).`);
          } else ob.draft.courses.push({ id: newPlayerId().slice(0, 8), name: idea.name, subject: idea.subject || "Other" });
          paint();
          picked.querySelector(`[data-course="${CSS.escape(idea.name)}"]`)?.focus();
        });
        picked.append(b);
      }
    };
    paint();
    const add = el("div", "ob-add");
    const input = textField("ob-course-name", "text", { maxLength: 40, placeholder: "AP World History", autocomplete: "off" });
    const label = el("label", "label", "Something else");
    label.htmlFor = input.id;
    const btn = el("button", "btn", "Add");
    btn.type = "button";
    btn.id = "ob-course-add";
    const addIt = () => {
      const name = input.value.replace(/\s+/g, " ").trim();
      if (!name) return input.focus();
      if (ob.draft.courses.some((c) => c.name.toLowerCase() === name.toLowerCase())) { input.value = ""; return obError(`${name} is already on your list.`); }
      if (ob.draft.courses.length >= MAX_COURSES) return obError(`That's the most subjects you can track (${MAX_COURSES}).`);
      const idea = COURSE_IDEAS.find(([n]) => n.toLowerCase() === name.toLowerCase());
      ob.draft.courses.push({ id: newPlayerId().slice(0, 8), name: idea ? idea[0] : name, subject: idea ? idea[1] : "Other" });
      input.value = "";
      obError("");
      paint();
      input.focus();
    };
    btn.addEventListener("click", addIt);
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); addIt(); } });
    const row = el("div", "ob-add-row");
    row.append(input, btn);
    add.append(label, row);
    body.append(picked, add);
  },
  focus(body) {
    const hard = el("fieldset", "ob-set");
    hard.append(el("legend", "", "Which feel hardest right now?"));
    const chips = el("div", "ob-chips");
    for (const c of ob.draft.courses) {
      const b = chipButton(c.name, ob.draft.hard.includes(c.id));
      b.dataset.hard = c.id;
      b.addEventListener("click", () => {
        const on = !ob.draft.hard.includes(c.id);
        ob.draft.hard = on ? [...ob.draft.hard, c.id] : ob.draft.hard.filter((x) => x !== c.id);
        b.setAttribute("aria-pressed", String(on));
      });
      chips.append(b);
    }
    hard.append(chips);
    const goals = el("fieldset", "ob-set");
    goals.append(el("legend", "", "What are you aiming for?"));
    const gchips = el("div", "ob-chips");
    for (const [id, text] of GOALS) {
      const b = chipButton(text, ob.draft.goals.includes(id));
      b.dataset.goal = id;
      b.addEventListener("click", () => {
        const on = !ob.draft.goals.includes(id);
        ob.draft.goals = on ? [...ob.draft.goals, id] : ob.draft.goals.filter((x) => x !== id);
        b.setAttribute("aria-pressed", String(on));
      });
      gchips.append(b);
    }
    goals.append(gchips);
    const target = textField("ob-target", "number", { min: 1, max: 100, step: 1, inputMode: "numeric", placeholder: "85", value: ob.draft.target || "" });
    target.addEventListener("input", () => { ob.draft.target = target.value; });
    const tbox = el("div", "ob-target");
    const tlabel = el("label", "label", "An average you'd like to reach");
    tlabel.htmlFor = target.id;
    const unit = el("div", "ob-unit");
    unit.append(target, el("span", "", "%"));
    tbox.append(tlabel, unit);
    body.append(hard, goals, tbox);
  },
  coming(body) {
    const list = el("ul", "ob-list");
    const paint = () => {
      list.replaceChildren();
      for (const t of upcomingTests()) {
        const li = el("li", "ob-item");
        const text = el("div", "");
        text.append(el("strong", "", t.name), el("span", "muted small", `${assessmentTag(t) ? `${assessmentTag(t)}, ` : ""}${prettyDate(t.date)}`));
        const x = el("button", "test-remove", "×");
        x.type = "button";
        x.setAttribute("aria-label", `Remove ${t.name}`);
        x.addEventListener("click", () => { removeTest(t.id); savePlayer(); renderTests(); renderReminders(); paint(); });
        li.append(text, x);
        list.append(li);
      }
      list.hidden = !list.children.length;
    };
    paint();
    const name = textField("ob-test-name", "text", { maxLength: 80, placeholder: "Unit 4 test", autocomplete: "off" });
    const type = typeSelect("ob-test-type");
    const course = document.createElement("select");
    course.id = "ob-test-course";
    course.className = "text-input";
    fillCourseSelect(course, "");
    const date = textField("ob-test-date", "date", { min: todayISO() });
    const add = el("button", "btn", "Add it");
    add.type = "button";
    add.id = "ob-test-add";
    add.addEventListener("click", () => {
      if (!name.value.trim()) { obError("Give it a name."); return name.focus(); }
      if (!date.value || daysUntil(date.value) < 0) { obError("Pick a date from today on."); return date.focus(); }
      addTest({ name: name.value.trim().slice(0, 80), date: date.value, source: "manual", type: type.value, course: course.value });
      savePlayer(); renderTests(); renderReminders();
      name.value = ""; date.value = "";
      obError("");
      paint();
      name.focus();
    });
    const grid = el("div", "ob-form-grid");
    grid.append(field("Name", name), field("What is it?", type), field("Subject", course), field("Date", date));
    body.append(list, grid, add);
  },
  results(body) {
    const list = el("ul", "ob-list");
    const paint = () => {
      list.replaceChildren(...allResults().slice(0, 8).map((t) => resultRow(t, paint)));
      list.hidden = !list.children.length;
    };
    paint();
    body.append(list, resultFields("ob", () => { obError(""); paint(); }, obError));
    body.append(el("p", "muted small", "You type these in yourself, so they're your own record, not official grades. Only you can see them."));
  },
};
function obError(text) {
  const status = $("ob-status");
  status.className = `status ob-status${text ? " error" : ""}`;
  status.textContent = text;
}
// The courses step changes ids, so save through the draft each time a step is left.
function commitOb(extra = {}) {
  const target = Math.round(Number(ob.draft.target));
  saveProfile({
    grade: ob.draft.grade, ossd: ob.draft.ossd === true, courses: ob.draft.courses, hard: ob.draft.hard.filter((id) => ob.draft.courses.some((c) => c.id === id)),
    goals: ob.draft.goals, target: target >= 1 && target <= 100 ? target : "", ...extra,
  });
}
$("ob-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const id = OB_STEPS[ob.step].id;
  if (id === "grade" && !ob.draft.grade) return obError("Pick your grade to carry on.");
  if (id === "courses" && !ob.draft.courses.length) return obError("Pick at least one subject.");
  if (id === "focus" && ob.draft.target !== "" && !(Number(ob.draft.target) >= 1 && Number(ob.draft.target) <= 100)) return obError("The average should be between 1 and 100.");
  if (ob.step < OB_STEPS.length - 1) {
    commitOb();
    ob.step++;
    renderOb();
    $("ob-title").focus();
    return;
  }
  const first = !player.profile?.onboarded;
  commitOb({ onboarded: player.profile?.onboarded || Date.now() });
  if (first) trackEvent("setup_done", { grade: player.profile.grade, ossd: player.profile.ossd === true, subjects: myCourses().map((c) => c.name) });
  $("onboard").close();
  renderTests();
  if (first) { fx.play("win"); goPage("home"); }
});
$("ob-back").addEventListener("click", () => { if (ob.step > 0) { commitOb(); ob.step--; renderOb(); $("ob-title").focus(); } });
$("ob-later").addEventListener("click", () => {
  // Keep whatever was filled in so far.
  if (ob.draft.grade || ob.draft.courses.length) commitOb();
  $("onboard").close();
});
$("onboard").addEventListener("close", () => { paintVisitor(); renderTests(); });
$("set-school").addEventListener("click", () => { $("settings").close(); openOnboarding(true); });

/* ---------- Real results ----------
   A result is a test that has a `result`. Tests whose date has passed ask how it went;
   results can also be added directly. They're the student's own record: nothing checks them. */
const allResults = () => (player.tests || []).filter((t) => t.result).sort((a, b) => b.date.localeCompare(a.date) || (b.result.at || 0) - (a.result.at || 0));
const dueResults = () => (player.tests || []).filter((t) => !t.result && !t.noResult && daysUntil(t.date) < 0 && daysUntil(t.date) >= -45).sort((a, b) => b.date.localeCompare(a.date));
// Returns { score, total, pct } or a sentence saying what's wrong.
function readScore(scoreText, totalText) {
  const score = Number(String(scoreText).replace(",", ".")), total = Number(String(totalText).replace(",", ".") || 100);
  if (String(scoreText).trim() === "" || !Number.isFinite(score) || score < 0) return "Type the mark you got.";
  if (!Number.isFinite(total) || total <= 0) return "The total should be more than 0.";
  if (score > total) return "The mark can't be more than the total. If there was extra credit, raise the total.";
  return { score, total, pct: Math.round((score / total) * 1000) / 10 };
}
const showPct = (pct) => `${Number.isInteger(pct) ? pct : pct.toFixed(1)}%`;
function scoreInputs(prefix) {
  const score = textField(`${prefix}-score`, "text", { inputMode: "decimal", maxLength: 7, autocomplete: "off" });
  const total = textField(`${prefix}-total`, "text", { inputMode: "decimal", maxLength: 7, autocomplete: "off", value: "100" });
  score.setAttribute("aria-label", "Your mark");
  total.setAttribute("aria-label", "Out of");
  const box = el("div", "score-box");
  box.append(score, el("span", "", "out of"), total);
  return { box, score, total };
}
function resultRow(t, after) {
  const li = el("li", "result-row");
  const text = el("div", "result-text");
  text.append(el("strong", "", t.name), el("span", "muted small", `${assessmentTag(t) ? `${assessmentTag(t)}, ` : ""}${prettyDate(t.date)}`));
  const mark = el("div", "result-mark");
  mark.append(el("strong", "", showPct(t.result.pct)));
  if (t.result.total !== 100) mark.append(el("span", "muted small", `${t.result.score} / ${t.result.total}`));
  const x = el("button", "test-remove", "×");
  x.type = "button";
  x.setAttribute("aria-label", `Remove the result for ${t.name}`);
  x.addEventListener("click", () => { removeTest(t.id); savePlayer(); renderTests(); after?.(); });
  li.append(text, mark, x);
  return li;
}
// The fields for adding a past result. Not a <form>, so it can sit inside the setup form too.
function resultFields(prefix, added, fail) {
  const wrap = el("div", "result-fields");
  const name = textField(`${prefix}-result-name`, "text", { maxLength: 80, placeholder: "Unit 3 test", autocomplete: "off" });
  const type = typeSelect(`${prefix}-result-type`);
  const course = document.createElement("select");
  course.id = `${prefix}-result-course`;
  course.className = "text-input";
  fillCourseSelect(course, "");
  const date = textField(`${prefix}-result-date`, "date", { max: todayISO(), value: todayISO() });
  const marks = scoreInputs(`${prefix}-result`);
  const add = el("button", "btn", "Add result");
  add.type = "button";
  add.id = `${prefix}-result-add`;
  const run = () => {
    const read = readScore(marks.score.value, marks.total.value);
    if (typeof read === "string") { fail(read); return marks.score.focus(); }
    if (!date.value || daysUntil(date.value) > 0) { fail("Pick the day it happened (today or earlier)."); return date.focus(); }
    const label = name.value.trim() || `${courseName(course.value) ? `${courseName(course.value)} ` : ""}${(TYPES[type.value] || "Test").toLowerCase()}`;
    addTest({ name: label.slice(0, 80).replace(/^./, (c) => c.toUpperCase()), date: date.value, source: "result", type: type.value, course: course.value, result: { ...read, at: Date.now() } });
    savePlayer();
    name.value = ""; marks.score.value = "";
    renderTests();
    added();
  };
  add.addEventListener("click", run);
  wrap.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target instanceof HTMLInputElement) { e.preventDefault(); run(); } });
  const grid = el("div", "ob-form-grid");
  const markField = el("div", "auth-field");
  markField.append(el("span", "label", "Mark"), marks.box);
  grid.append(field("Subject", course), field("What was it?", type), field("Name (optional)", name), field("Date", date), markField);
  wrap.append(grid, add);
  return wrap;
}
function renderResults() {
  const box = $("results");
  if (!box) return;
  const due = dueResults(), results = allResults();
  // Visitors and people with nothing to show don't get an empty block.
  box.hidden = isVisitor() || (!isSignedIn() && !results.length && !due.length);
  const dueBox = $("results-due");
  dueBox.replaceChildren();
  for (const t of due.slice(0, 3)) {
    const card = el("div", "due-card");
    card.dataset.test = t.id;
    const text = el("div", "");
    text.append(el("p", "due-ask", `How did ${t.name} go?`), el("p", "muted small", `${assessmentTag(t) ? `${assessmentTag(t)}, ` : ""}${prettyDate(t.date)}`));
    const marks = scoreInputs(`due-${t.id}`);
    const status = el("p", "status");
    status.setAttribute("role", "status");
    const save = el("button", "btn btn-small btn-primary", "Save");
    save.type = "button";
    const skip = el("button", "link-btn", "No mark for this one");
    skip.type = "button";
    const run = () => {
      const read = readScore(marks.score.value, marks.total.value);
      if (typeof read === "string") { status.className = "status error"; status.textContent = read; return marks.score.focus(); }
      Object.assign(t, { result: { ...read, at: Date.now() }, updatedAt: Date.now() });
      trackEvent("result_added", markChange(t));
      savePlayer(); fx.play("good"); renderTests();
    };
    save.addEventListener("click", run);
    marks.box.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); run(); } });
    skip.addEventListener("click", () => { Object.assign(t, { noResult: true, updatedAt: Date.now() }); savePlayer(); renderTests(); });
    const row = el("div", "due-row");
    row.append(marks.box, save, skip);
    card.append(text, row, status);
    dueBox.append(card);
  }
  const list = $("result-list");
  list.replaceChildren(...results.slice(0, 6).map((t) => resultRow(t)));
  if (!results.length) list.append(el("li", "result-none", "No results yet. After a test, add your mark here to keep a record of how you're doing."));
  else if (results.length > 6) list.append(el("li", "result-none", `And ${results.length - 6} earlier ${results.length - 6 === 1 ? "result" : "results"}.`));
}
$("result-add-toggle").addEventListener("click", () => {
  const form = $("result-add");
  form.hidden = !form.hidden;
  $("result-add-toggle").setAttribute("aria-expanded", String(!form.hidden));
  if (form.hidden) return;
  const status = el("p", "status");
  status.setAttribute("role", "status");
  form.replaceChildren(resultFields("home", () => { form.hidden = true; $("result-add-toggle").setAttribute("aria-expanded", "false"); fx.play("good"); },
    (text) => { status.className = "status error"; status.textContent = text; }), status);
  form.querySelector("select")?.focus();
});

/* ---------- Start-up ---------- */
paintVisitor();
getConfig().then(() => { paintVisitor(); renderTests(); });
// Once the account has loaded on this device: a signed-in student who never set up is asked
// once per visit, unless something else is already open or they chose "Finish later" today.
function afterBoot() {
  paintVisitor();
  if (!needsSetup() || document.querySelector("dialog[open]") || document.body.classList.contains("touring")) return;
  if (Date.now() - (Number(safeGet("cram-setup-later")) || 0) < 20 * 3600_000) return;
  openOnboarding();
}
$("ob-later").addEventListener("click", () => { if (!player.profile?.onboarded) safeSet("cram-setup-later", String(Date.now())); });
$("set-plans").addEventListener("click", () => { $("settings").close(); openSheet("plans"); });
