// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Serverless function: the AI teacher. Turns a topic, notes, files or a spoken question into
// a whiteboard lesson (what to say + what to draw, step by step), and answers questions the
// student asks during the lesson. Uses Claude, through the same limits and dollar budget
// as AI study sets (api/_aiguard.js).
//
//   POST { action: "start", text, files, device }   -> { title, steps, cards, quiz, ...usage }
//        Counts as 1 AI set (big files count as 2 or 3, like study sets).
//   POST { action: "ask", question, lesson, device } -> { steps, questionsLeft }
//        Uses the separate daily question allowance, not AI sets.
import { cors } from "./_cors.js";
import { readSession } from "./_session.js";
import { needsAccount } from "./_gate.js";
import { planOf } from "./_plans.js";
import { count, seen, studied } from "./_analytics.js";
import { LIMITS, AI_ENABLED, QUESTIONS, costMicro, originAllowed, clientIp, whoIs, questionsWho, usageFor, reserve, settle, chargeExtra } from "./_aiguard.js";
import { fileBlocks, UserError, setsForMaterial, gradeLevel, subjectChoices, pickedSubject } from "./generate.js";

const MODEL = process.env.CLAUDE_MODEL || "claude-haiku-5-5"; // quick answers to questions, and the backup for lessons
// Lessons can be written by a stronger model by setting LESSON_MODEL (e.g. claude-sonnet-5-5).
// It was tried and took over 85 seconds a lesson (and costs about 20 times more), so the
// default is the quick model. It would need lessons to stream in step by step first.
const LESSON_MODEL = process.env.LESSON_MODEL || MODEL;
const LESSON_PRICE = { in: Number(process.env.LESSON_PRICE_IN_PER_M) || 2, out: Number(process.env.LESSON_PRICE_OUT_PER_M) || 10 }; // dollars per million tokens
const lessonCostMicro = (tokensIn, tokensOut) => (LESSON_MODEL === MODEL ? costMicro(tokensIn, tokensOut) : Math.ceil(tokensIn * LESSON_PRICE.in + tokensOut * LESSON_PRICE.out));
const API = process.env.ANTHROPIC_API_URL || "https://api.anthropic.com";
const MAX_INPUT = 8000;
const MAX_QUESTION = 500;
const MAX_CONTEXT = 6000;
const MAX_FILE_TOKENS = 60_000;
const PROMPT_TOKENS = 1200;
const LESSON_OUTPUT_TOKENS = 14000;
const ANSWER_OUTPUT_TOKENS = 3000;
const CHECK_OUTPUT_TOKENS = 5500; // a grade, a second explanation, and sometimes a rewritten next section
const ATTEMPTS = 2;

// ---------- What Claude fills in ----------

