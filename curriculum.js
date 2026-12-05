// Cram Arcade © 2026. All rights reserved. See LICENSE.
/* ---------- Courses: learn by chapter ----------
   Loaded after tutor.js. A course is a list of chapters and sections that follows the order
   Ontario classes teach it in, so a student can say "teach me 3.2" and get exactly that.

   What's here is an outline in our own words: chapter and section topics, what a student
   should be able to do by the end of each (from Ontario's curriculum expectations for the
   course), and the mistakes worth watching for. No textbook text is stored or shown; the
   tutor teaches every topic itself. Chapter numbers match the McGraw-Hill Ryerson
   "Advanced Functions 12" book most Ontario schools use, so they line up with homework. */
const COURSES = [
  {
    id: "mhf4u", code: "MHF4U", name: "Advanced Functions", grade: "Grade 12", subject: "Math",
    note: "Ontario Grade 12, university preparation. Chapters follow the McGraw-Hill Ryerson textbook order.",
    chapters: [
      { n: 1, title: "Polynomial Functions", sections: [
        ["1.1", "Power functions", "Recognise y = ax^n, describe end behaviour, domain, range and symmetry from the degree and the sign of a; use interval notation.", "Mixing up even and odd degree end behaviour."],
        ["1.2", "Characteristics of polynomial functions", "Link degree to the number of turning points and x-intercepts, use finite differences to find the degree and leading coefficient.", "Thinking a degree n function must have n x-intercepts."],
        ["1.3", "Equations and graphs of polynomial functions", "Sketch from factored form using zeros and their order (cross, bounce, flatten), test for even or odd symmetry algebraically.", "Forgetting that a squared factor touches the axis without crossing."],
        ["1.4", "Transformations", "Apply y = a[k(x - d)]^n + c: stretches, reflections and shifts, in the right order, and write the equation from a description.", "Shifting the wrong way for d, or forgetting to factor k out first."],
        ["1.5", "Slopes of secants and average rate of change", "Find average rate of change from a table, graph or equation as the slope of a secant, with units.", "Reporting a slope without saying what it means in context."],
        ["1.6", "Slopes of tangents and instantaneous rate of change", "Estimate instantaneous rate of change by shrinking the interval; interpret it as the slope of the tangent.", "Using too wide an interval and calling it instantaneous."],
      ] },
      { n: 2, title: "Polynomial Equations and Inequalities", sections: [
        ["2.1", "The remainder theorem", "Divide polynomials by long and synthetic division, write the division statement, and use P(b) to get the remainder.", "Sign slips in synthetic division; forgetting a zero placeholder for a missing term."],
        ["2.2", "The factor theorem", "Use P(b) = 0 to find factors, apply the integral and rational zero tests, and factor fully (including sum and difference of cubes).", "Testing only positive values; stopping before the quadratic factor is factored."],
        ["2.3", "Polynomial equations", "Solve by factoring, connect real roots to x-intercepts, and know when roots are not real.", "Dividing both sides by x and losing the root x = 0."],
        ["2.4", "Families of polynomial functions", "Write the equation of a family from its zeros and find the member through a given point.", "Leaving out the leading coefficient k."],
        ["2.5", "Solving inequalities with technology", "Read the solution of a polynomial inequality from a graph, in interval notation.", "Using square brackets where the inequality is strict."],
        ["2.6", "Solving factorable inequalities algebraically", "Solve with a sign chart or by cases after factoring.", "Forgetting to flip the inequality when multiplying by a negative."],
      ] },
      { n: 3, title: "Rational Functions", sections: [
        ["3.1", "Reciprocal of a linear function", "Graph y = 1/(kx - c): vertical and horizontal asymptotes, domain, range, intercepts, and where it rises or falls.", "Treating an asymptote as part of the graph."],
        ["3.2", "Reciprocal of a quadratic function", "Graph y = 1/(ax^2 + bx + c): asymptotes from the zeros of the denominator, behaviour between and outside them, symmetry.", "Missing the maximum or minimum between two vertical asymptotes."],
        ["3.3", "Rational functions of the form (ax + b)/(cx + d)", "Find the horizontal asymptote y = a/c, the vertical asymptote, intercepts, and sketch; compare end behaviour.", "Setting the numerator to zero to find the vertical asymptote."],
        ["3.4", "Rational equations and inequalities", "Solve by multiplying through by the common denominator, check for extraneous roots, and solve inequalities with a sign chart.", "Multiplying an inequality by an expression whose sign is unknown."],
        ["3.5", "Making connections with rational functions", "Model real situations, and tell a hole from an asymptote when a factor cancels.", "Calling a cancelled factor an asymptote instead of a hole."],
      ] },
      { n: 4, title: "Trigonometry", sections: [
        ["4.1", "Radian measure", "Convert between degrees and radians, and use arc length a = r·θ and angular velocity.", "Leaving the calculator in degree mode."],
        ["4.2", "Trigonometric ratios and special angles", "Give exact values for multiples of π/6, π/4 and π/3 using the unit circle and special triangles, in all four quadrants.", "Getting the sign wrong outside the first quadrant."],
        ["4.3", "Equivalent trigonometric expressions", "Use cofunction identities and related angles, such as sin x = cos(π/2 - x).", "Confusing a horizontal shift with a reflection."],
        ["4.4", "Compound angle formulas", "Use sin(a ± b), cos(a ± b) and the double angle formulas to find exact values.", "Writing sin(a + b) as sin a + sin b."],
        ["4.5", "Proving trigonometric identities", "Prove identities by working on one side with the Pythagorean, quotient, reciprocal and compound angle identities.", "Moving terms across the equals sign as if solving an equation."],
      ] },
      { n: 5, title: "Trigonometric Functions", sections: [
        ["5.1", "Graphs of sine, cosine and tangent", "Graph in radians and state period, amplitude, zeros, maximums and asymptotes.", "Marking the x-axis in degrees while the equation is in radians."],
        ["5.2", "Graphs of reciprocal trigonometric functions", "Graph csc, sec and cot from sin, cos and tan, with their asymptotes.", "Confusing csc x = 1/sin x with the inverse sine."],
        ["5.3", "Sinusoidal functions y = a sin[k(x - d)] + c", "Find amplitude, period 2π/k, phase shift and vertical shift, sketch, and build an equation from a graph or situation.", "Reading the phase shift without factoring k out."],
        ["5.4", "Solving trigonometric equations", "Solve linear and quadratic trig equations on [0, 2π], finding every solution.", "Stopping at the first-quadrant answer."],
        ["5.5", "Making connections and instantaneous rate of change", "Model periodic situations and estimate rates of change on a sinusoidal curve.", "Forgetting units on the rate."],
      ] },
      { n: 6, title: "Exponential and Logarithmic Functions", sections: [
        ["6.1", "The exponential function and its inverse", "See the logarithmic function as the inverse of y = b^x: reflect in y = x, swap domain and range, compare rates of change.", "Thinking the inverse of 2^x is x^2."],
        ["6.2", "Logarithms", "Convert between b^y = x and y = log_b(x), evaluate logs, and use common logs.", "Reading log_b(x) as b times x."],
        ["6.3", "Transformations of logarithmic functions", "Graph y = a log[k(x - d)] + c, with its vertical asymptote, domain and range.", "Moving the asymptote the wrong way."],
        ["6.4", "The power law of logarithms", "Use log_b(x^n) = n·log_b(x) to solve for an exponent, and the change of base formula.", "Applying the power law to (log x)^n."],
        ["6.5", "Logarithmic scales", "Work with pH, decibels and the Richter scale, and compare two values on a log scale.", "Treating a difference of 2 on a log scale as twice as much."],
      ] },
      { n: 7, title: "Solving Exponential and Logarithmic Equations", sections: [
        ["7.1", "Equivalent forms of exponential equations", "Rewrite both sides with a common base to solve.", "Changing the base but not the exponent."],
        ["7.2", "Techniques for solving exponential equations", "Take logs of both sides, and solve equations that are quadratic in b^x; reject impossible roots.", "Keeping a root where b^x would be negative."],
        ["7.3", "Product and quotient laws of logarithms", "Use log(mn) = log m + log n and log(m/n) = log m - log n to simplify and evaluate.", "Writing log(m + n) as log m + log n."],
        ["7.4", "Techniques for solving logarithmic equations", "Combine logs, convert to exponential form, and check answers against the domain.", "Keeping a solution that makes a log's input zero or negative."],
        ["7.5", "Modelling with exponential and logarithmic equations", "Build growth and decay models (doubling time, half-life, compound interest) and solve for time.", "Mixing up the growth factor and the growth rate."],
      ] },
      { n: 8, title: "Combining Functions", sections: [
        ["8.1", "Sums and differences of functions", "Add and subtract functions graphically and algebraically, and find the domain of the result.", "Forgetting the domain is where both functions exist."],
        ["8.2", "Products and quotients of functions", "Multiply and divide functions, and find domain restrictions and asymptotes of a quotient.", "Ignoring where the denominator is zero."],
        ["8.3", "Composite functions", "Find f(g(x)), its domain, and check inverses with f(f^-1(x)) = x.", "Assuming f(g(x)) equals g(f(x))."],
        ["8.4", "Inequalities of combined functions", "Solve f(x) > g(x) from graphs or by studying f(x) - g(x).", "Reading the answer off the wrong axis."],
        ["8.5", "Modelling with combined functions", "Combine function types to model real situations such as damped oscillation.", "Picking a model by look without checking it against the data."],
      ] },
    ],
  },
];