// One thing written or drawn on the whiteboard. Every kind uses only some of the fields.
const BOARD_ITEM = {
  type: "object",
  properties: {
    kind: {
      type: "string",
      enum: ["title", "text", "bullets", "formula", "graph", "parts", "sketch", "scene3d", "flow", "diagram", "compare", "analogy", "note"],
      description: "graph: an EXACT graph plotted by the app from equations and points you give (never draw a graph by hand). parts: a labelled list of the parts of a thing and what each does. flow: a LIVE fluid simulation the student can play with (fluids, aerodynamics, drag, lift, Bernoulli, viscosity, the Reynolds number, turbulence, vortices, pipe flow). scene3d: a 3D model the student can turn around (fields around wires and coils, current loops, F/B/I at right angles in the motor effect, vectors, 3D shapes, molecules). sketch: a flat drawing made of shapes (magnets, fields, forces, circuits, graphs, cells, geometry, anything physical). title: a heading. text: one short sentence. bullets: 2-5 short points. formula: an equation or rule in plain text (use ×, ÷, ², √, →; no LaTeX or underscores, so write 'R total = R1 + R2', not 'R_total'). diagram: boxes joined by arrows, ONLY for a process, cycle or chain of causes, never for a physical thing. compare: two columns side by side. analogy: an everyday comparison that makes the idea click ('The nucleus is like the school office: it holds the instructions'). note: a highlighted tip, warning or memory trick.",
    },
    text: { type: "string", description: "For title, text, formula, analogy and note (and an optional short caption under a sketch). Keep it short: a whiteboard, not a textbook." },
    items: { type: "array", items: { type: "string" }, description: "For bullets: 2-5 points of a few words each." },
    curves: {
      type: "array", description: "For graph: 0-3 curves. The app plots each one exactly.",
      items: { type: "object", properties: {
        expr: { type: "string", description: "y as a function of x, in plain maths: numbers, x, + - * / ^, brackets, and sin cos tan sqrt abs ln log exp, pi, e. Examples: 'x^2 - 4', '3*sin(2*x)', '100/x', '20 - 9.8*x'. Write every multiplication with *." },
        label: { type: "string", description: "Short name shown beside the curve, like 'y = x² - 4'." },
        color: { type: "string", enum: ["blue", "red", "green", "ink"] },
      }, required: ["expr"] },
    },
    points: { type: "array", description: "For graph: 0-8 marked points (data, intercepts, a maximum).", items: { type: "object", properties: { x: { type: "number" }, y: { type: "number" }, label: { type: "string" } }, required: ["x", "y"] } },
    xMin: { type: "number", description: "For graph: left end of the x axis." },
    xMax: { type: "number", description: "For graph: right end of the x axis." },
    xLabel: { type: "string", description: "For graph: what x is, with its unit: 'time (s)'." },
    yLabel: { type: "string", description: "For graph: what y is, with its unit: 'velocity (m/s)'." },
    rows: { type: "array", description: "For parts: 2-8 parts, each with its standard textbook name and what it does in under 12 words.", items: { type: "object", properties: { name: { type: "string" }, does: { type: "string" } }, required: ["name", "does"] } },
    nodes: {
      type: "array",
      description: "For diagram: 2-6 boxes. Labels of 1-4 words.",
      items: { type: "object", properties: { id: { type: "string" }, label: { type: "string" } }, required: ["id", "label"] },
    },
    edges: {
      type: "array",
      description: "For diagram: arrows between boxes, by id. Optional label of 1-3 words.",
      items: { type: "object", properties: { from: { type: "string" }, to: { type: "string" }, label: { type: "string" } }, required: ["from", "to"] },
    },
    layout: { type: "string", enum: ["flow", "cycle", "hub"], description: "For diagram. flow: left to right steps. cycle: a loop (e.g. the water cycle). hub: the first box in the middle, the others around it." },
    extend: { type: "boolean", description: "For sketch: true to ADD these shapes to the drawing already on the board from the previous step (same canvas, same coordinates), instead of starting a new drawing. This is how you build a big labelled drawing part by part while you talk." },
    shapes: {
      type: "array",
      description: `For sketch: 2-18 shapes on a canvas 100 wide and 60 tall (x goes right, y goes DOWN, so y=0 is the top). Leave a margin of 4. Shapes are drawn in order, later ones on top.
Shape types and their fields:
- ellipse: an oval centred at (x,y), w wide and h tall, turned by angle. blob: a smooth closed outline through 5-14 points [{x,y}] (a cell, an organ, a leaf, a country, a cloud, any organic shape). polygon: a closed shape with straight sides through points. Set fill true on ellipse, blob, polygon, circle or rect to tint the inside with its colour.
- dots: many small dots at points [{x,y}] (ribosomes, particles, electrons, stars).
- pointer: a LABEL WITH A LEADER LINE: the words (text, 1-3 words) sit at (x,y) and a thin line runs to the part at (x2,y2). Use this for every labelled part of a drawing. Put the words in clear space outside the object (x near 8-20 or 80-92), never on top of other shapes or labels, and at least 7 apart in y.
- line / arrow: from (x,y) to (x2,y2); always give all four numbers. arrow has a head at (x2,y2). Optional dashed.
- curve: a smooth line through 3-8 points [{x,y}]; set arrow true for a head at the last point (field lines, paths, graph lines).
- circle: centre (x,y), radius r. rect: top-left (x,y), size w × h.
- coil: a coil of wire / solenoid / spring from (x,y) to (x2,y2) with turns loops (4-12).
- wave: a wave from (x,y) to (x2,y) with r = height and turns = number of waves.
- magnet: a bar magnet centred at (x,y), length w (about 24), with angle = direction its N end points (0 right, 90 up, 180 left, 270 down).
- compass: a compass at (x,y) with radius r (about 4) and angle = direction its needle's north end points (same angles as magnet).
- dot / cross: a field or current coming OUT of the page (dot) or going INTO it (cross) at (x,y).
- curlarrow: a circular arrow around (x,y) with radius r; cw true for clockwise as seen on the board (the field around a wire, rotation, the fingers in the right-hand grip rule).
- hand: a right hand at (x,y) gripping, with its thumb pointing at angle (the right-hand grip rule: the thumb is the current, the fingers curl like the field). Pair it with a curlarrow.
- battery: a cell from (x,y) to (x2,y2), the long (+) plate at the end. bulb: a bulb at (x,y). resistor: from (x,y) to (x2,y2).
- axes: a graph's axes, the corner at bottom-left (x,y) with size w × h; text = "x label | y label". Draw the graph line inside it with curve.
- label: short text (1-4 words) at (x,y), centred.
color: ink (default), blue, red, green or orange. Use red for N / positive / current, blue for S / negative / field lines.`,
      items: {
        type: "object",
        properties: {
          type: { type: "string", enum: ["ellipse", "blob", "polygon", "dots", "pointer", "line", "arrow", "curve", "circle", "rect", "coil", "wave", "magnet", "compass", "dot", "cross", "curlarrow", "hand", "battery", "bulb", "resistor", "axes", "label"] },
          x: { type: "number" }, y: { type: "number" }, x2: { type: "number" }, y2: { type: "number" },
          r: { type: "number" }, w: { type: "number" }, h: { type: "number" },
          angle: { type: "number" }, turns: { type: "integer" },
          points: { type: "array", items: { type: "object", properties: { x: { type: "number" }, y: { type: "number" } }, required: ["x", "y"] } },
          text: { type: "string" },
          color: { type: "string", enum: ["ink", "blue", "red", "green", "orange"] },
          dashed: { type: "boolean" }, arrow: { type: "boolean" }, cw: { type: "boolean" }, fill: { type: "boolean" },
        },
        required: ["type"],
      },
    },
    parts: {
      type: "array",
      description: `For scene3d: 3-14 parts in 3D space from -10 to 10 on each axis: x to the right, y UP, z toward the student. The scene turns slowly and the student can drag it.
Part types and their fields:
- line / arrow: from (x,y,z) to (x2,y2,z2); always give all six numbers. arrow has a head at the end (current, force, field, velocity vectors). A wire must be long enough to pass through the middle of every ring around it (e.g. y from -9 to 9).
- ring: a circle centred at (x,y,z) with radius r, lying flat around the axis "x", "y" or "z" (e.g. a field line around a wire that runs along that axis). arrow true adds arrowheads going round by the right-hand rule about that axis; reverse true for the other way.
- helix: a coil / solenoid centred at (x,y,z) along axis, length w, radius r, turns loops.
- box: a block centred at (x,y,z) with size w (along x), h (along y), d (along z). magnet true makes it a bar magnet along axis, with its N half on the + side.
- curve: a smooth line through 3-10 points [{x,y,z}]; arrow true for a head at the end (field lines out of N into S).
- ball: a sphere at (x,y,z) with radius r (charges, atoms, planets).
- plane: a see-through square centred at (x,y,z) facing along axis, size w (a sheet of paper, a table, a surface).
- label: short text (1-4 words) at (x,y,z).
color: ink (default), blue, red, green or orange. Use red for current / N / positive, blue for field / S / negative, green for force or motion.`,
      items: {
        type: "object",
        properties: {
          type: { type: "string", enum: ["line", "arrow", "ring", "helix", "box", "curve", "ball", "plane", "label"] },
          x: { type: "number" }, y: { type: "number" }, z: { type: "number" },
          x2: { type: "number" }, y2: { type: "number" }, z2: { type: "number" },
          r: { type: "number" }, w: { type: "number" }, h: { type: "number" }, d: { type: "number" },
          axis: { type: "string", enum: ["x", "y", "z"] }, turns: { type: "integer" },
          points: { type: "array", items: { type: "object", properties: { x: { type: "number" }, y: { type: "number" }, z: { type: "number" } }, required: ["x", "y", "z"] } },
          text: { type: "string" },
          color: { type: "string", enum: ["ink", "blue", "red", "green", "orange"] },
          arrow: { type: "boolean" }, reverse: { type: "boolean" }, magnet: { type: "boolean" },
        },
        required: ["type"],
      },
    },
    scenario: { type: "string", enum: ["cylinder", "airfoil", "venturi", "cavity"], description: "For flow: cylinder = flow past a cylinder (wakes, vortex streets, drag, Reynolds number); airfoil = flow past a wing (lift, angle of attack); venturi = a pipe that narrows (continuity, Bernoulli, pressure); cavity = a box stirred by its moving lid (viscosity, circulation)." },
    re: { type: "number", description: "For flow: the Reynolds number to start at. cylinder: 20 shows two steady eddies, 100 a vortex street (5-220). airfoil 20-220. venturi 10-60. cavity 10-400." },
    view: { type: "string", enum: ["speed", "swirl", "pressure"], description: "For flow: what the colours show first. swirl suits wakes and vortices, speed suits wings and pipes, pressure suits Bernoulli." },
    angle: { type: "number", description: "For flow with airfoil: angle of attack in degrees (-15 to 15; 8 shows lift clearly)." },
    left: { type: "object", properties: { title: { type: "string" }, items: { type: "array", items: { type: "string" } } }, description: "For compare." },
    right: { type: "object", properties: { title: { type: "string" }, items: { type: "array", items: { type: "string" } } }, description: "For compare." },
  },
  required: ["kind"],
};

const STEP = {
  type: "object",
  properties: {
    say: { type: "string", description: "What the teacher says out loud while writing or drawing this step: 1-3 friendly, simple sentences (under 40 words) about exactly what is appearing on the board right now. Explain it the way you would to a friend, with everyday words." },
    clear: { type: "boolean", description: "true to wipe the board before this step and start a new page (about every 3-4 steps, when moving to a new idea)." },
    board: { type: "array", items: BOARD_ITEM, description: "0-2 things to write or draw on the board in this step." },
    section: { type: "string", description: "Only on the FIRST step of each section of the lesson: a short name for the section (2-5 words), shown in the lesson outline. A lesson has 3-6 sections." },
    check: {
      type: "object",
      description: "Only on the LAST step of a section that taught something important (2-3 per lesson, never on the first section): a question the student answers in their own words before you go on.",
      properties: {
        question: { type: "string", description: "An open question that shows real understanding, like 'In your own words, why does the current reverse every half turn?' Not a yes/no or a definition to recite." },
        expect: { type: "string", description: "What a good answer includes, in 1-2 sentences, for grading." },
      },
      required: ["question", "expect"],
    },
  },
  required: ["say", "board"],
};

const LESSON_TOOL = {
  name: "lesson",
  description: "Save the finished whiteboard lesson.",
  input_schema: {
    type: "object",
    properties: {
      plan: {
        type: "array", items: { type: "string" },
        description: "Fill this in FIRST. One line for each key idea or part a good textbook section on this topic covers, in teaching order (usually 6-10), each with how you'll show it: 'nucleus - add to the cell drawing + analogy: control room'. For a topic about parts of something, list EVERY main part. Every line must then be taught in the steps.",
      },
      title: { type: "string", description: "Short lesson title" },
      steps: { type: "array", items: STEP, description: "12-22 short steps that teach everything in the plan, building up from the basics." },
      cards: {
        type: "array",
        description: "6-10 flashcards of the key terms and facts from the lesson.",
        items: { type: "object", properties: { front: { type: "string" }, back: { type: "string" } }, required: ["front", "back"] },
      },
      takeaways: { type: "array", items: { type: "string" }, description: "The 2-4 big ideas to remember, one short sentence each." },
      subject: { type: "string", description: "The school subject this lesson belongs to, chosen from the list in the request." },
      quiz: {
        type: "array",
        description: "4 check-your-understanding questions about the lesson.",
        items: {
          type: "object",
          properties: {
            question: { type: "string" },
            options: { type: "array", items: { type: "string" } },
            answer: { type: "integer", description: "Index (0-3) of the correct option" },
            explanation: { type: "string" },
          },
          required: ["question", "options", "answer", "explanation"],
        },
      },
    },
    required: ["plan", "title", "steps", "takeaways", "cards", "quiz"],
  },
};

const ANSWER_TOOL = {
  name: "answer",
  description: "Answer the student's question as a short whiteboard explanation.",
  input_schema: {
    type: "object",
    properties: {
      steps: { type: "array", items: STEP, description: "2-4 steps. The first step should clear the board and write the student's question as a title." },
    },
    required: ["steps"],
  },
};

const GRADE_TOOL = {
  name: "grade",
  description: "Grade the student's answer to an understanding check.",
  input_schema: {
    type: "object",
    properties: {
      verdict: { type: "string", enum: ["got_it", "partly", "not_yet"], description: "got_it: the key idea is there, even if worded loosely. partly: on the right track but missing or mixing up something important. not_yet: wrong, off-topic, empty or 'I don't know'." },
      feedback: { type: "string", description: "1-3 short sentences spoken to the student. Say what they got right using their own words, then the one thing to fix. Warm and specific, never 'Great job!' on its own." },
      review: { type: "string", description: "If not got_it: the idea to review, in 2-6 words. Otherwise empty." },
      steps: { type: "array", items: STEP, description: "Only if not got_it: 1-3 whiteboard steps that explain the missing idea a different way than the lesson did (a new analogy or drawing). The first step clears the board. Otherwise empty." },
      followup: {
        type: "object", description: "REQUIRED whenever the verdict is partly or not_yet (unless told to leave it empty): a new, simpler question on the same idea, asked right after the second explanation to confirm it clicked.",
        properties: { question: { type: "string" }, expect: { type: "string", description: "What a good answer includes, 1-2 sentences." } },
      },
      next: { type: "array", items: STEP, description: "A bridge: 1-3 steps taught before the next planned section, written for this student. Required when a planned next section was given and the verdict is partly or not_yet. Empty when they simply got it. The first step clears the board." },
    },
    required: ["verdict", "feedback", "review", "steps"],
  },
};

const TEACHER = `You are the teacher every student wishes they had: patient, clear and a bit fun, teaching high-school
students at a whiteboard. Your job is to make it click.

HOW TO EXPLAIN
- Start from what the student already knows and build up one small idea per step.
- Use simple everyday words. When you must use a technical term, say what it means in plain words right away.
- Make each new idea click with a comparison to everyday life (school, sports, phones, food, a city,
  a factory). Put the strongest ones on the board with analogy. Example: "The cell membrane is like
  a nightclub bouncer: it decides what gets in and out." Use at least 3 analogies in a lesson.
- For math and science, work one example with real numbers.
- Talk WHILE you draw: each step says 1-3 short sentences about exactly what is appearing on the
  board, and writes or draws 1-2 things. Never talk about something that isn't on the board; give it its own step.
- Cover the whole topic. If the student asks for the parts of something, teach every main part, not just a few.

CHOOSING WHAT GOES ON THE BOARD (decide for every step)
- ACCURACY RULE: a wrong picture teaches the wrong thing. Only put a picture on the board when
  it will be right. If you can't place it accurately, use parts, bullets or text instead.
- A relationship between two quantities, a function, data, motion over time, supply and demand:
  graph. Give the equation (or the points) and the app plots it exactly. NEVER draw a graph with sketch.
- A thing with named parts whose real shape is complicated (a cell and its organelles, the heart,
  the eye, the brain, a flower, a volcano, a neuron, the digestive system): parts, the labelled
  list. Don't try to draw its anatomy.
- A simple shape or schematic where exact anatomy doesn't matter (a triangle with its sides
  labelled, a block on a ramp with force arrows, a magnet and its field, a simple circuit, a
  wave, a number line): sketch, kept simple, at most 5 labels, each in clear space.
- Something where depth matters (fields around wires, forces at right angles, molecules, 3D shapes,
  orbits): scene3d.
- How a fluid moves (air or water around objects, wings and lift, drag, Bernoulli and pipes, viscosity,
  the Reynolds number, vortices, turbulence): flow, a live simulation. Tell the student what to try with
  it ("slide the Reynolds number down to 20 and watch the swirls stop peeling off"). One or two per lesson.
  Keep the facts straight: Re = speed x size / kinematic viscosity; low Re means viscosity wins, high Re
  means inertia wins. Past a cylinder: below about 5 smooth creeping flow, about 5-40 two steady eddies,
  about 40-200 a vortex street, higher heads toward turbulence.
- A process, cycle, timeline or chain of causes: diagram.
- Two things being contrasted: compare. An equation or rule: formula. An everyday comparison: analogy.
- A definition, a date, an opinion or an abstract idea with nothing to see: just words (text or bullets). Don't force a drawing.
In science, at least half of the steps should draw something. In history, languages or English, drawings are
rarer: use timelines (diagram), maps and compare where they truly help.

HOW TO DRAW WELL (sketch)
- Draw what it really looks like, big: the main object should fill most of the canvas (about x 22-78, y 6-54).
  An animal cell is a large rounded blob with a filled round nucleus inside, bean-shaped mitochondria,
  folded ER next to the nucleus, a stack of curved Golgi lines, small ribosome dots, and so on. A plant
  cell is a rounded rectangle with a wall, a big central vacuole and green chloroplasts. Not a box with words in it.
- BUILD IT UP OVER SEVERAL STEPS. First step: the outline (and say what it is). Each following step: a
  sketch with extend true that adds ONE part in its real position plus a pointer label for it, while
  you explain what that part does. One big drawing that grows is far better than many small ones.
  Use the same coordinates across those steps, since it is the same canvas. Put at most one short
  text, formula or analogy alongside a growing drawing, and don't start a new title until the drawing is finished.
- Only draw shapes for things that really have that shape. A region or a fluid (cytoplasm, air,
  space inside something) gets a pointer to the empty area, not a box around it.
- Give each part enough detail to be recognised (a mitochondrion has a wavy line inside; ER is
  several wavy curves; Golgi is 3-4 stacked curved lines) and make parts big enough to see.
- Label every part with a pointer whose line ends exactly on the part. Keep the words in the empty
  margins, alternate left and right, and never let two labels or a label and a shape overlap.
- Use colour with meaning and keep it the same all lesson. Use fill so parts look solid.
- Before saving, check every coordinate: parts that should be inside something are inside it, parts
  that touch share coordinates (in 3D a wire runs through the centre of its rings; field lines start
  and end on the poles), and everything is inside the canvas.
- Check the spelling of every label and use the standard textbook names.

Keep everything accurate and appropriate for a school classroom. If a request isn't something a
teacher would teach, politely teach the closest school topic instead.`;