/* ----- The picker on Learn ----- */
const COURSE_KEY = "cram-course";
function courseRequest(course, ch, sec) {
  // What the tutor is asked, and the outline it gets as background (our own wording).
  if (sec) {
    return {
      ask: `Teach me ${course.name} ${sec[0]}: ${sec[1]}.`,
      title: `${course.code} ${sec[0]} ${sec[1]}`,
      material: `Course: Ontario ${course.grade} ${course.name} (${course.code}). Chapter ${ch.n}: ${ch.title}. Section ${sec[0]}: ${sec[1]}.\nBy the end the student should be able to: ${sec[2]}\nCommon mistake to address: ${sec[3]}\nTeach it the way an Ontario ${course.code} class would: use the course's notation and vocabulary, start from what earlier sections covered, work one example fully, then check understanding. Plot every function with its formula.`,
    };
  }
  return {
    ask: `Give me an overview of ${course.name} chapter ${ch.n}: ${ch.title}, then ask where I want to start.`,
    title: `${course.code} Chapter ${ch.n}: ${ch.title}`,
    material: `Course: Ontario ${course.grade} ${course.name} (${course.code}). Chapter ${ch.n}: ${ch.title}.\nSections:\n${ch.sections.map((s) => `${s[0]} ${s[1]}: ${s[2]}`).join("\n")}\nGive a short map of the chapter and how the sections connect, then ask which section to start with.`,
  };
}
function renderCourses() {
  const box = $("courses");
  if (!box) return;
  const course = COURSES[0];
  const open = Number(safeGet(COURSE_KEY)) || 0;
  $("courses-name").textContent = `${course.name} (${course.code})`;
  $("courses-note").textContent = course.note;
  const tabs = $("courses-chapters");
  tabs.replaceChildren(...course.chapters.map((ch) => {
    const b = el("button", "course-ch");
    b.type = "button";
    b.setAttribute("role", "tab");
    b.setAttribute("aria-selected", String(ch.n === open));
    b.append(el("span", "course-ch-n", String(ch.n)), el("span", "course-ch-t", ch.title));
    b.addEventListener("click", () => { safeSet(COURSE_KEY, ch.n === open ? "0" : String(ch.n)); renderCourses(); });
    return b;
  }));
  const list = $("courses-sections");
  const ch = course.chapters.find((c) => c.n === open);
  list.hidden = !ch;
  list.replaceChildren();
  if (!ch) return;
  const go = (sec) => {
    const r = courseRequest(course, ch, sec);
    if (typeof needAccount === "function" && !needAccount("learn with the AI tutor")) return;
    window.tutor.teach(r.ask, { title: r.title, material: r.material });
  };
  const whole = el("button", "course-sec is-whole");
  whole.type = "button";
  whole.append(el("span", "course-sec-n", `Ch. ${ch.n}`), el("span", "course-sec-t", "The whole chapter: an overview first"));
  whole.addEventListener("click", () => go(null));
  list.append(whole, ...ch.sections.map((sec) => {
    const b = el("button", "course-sec");
    b.type = "button";
    b.dataset.section = sec[0];
    const text = el("span", "course-sec-t");
    text.append(el("strong", "", sec[1]), el("span", "", sec[2]));
    b.append(el("span", "course-sec-n", sec[0]), text);
    b.addEventListener("click", () => go(sec));
    return b;
  }));
}
renderCourses();