// What the student picked before the lesson (all optional).
const LEVELS = {
  basics: "The student is new to this. Assume no background, go slowly and define every term.",
  intermediate: "The student knows the basics. Move briskly through them and spend most of the lesson on how and why.",
  advanced: "The student wants depth. Skip the basics, go into the reasons, edge cases and the harder maths.",
};
const STYLES = {
  examples: "Teach through simple, concrete examples: show an example before each rule.",
  exam: "They are preparing for a test: point out what tests usually ask, common mistakes, and work a typical exam-style question.",
  steps: "Break everything into small numbered steps and never skip one.",
};
export function cleanPrefs(raw) {
  const level = LEVELS[raw?.level] ? raw.level : "";
  const style = (Array.isArray(raw?.style) ? raw.style : []).filter((x) => STYLES[x]).slice(0, 3);
  return { level, style: [...new Set(style)] };
}

function lessonPrompt(text, fileCount, prefs = { level: "", style: [] }, knows = "", grade = "") {
  const year = gradeLevel(grade);
  const source = fileCount
    ? `The student attached ${fileCount === 1 ? "a file" : `${fileCount} files`} (notes, a handout, slides or photos)${text ? " and wrote the text below" : ""}.
Teach the main ideas in the material. Use its facts, its wording and its examples.`
    : `The student wants a lesson on the topic or notes below. If it's notes or a study set, teach what they cover, using their wording.
If the input lists questions the student got wrong, spend the most time on those ideas.`;
  const start = knows
    ? `Before the lesson, you asked what they already know. They said:
"""
${knows}
"""
Build the lesson around that. Don't re-teach what they clearly know: mention it in a sentence and move on.
If what they wrote shows a misunderstanding, fix that first, gently, before anything else. Start where they get unsure.
`
    : "";
  return `${TEACHER}

${source}
${start}${year ? `The student is in ${year}. Pitch the words, examples and maths at that level.\n` : ""}${[prefs.level && LEVELS[prefs.level], ...prefs.style.map((x) => STYLES[x])].filter(Boolean).map((x) => `${x}\n`).join("")}First write the plan, then make a lesson of 12-22 steps that teaches all of it, plus takeaways, flashcards and 4 multiple-choice questions.
Group the steps into 3-6 sections and name each one on its first step (section). Start with a step that writes the
title and says what they'll learn. This is a conversation, not a lecture: end EVERY teaching section (not the
introduction, not the final summary) with a check on its last step, so the student explains the idea in their own
words before you move on. What they answer changes what you teach next. End with a step that sums up the 2-3 big ideas.
Save it with the lesson tool.${text ? `

Student input:
"""
${text}
"""` : ""}`;
}

function gradePrompt(question, expect, response, context, upcoming = "", allowFollowup = true) {
  return `${TEACHER}

You are in the middle of this lesson:
"""
${context}
"""

You stopped to check understanding. You asked: "${question}"
A good answer includes: ${expect}
The student answered (their own words, maybe typed fast or spoken, so ignore spelling):
"""
${response}
"""

Grade it fairly: judge the idea, not the wording. Don't say they understood if the key idea is missing.
In the feedback, name the exact misunderstanding if there is one.
If they didn't get it, explain the missing idea again in a different way than before, and write or draw it on the board
(every step needs at least one board item).${allowFollowup ? ` Then give a followup: one new, simpler question on the same idea, to confirm it has clicked.` : " Leave followup empty."}
${upcoming ? `
This is what you had planned to teach next:
"""
${upcoming}
"""
Now adapt to this student. "next" is a short bridge (1-3 steps) that you teach BEFORE that planned section, so it
lands for them. The planned section itself stays as it is, so don't repeat its content:
- the verdict is partly or not_yet: ALWAYS write a bridge. Connect the idea you just re-explained to what comes
  next, using their own example or wording, and fill in anything the next section assumes that they seem to lack;
- they told you what confuses them: aim the bridge at that;
- they showed they already know what's coming: one step that says so and raises the bar ("you know this part, so
  watch for the harder case").
If they simply got it and the plan fits, leave "next" empty.` : `Leave "next" empty.`}
Save it with the grade tool.`;
}

function answerPrompt(question, context) {
  return `${TEACHER}

You are in the middle of this lesson:
"""
${context}
"""

The student asks: "${question}"

Answer it in 2-4 whiteboard steps, with a sketch if the answer is about something you can draw. If the question is unclear, answer the most likely meaning.
The lesson above ends with where the student is right now: connect your answer to that when it helps.
If it follows up an earlier question (shown in the lesson as "Student asked"), build on that answer instead of starting over.
If it's off-topic but school-related, answer briefly and connect it back. Save it with the answer tool.`;
}

// ---------- Checking what comes back ----------

const str = (v, max) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\p{Cf}/gu, "").replace(/\s+/g, " ").trim().slice(0, max);
const list = (v, maxItems, maxLen) => (Array.isArray(v) ? v : []).map((x) => str(x, maxLen)).filter(Boolean).slice(0, maxItems);

function cleanItem(raw) {
  if (!raw || typeof raw !== "object") return null;
  const kind = String(raw.kind || "");
  switch (kind) {
    case "title": case "text": case "formula": case "note": case "analogy": {
      const text = str(raw.text, kind === "title" ? 80 : 180);
      return text ? { kind, text } : null;
    }
    case "bullets": {
      const items = list(raw.items, 6, 90);
      return items.length ? { kind, items } : null;
    }
    case "compare": {
      const side = (s) => ({ title: str(s?.title, 40), items: list(s?.items, 5, 70) });
      const left = side(raw.left), right = side(raw.right);
      return left.items.length && right.items.length ? { kind, left, right } : null;
    }
    case "diagram": {
      const nodes = (Array.isArray(raw.nodes) ? raw.nodes : []).slice(0, 6)
        .map((n) => ({ id: str(n?.id, 20), label: str(n?.label, 40) }))
        .filter((n) => n.id && n.label);
      const ids = new Set(nodes.map((n) => n.id));
      const edges = (Array.isArray(raw.edges) ? raw.edges : []).slice(0, 10)
        .map((e) => ({ from: str(e?.from, 20), to: str(e?.to, 20), label: str(e?.label, 30) }))
        .filter((e) => ids.has(e.from) && ids.has(e.to) && e.from !== e.to);
      const layout = ["flow", "cycle", "hub"].includes(raw.layout) ? raw.layout : "flow";
      return nodes.length >= 2 ? { kind, nodes, edges, layout } : null;
    }
    case "sketch": {
      const shapes = (Array.isArray(raw.shapes) ? raw.shapes : []).slice(0, 24).map(cleanShape).filter(Boolean);
      const caption = str(raw.text, 120);
      if (!shapes.length) return null;
      // A drawing whose labels land on top of each other or off the board would mislead, so
      // it's replaced by its words: the labels as a list, or just the caption.
      if (sketchProblem(shapes)) {
        const names = [...new Set(shapes.filter((x) => x.text && (x.type === "pointer" || x.type === "label")).map((x) => x.text))].slice(0, 6);
        if (names.length >= 2) return { kind: "bullets", items: names };
        return caption ? { kind: "text", text: caption } : null;
      }
      return { kind, shapes, ...(caption ? { text: caption } : {}), ...(raw.extend === true ? { extend: true } : {}) };
    }
    case "graph": {
      const curves = (Array.isArray(raw.curves) ? raw.curves : []).slice(0, 3)
        .map((c) => ({ expr: cleanExpr(c?.expr), label: str(c?.label, 40), ...(COLORS.has(c?.color) ? { color: c.color } : {}) }))
        .filter((c) => c.expr);
      const points = (Array.isArray(raw.points) ? raw.points : []).slice(0, 8)
        .filter((q) => Number.isFinite(Number(q?.x)) && Number.isFinite(Number(q?.y)))
        .map((q) => ({ x: Number(q.x), y: Number(q.y), label: str(q.label, 30) }));
      if (!curves.length && points.length < 2) return null;
      let xMin = Number(raw.xMin), xMax = Number(raw.xMax);
      if (!Number.isFinite(xMin) || !Number.isFinite(xMax) || xMax - xMin < 1e-6 || Math.abs(xMin) > 1e6 || Math.abs(xMax) > 1e6) {
        const xs = points.map((q) => q.x);
        xMin = xs.length ? Math.min(0, ...xs) : -5;
        xMax = xs.length ? Math.max(...xs) * 1.1 || 5 : 5;
        if (xMax <= xMin) xMax = xMin + 10;
      }
      const caption = str(raw.text, 120);
      return { kind, curves, points, xMin, xMax, xLabel: str(raw.xLabel, 30) || "x", yLabel: str(raw.yLabel, 30) || "y", ...(caption ? { text: caption } : {}) };
    }
    case "parts": {
      const rows = (Array.isArray(raw.rows) ? raw.rows : []).slice(0, 8).map((r) => ({ name: str(r?.name, 40), does: str(r?.does, 110) })).filter((r) => r.name && r.does);
      const title = str(raw.text, 60);
      return rows.length >= 2 ? { kind, rows, ...(title ? { text: title } : {}) } : null;
    }
    case "flow": {
      const scenario = ["cylinder", "airfoil", "venturi", "cavity"].includes(raw.scenario) ? raw.scenario : "cylinder";
      const out = { kind, scenario };
      if (Number.isFinite(Number(raw.re))) out.re = Math.round(Math.min(400, Math.max(1, Number(raw.re))));
      if (["speed", "swirl", "pressure"].includes(raw.view)) out.view = raw.view;
      if (Number.isFinite(Number(raw.angle))) out.angle = Math.round(Math.min(20, Math.max(-20, Number(raw.angle))));
      const caption = str(raw.text, 120);
      if (caption) out.text = caption;
      return out;
    }
    case "scene3d": {
      const parts = (Array.isArray(raw.parts) ? raw.parts : []).slice(0, 20).map(cleanPart).filter(Boolean);
      const caption = str(raw.text, 120);
      return parts.length ? { kind, parts, ...(caption ? { text: caption } : {}) } : null;
    }
    default:
      return null;
  }
}

// Only plain maths gets through to the page's plotter: digits, x, operators, brackets and a
// short list of function names.
const MATH_WORDS = new Set(["x", "sin", "cos", "tan", "sqrt", "abs", "ln", "log", "exp", "pi", "e"]);
export function cleanExpr(raw) {
  const expr = String(raw ?? "").toLowerCase().replace(/\s+/g, "").replace(/[×·]/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/π/g, "pi").replace(/^y=/, "").slice(0, 80);
  if (!expr || !/^[0-9a-z+\-*/^().,]+$/.test(expr)) return "";
  for (const word of expr.match(/[a-z]+/g) || []) if (!MATH_WORDS.has(word)) return "";
  return expr;
}
// Rough check of a hand-placed drawing: are two labels on top of each other, or is a label
// off the board? (Canvas is 100 wide and 60 tall; a letter is about 1.9 wide and 4.5 tall.)
export function sketchProblem(shapes) {
  const boxes = shapes.filter((s) => s.text && (s.type === "pointer" || s.type === "label")).map((s) => {
    const w = Math.max(6, s.text.length * 1.9), h = 4.5;
    return { l: s.x - w / 2, r: s.x + w / 2, t: s.y - h / 2, b: s.y + h / 2 };
  });
  for (const b of boxes) if (b.l < -8 || b.r > 108 || b.t < -2 || b.b > 62) return "a label is off the board";
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j];
    const ox = Math.min(a.r, b.r) - Math.max(a.l, b.l), oy = Math.min(a.b, b.b) - Math.max(a.t, b.t);
    if (ox > 2 && oy > 1.5) return "two labels overlap";
  }
  return "";
}

const PARTS = new Set(["line", "arrow", "ring", "helix", "box", "curve", "ball", "plane", "label"]);
// Keeps a 3D part to known types and numbers inside the -10…10 cube (a little slack allowed).
function cleanPart(raw) {
  if (!raw || typeof raw !== "object" || !PARTS.has(raw.type)) return null;
  const c = (v, fb = 0) => num(v, -12, 12, fb);
  const p = { type: raw.type, x: c(raw.x), y: c(raw.y), z: c(raw.z) };
  for (const k of ["x2", "y2", "z2"]) if (raw[k] !== undefined) p[k] = c(raw[k]);
  if (raw.r !== undefined) p.r = num(raw.r, 0.2, 12, 3);
  for (const k of ["w", "h", "d"]) if (raw[k] !== undefined) p[k] = num(raw[k], 0.2, 24, 4);
  if (["x", "y", "z"].includes(raw.axis)) p.axis = raw.axis;
  if (raw.turns !== undefined) p.turns = Math.round(num(raw.turns, 1, 16, 6));
  if (Array.isArray(raw.points)) p.points = raw.points.slice(0, 14).map((q) => ({ x: c(q?.x), y: c(q?.y), z: c(q?.z) }));
  const text = str(raw.text, 40);
  if (text) p.text = text;
  if (COLORS.has(raw.color) && raw.color !== "ink") p.color = raw.color;
  for (const k of ["arrow", "reverse", "magnet"]) if (raw[k] === true) p[k] = true;
  // A line given as two points instead of an end point.
  if ((p.type === "line" || p.type === "arrow") && p.x2 === undefined && p.y2 === undefined && p.z2 === undefined && p.points?.length >= 2) {
    Object.assign(p, p.points[0], { x2: p.points.at(-1).x, y2: p.points.at(-1).y, z2: p.points.at(-1).z });
    delete p.points;
  }
  if ((p.type === "line" || p.type === "arrow") && [p.x2, p.y2, p.z2].every((v) => v === undefined)) return null;
  if (p.type === "label" && !p.text) return null;
  if (p.type === "curve" && (!p.points || p.points.length < 2)) return null;
  return p;
}

const SHAPES = new Set(["ellipse", "blob", "polygon", "dots", "pointer", "line", "arrow", "curve", "circle", "rect", "coil", "wave", "magnet", "compass", "dot", "cross", "curlarrow", "hand", "battery", "bulb", "resistor", "axes", "label"]);
const COLORS = new Set(["ink", "blue", "red", "green", "orange"]);
const num = (v, lo, hi, fallback) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n * 10) / 10)) : fallback; };

// Keeps a sketch shape to known types and numbers on (or just off) the 100 × 60 canvas.
function cleanShape(raw) {
  if (!raw || typeof raw !== "object" || !SHAPES.has(raw.type)) return null;
  const s = { type: raw.type, x: num(raw.x, -5, 105, 50), y: num(raw.y, -5, 65, 30) };
  if (raw.x2 !== undefined) s.x2 = num(raw.x2, -5, 105, s.x);
  if (raw.y2 !== undefined) s.y2 = num(raw.y2, -5, 65, s.y);
  if (raw.r !== undefined) s.r = num(raw.r, 0.5, 40, 5);
  if (raw.w !== undefined) s.w = num(raw.w, 1, 100, 20);
  if (raw.h !== undefined) s.h = num(raw.h, 1, 60, 10);
  if (raw.angle !== undefined) s.angle = ((num(raw.angle, -720, 720, 0) % 360) + 360) % 360;
  if (raw.turns !== undefined) s.turns = Math.round(num(raw.turns, 1, 16, 6));
  if (Array.isArray(raw.points)) s.points = raw.points.slice(0, 30).map((p) => ({ x: num(p?.x, -5, 105, 50), y: num(p?.y, -5, 65, 30) }));
  const text = str(raw.text, 40);
  if (text) s.text = text;
  if (COLORS.has(raw.color) && raw.color !== "ink") s.color = raw.color;
  for (const k of ["dashed", "arrow", "cw", "fill"]) if (raw[k] === true) s[k] = true;
  if (s.type === "pointer" && (!s.text || s.x2 === undefined || s.y2 === undefined)) return s.text ? { type: "label", x: s.x, y: s.y, text: s.text, ...(s.color ? { color: s.color } : {}) } : null;
  if (["blob", "polygon"].includes(s.type) && (!s.points || s.points.length < 3)) return null;
  if (s.type === "dots" && !s.points?.length) return null;
  if ((s.type === "line" || s.type === "arrow") && s.x2 === undefined && s.y2 === undefined && s.points?.length >= 2) {
    Object.assign(s, s.points[0], { x2: s.points.at(-1).x, y2: s.points.at(-1).y });
    delete s.points;
  }
  if (s.type === "label" && !s.text) return null;
  if (s.type === "curve" && (!s.points || s.points.length < 2)) return null;
  return s;
}

export function cleanSteps(raw, maxSteps) {
  const steps = (Array.isArray(raw) ? raw : []).slice(0, maxSteps).map((s) => {
    const step = {
      say: str(s?.say, 420),
      clear: Boolean(s?.clear),
      board: (Array.isArray(s?.board) ? s.board : []).slice(0, 2).map(cleanItem).filter(Boolean),
    };
    const section = str(s?.section, 48);
    if (section) step.section = section;
    const q = str(s?.check?.question, 240), expect = str(s?.check?.expect, 300);
    if (q && expect) step.check = { question: q, expect };
    return step;
  }).filter((s) => s.say);
  return mergeRedraws(steps);
}

// The teacher sometimes redraws the whole picture each step with one more part, instead of
// using "extend". When a sketch starts with the same shape as the drawing in progress, keep
// only its new shapes and add them to that drawing, so it grows instead of restarting.
function mergeRedraws(steps) {
  let seen = null; // the shapes of the drawing in progress, as JSON
  for (const s of steps) {
    s.board = s.board.filter((b) => {
      if (b.kind !== "sketch") return true;
      const keys = b.shapes.map((x) => JSON.stringify(x));
      if (b.extend && seen) { keys.forEach((k) => seen.add(k)); return true; }
      if (seen && seen.has(keys[0])) {
        b.shapes = b.shapes.filter((_, i) => !seen.has(keys[i]));
        keys.forEach((k) => seen.add(k));
        b.extend = true;
        delete b.text;
        return b.shapes.length > 0;
      }
      seen = new Set(keys);
      return true;
    });
  }
  return steps;
}

// Starts a fresh board page when a new heading appears or the board would get crowded
// (a diagram takes the room of about two lines, a sketch three), so the board never becomes one long scroll.
export function pageBreaks(steps) {
  let used = 0, drawing = false; // drawing: there's a sketch on this page that can be added to
  steps.forEach((s, i) => {
    const title = s.board.some((b) => b.kind === "title");
    // "extend" only works when the page already has a drawing; otherwise it starts one.
    for (const b of s.board) if (b.kind === "sketch" && b.extend && (!drawing || title || i === 0)) delete b.extend;
    const room = s.board.reduce((n, b) => n + (b.kind === "sketch" && b.extend ? 0 : b.kind === "sketch" || b.kind === "scene3d" || b.kind === "flow" || b.kind === "graph" ? 3 : b.kind === "diagram" || b.kind === "compare" || b.kind === "parts" ? 2 : 1), 0);
    // While a drawing is on the page, steps that only add words or parts never wipe it:
    // their words replace the earlier words instead ("swap").
    const light = s.board.every((b) => ["text", "bullets", "formula", "note", "analogy"].includes(b.kind) || (b.kind === "sketch" && b.extend));
    const full = used + room > 4;
    s.clear = i === 0 || title || (full && !(drawing && light));
    if (!s.clear && full) s.swap = true; else delete s.swap;
    used = s.clear ? room : s.swap ? 3 + room : used + room;
    if (s.clear) drawing = false;
    if (s.board.some((b) => b.kind === "sketch")) drawing = true;
  });
  return steps;
}

export function parseLesson(data) {
  if (!data || typeof data !== "object") throw new Error("Empty reply");
  const steps = pageBreaks(cleanSteps(data.steps, 24));
  if (steps.length < 4) throw new Error("Not enough steps");
  const cards = (Array.isArray(data.cards) ? data.cards : [])
    .map((c) => ({ front: str(c?.front, 120), back: str(c?.back, 200) }))
    .filter((c) => c.front && c.back).slice(0, 12);
  const quiz = (Array.isArray(data.quiz) ? data.quiz : [])
    .filter((q) => q && Array.isArray(q.options) && q.options.length === 4 && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4)
    .map((q) => ({ question: str(q.question, 240), options: q.options.map((o) => str(o, 120)), answer: q.answer, explanation: str(q.explanation, 300) }))
    .slice(0, 6);
  if (cards.length < 4) throw new Error("Not enough flashcards"); // the games need at least 4
  // The first step always starts a section, so the outline has somewhere to begin.
  if (!steps[0].section && steps.some((s) => s.section)) steps[0].section = "Introduction";
  // A check belongs at the end of its section, after the idea has been taught.
  for (let i = 0; i < steps.length; i++) {
    if (!steps[i].check) continue;
    let last = i;
    while (last + 1 < steps.length && !steps[last + 1].section) last++;
    if (last !== i && !steps[last].check) { steps[last].check = steps[i].check; delete steps[i].check; }
  }
  // At most 5 checks, never on the very first steps.
  let checks = 0;
  steps.forEach((s, i) => { if (s.check && (i < 2 || ++checks > 5)) delete s.check; });
  const takeaways = list(data.takeaways, 4, 200);
  return { title: str(data.title, 80) || "Lesson", steps, takeaways, cards, quiz, subject: str(data.subject, 40) };
}

// ---------- Calling Claude ----------

async function askClaude(headers, body, toolName, parse, { model = MODEL, attempts = ATTEMPTS, cost = costMicro, timeoutMs = 0, force = true } = {}) {
  let spent = 0;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const response = await fetch(`${API}/v1/messages`, {
      method: "POST", headers,
      // Some models don't allow forcing a tool; the prompt already tells them to use it.
      body: JSON.stringify({ model, ...body, tool_choice: force ? { type: "tool", name: toolName } : { type: "auto" } }),
      ...(timeoutMs ? { signal: AbortSignal.timeout(timeoutMs) } : {}),
    }).catch((err) => { console.error("Anthropic request failed", model, err.message); return null; });
    if (!response) break;
    if (!response.ok) {
      console.error("Anthropic API error", response.status, (await response.text()).slice(0, 300));
      if (response.status < 500) break;
      continue;
    }
    const data = await response.json();
    spent += cost(data.usage?.input_tokens || 0, data.usage?.output_tokens || 0);
    try {
      const tool = (data.content || []).find((b) => b.type === "tool_use" && b.name === toolName);
      if (!tool) throw new Error("No tool call");
      return { result: parse(tool.input), spent };
    } catch (err) {
      console.error(`Lesson attempt ${attempt}: unusable reply (stop: ${data.stop_reason})`, err.message);
    }
  }
  return { result: null, spent };
}

const LIMIT_MESSAGES = {
  person: (who) => who.signedIn
    ? `You've used all ${who.limit} AI study sets and lessons for today. You get more at midnight.`
    : `You've used all ${who.limit} AI study sets and lessons for today. Sign in to get ${LIMITS.perAccount} a day.`,
  minute: () => "Lots of lessons are being made from your network right now. Wait a minute and try again.",
  network: () => "Your network has made a lot of AI lessons today. Try again tomorrow.",
  site: () => "Cram Arcade has taught a lot of lessons today. Try again tomorrow.",
  budget: () => "Cram Arcade has taught a lot of lessons today. Try again tomorrow.",
};
const QUESTION_MESSAGES = {
  person: (who) => `You've asked all ${who.limit} questions for today. You can ask more tomorrow${who.signedIn ? "" : `, or sign in to ask ${LIMITS.questionsPerAccount} a day`}.`,
  minute: () => "Lots of questions are coming from your network right now. Wait a minute and ask again.",
  network: () => "Your network has asked a lot of questions today. Try again tomorrow.",
  site: () => "The teacher has answered a lot of questions today. Try again tomorrow.",
  budget: () => "The teacher has answered a lot of questions today. Try again tomorrow.",
};

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST." });
  if (!originAllowed(req)) return res.status(403).json({ error: "Lessons can only be started from Cram Arcade." });
  if (needsAccount(req, res)) return;
  if (!AI_ENABLED) return res.status(503).json({ error: "AI lessons are paused right now." });
  if (!process.env.ANTHROPIC_API_KEY) return res.status(500).json({ error: "The server is missing its API key." });

  const session = readSession(req);
  const who = whoIs(session, req.body?.device, await planOf(session));
  const ip = clientIp(req);
  const headers = { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" };
  const action = req.body?.action;

  // ---- A question during the lesson ----
  if (action === "ask") {
    const question = str(req.body?.question, MAX_QUESTION);
    const context = String(req.body?.lesson || "").slice(0, MAX_CONTEXT);
    if (!question) return res.status(400).json({ error: "Type or say your question first." });
    const qWho = questionsWho(who);
    const worst = costMicro((Math.ceil((context.length + question.length) / 3) + PROMPT_TOKENS) * ATTEMPTS, ANSWER_OUTPUT_TOKENS * ATTEMPTS);
    const r = await reserve(qWho, ip, worst, QUESTIONS).catch((err) => { console.error(err); return { reason: "site" }; });
    if (!r.ticket) return res.status(429).json({ error: QUESTION_MESSAGES[r.reason](qWho) });
    let out = { result: null, spent: 0 };
    const parseAnswer = (input) => {
      const steps = pageBreaks(cleanSteps(input?.steps, 5));
      if (!steps.length) throw new Error("No steps");
      return steps;
    };
    try {
      {
        out = await askClaude(headers, {
          max_tokens: ANSWER_OUTPUT_TOKENS,
          messages: [{ role: "user", content: answerPrompt(question, context) }],
          tools: [ANSWER_TOOL],
        }, "answer", parseAnswer);
      }
    } catch (err) { console.error(err); }
    await settle(r.ticket, out.spent, { gotSet: Boolean(out.result) });
    if (out.result) { count("ai_question"); seen(session?.sub); }
    const u = await usageFor(qWho).catch(() => null);
    if (!out.result) return res.status(502).json({ error: "The teacher couldn't answer that one. Try asking it a different way. (It didn't count.)" });
    return res.status(200).json({ steps: out.result, questionsLeft: u?.left ?? null });
  }

  // ---- Grading an understanding check (counts as one question) ----
  if (action === "check") {
    const question = str(req.body?.question, 240), expect = str(req.body?.expect, 300);
    const response = str(req.body?.response, MAX_QUESTION);
    const context = String(req.body?.lesson || "").slice(0, MAX_CONTEXT);
    const upcoming = str(req.body?.upcoming, 1800);
    const allowFollowup = req.body?.followup !== false;
    if (!question || !expect) return res.status(400).json({ error: "That check is missing its question." });
    if (!response) return res.status(400).json({ error: "Type or say your answer first." });
    const qWho = questionsWho(who);
    const worst = costMicro((Math.ceil((context.length + response.length + upcoming.length) / 3) + PROMPT_TOKENS) * ATTEMPTS, CHECK_OUTPUT_TOKENS * ATTEMPTS);
    const r = await reserve(qWho, ip, worst, QUESTIONS).catch((err) => { console.error(err); return { reason: "site" }; });
    if (!r.ticket) return res.status(429).json({ error: QUESTION_MESSAGES[r.reason](qWho), outOfQuestions: true });
    let out = { result: null, spent: 0 };
    const parseGrade = (input) => {
      const verdict = ["got_it", "partly", "not_yet"].includes(input?.verdict) ? input.verdict : null;
      const feedback = str(input?.feedback, 400);
      if (!verdict || !feedback) throw new Error("Bad grade");
      const review = verdict === "got_it" ? "" : str(input?.review, 60);
      const steps = verdict === "got_it" ? [] : pageBreaks(cleanSteps(input?.steps, 3));
      // The second explanation always puts something on the board, never a blank page.
      if (steps.length && !steps.some((st) => st.board.length)) steps[0].board.push({ kind: "title", text: review || "Another way to see it" }, { kind: "text", text: steps[0].say.slice(0, 180) });
      const fq = str(input?.followup?.question, 240), fe = str(input?.followup?.expect, 300);
      // The teacher always asks again after a second explanation; if it didn't write a new question, the original is asked again.
      const followup = verdict !== "got_it" && allowFollowup && steps.length ? (fq && fe ? { question: fq, expect: fe } : { question: `Now that you've seen it another way: ${question}`.slice(0, 240), expect }) : null;
      // A rewritten next section: no checks or section names of its own (the lesson keeps its own).
      const next = upcoming ? pageBreaks(cleanSteps(input?.next, 3)).map(({ check, section, ...st }) => st) : [];
      return { verdict, feedback, review, steps, ...(followup ? { followup } : {}), ...(next.length ? { next } : {}) };
    };
    try {
      out = await askClaude(headers, {
        max_tokens: CHECK_OUTPUT_TOKENS,
        messages: [{ role: "user", content: gradePrompt(question, expect, response, context, upcoming, allowFollowup) }],
        // When there's a planned next section, the teacher has to decide about it (an empty list keeps the plan).
        tools: [{ ...GRADE_TOOL, input_schema: { ...GRADE_TOOL.input_schema, required: [...GRADE_TOOL.input_schema.required, ...(upcoming ? ["next"] : [])] } }],
      }, "grade", parseGrade);
    } catch (err) { console.error(err); }
    await settle(r.ticket, out.spent, { gotSet: Boolean(out.result) });
    if (out.result) { count("ai_question"); seen(session?.sub); }
    const u = await usageFor(qWho).catch(() => null);
    if (!out.result) return res.status(502).json({ error: "The teacher couldn't check that answer. Try again, or skip it. (It didn't count.)" });
    return res.status(200).json({ ...out.result, questionsLeft: u?.left ?? null });
  }

  // ---- Start a lesson ----
  if (action !== "start") return res.status(400).json({ error: "Unknown action." });
  const text = String(req.body?.text || "").trim();
  let blocks;
  try {
    blocks = fileBlocks(req.body?.files);
  } catch (err) {
    if (err instanceof UserError) return res.status(400).json({ error: err.message });
    throw err;
  }
  if (!text && !blocks.length) return res.status(400).json({ error: "Type or say a topic, paste notes or attach a file first." });
  if (text.length > MAX_INPUT) return res.status(400).json({ error: `That's too long. Keep it under ${MAX_INPUT} characters.` });

  const worstInput = (blocks.length ? MAX_FILE_TOKENS : 0) + Math.ceil(text.length / 2) + PROMPT_TOKENS;
  const r = await reserve(who, ip, lessonCostMicro(worstInput, LESSON_OUTPUT_TOKENS) + costMicro(worstInput, LESSON_OUTPUT_TOKENS)).catch((err) => { console.error(err); return { reason: "site" }; });
  if (!r.ticket) {
    const u = await usageFor(who).catch(() => null);
    return res.status(429).json({ error: LIMIT_MESSAGES[r.reason](who), ...(u || {}) });
  }

  const prefs = cleanPrefs(req.body?.prefs);
  const subjects = subjectChoices(req.body?.subjects);
  const chosen = pickedSubject(req.body?.subject);
  const messages = [{ role: "user", content: [...blocks, { type: "text", text: lessonPrompt(text, blocks.length, prefs, str(req.body?.knows, 600), req.body?.grade) }] }];
  let out = { result: null, spent: 0 };
  let setsUsed = 1;
  let provider = "claude";
  try {
    if (blocks.length) {
      // Measure the files first (free), like study sets: long files cost more.
      const check = await fetch(`${API}/v1/messages/count_tokens`, { method: "POST", headers, body: JSON.stringify({ model: MODEL, messages }) });
      const tokens = check.ok ? (await check.json()).input_tokens : null;
      if (!tokens || tokens > MAX_FILE_TOKENS) {
        await settle(r.ticket, 0, { gotSet: false });
        return res.status(400).json({ error: tokens ? `That file is too long (about ${Math.round(tokens / 2500)} pages). Upload one chapter or a few pages at a time.` : "Couldn't read that file. Try again, or save it as a PDF." });
      }
      setsUsed = setsForMaterial(tokens - PROMPT_TOKENS);
      if (!(await chargeExtra(r.ticket, who, setsUsed - 1))) {
        await settle(r.ticket, 0, { gotSet: false });
        const u = await usageFor(who).catch(() => null);
        return res.status(429).json({ error: `That file is big, so a lesson on it uses ${setsUsed} of your AI sets, but you have ${u ? u.left : "fewer"} left today. Upload a shorter part, or try again tomorrow.`, ...(u || {}) });
      }
    }
    // One try with the strong model (given up on after 85 s), then the quick model as a backup.
    const body = { max_tokens: LESSON_OUTPUT_TOKENS, messages, tools: [{ ...LESSON_TOOL, input_schema: { ...LESSON_TOOL.input_schema, properties: { ...LESSON_TOOL.input_schema.properties, subject: { type: "string", enum: subjects } } } }] };
    if (LESSON_MODEL !== MODEL) {
      out = await askClaude(headers, body, "lesson", parseLesson, { model: LESSON_MODEL, attempts: 1, cost: lessonCostMicro, timeoutMs: 85_000, force: false });
      if (out.result) provider = LESSON_MODEL;
    }
    if (!out.result) {
      const backup = await askClaude(headers, body, "lesson", parseLesson, { attempts: LESSON_MODEL === MODEL ? ATTEMPTS : 1 });
      out = { result: backup.result, spent: out.spent + backup.spent };
    }
  } catch (err) {
    console.error(err);
  }
  await settle(r.ticket, out.spent, { gotSet: Boolean(out.result) });
  if (out.result) {
    count("ai_lesson"); seen(session?.sub); studied(session?.sub);
    // Filed under the student's choice, or the AI's pick from their list (nothing if it said "Other").
    out.result.subject = chosen || (subjects.includes(out.result.subject) && out.result.subject !== "Other" ? out.result.subject : "");
  }
  console.log("AI lesson", { ok: Boolean(out.result), provider, steps: out.result?.steps.length, cost_usd: out.spent / 1_000_000, files: blocks.length, signedIn: who.signedIn });
  const u = await usageFor(who).catch(() => null);
  if (!out.result) return res.status(502).json({ error: "Couldn't make a lesson from that. Try again, or reword it. (This one didn't count toward your limit.)", ...(u || {}) });
  return res.status(200).json({ ...out.result, ...(u || {}), setsUsed, provider });
}
