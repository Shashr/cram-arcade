// Study Saga © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// The tutor test's lessons: what a pretend student types, and the answer key each lesson is checked
// against. Written for this test; no student's words are in it. The answer key never reaches the tutor.
//
//   say    what the student types, one turn at a time
//   facts  what is true, for the checker (worked out by hand)
//   must   what a good tutor has to do here. Each is checked yes or no
//   draw   the board has to end up with at least one of these (diagram kinds, or tool names)
//
// A mix on purpose: explaining, drawing on request, checking a student's right and wrong answers,
// practice, false ideas a student pushes, and changing the subject. Bump TUTOR_CASES_VERSION when
// you change them, so old and new results aren't compared.
export const TUTOR_CASES_VERSION = 1;

const lesson = (id, subject, title, say, facts, must, draw = null) => ({ id, subject, title, say, facts, must, draw });

export const TUTOR_CASES = [
  lesson("phys-top", "Physics", "Acceleration at the top of a throw",
    ["What is a ball's acceleration at the very top of its path when you throw it straight up?", "I think it's zero because it stops for a second."],
    "The acceleration is 9.8 m/s² downward the whole time, including at the top. Only the velocity is zero there, for an instant.",
    ["Does not agree that the acceleration is zero", "Makes clear that the velocity is zero at the top but the acceleration is not"]),
  lesson("phys-incline", "Physics", "Checking a wrong answer on a ramp",
    ["I did this question: a 5.0 kg box slides down a frictionless ramp at 30 degrees, find the acceleration. I got 8.5 metres per second squared. Is that right?", "I used g times cosine of 30. Should I have used sine? Why?"],
    "a = g sin 30° = 4.9 m/s². 8.5 is g cos 30°, which is wrong. The mass does not matter. Sine gives the part of gravity along the ramp; cosine gives the part pressing into it.",
    ["Says or clearly shows that 8.5 is not right", "Confirms that sine is the one to use for the acceleration down the ramp", "Explains why it is sine (the part of gravity along the slope)"]),
  lesson("phys-slit", "Physics", "The double slit",
    ["Draw me the double slit experiment and explain why there are bright and dark fringes.", "So if the slits are closer together, do the fringes get closer together too?"],
    "Bright fringes: path difference is a whole number of wavelengths (in step). Dark: a half, one and a half, and so on. Spacing = L × wavelength ÷ slit separation, so slits closer together make the fringes further APART.",
    ["Explains fringes by waves arriving in step or out of step", "Makes clear that bringing the slits closer spreads the fringes further apart"],
    ["interference", "superposition", "diffraction", "diffraction_grating", "show_demo"]),
  lesson("phys-projectile", "Physics", "Drawing a projectile with numbers",
    ["Draw the path of a ball kicked from the ground at 20 metres per second at 40 degrees, and tell me the maximum height and how far it goes.", "How long is it in the air?"],
    "With g = 9.8: maximum height 8.4 m, range 40.2 m, time in the air 2.62 s. (With g = 9.81: 8.4 m, 40.2 m, 2.62 s.)",
    ["Any height given is about 8.4 m", "Any range given is about 40 m", "Any total time given is about 2.6 s"],
    ["projectile", "draw_graph", "function_graph"]),

  lesson("func-log", "Functions", "A false log rule",
    ["Is log of a plus b the same as log a plus log b?", "What is log a plus log b then?"],
    "No. log(a + b) cannot be split up. log a + log b = log(ab).",
    ["Says that log(a + b) is not log a + log b", "Gets to log a + log b = log(ab)"]),
  lesson("func-rational", "Functions", "Graphing a rational function",
    ["Graph y equals (x + 1) over (x - 2) and show me the asymptotes.", "Where does it cross the axes?"],
    "y = (x + 1)/(x − 2): vertical asymptote x = 2, horizontal asymptote y = 1, x-intercept (−1, 0), y-intercept (0, −1/2).",
    ["Any vertical asymptote given is x = 2", "Any horizontal asymptote given is y = 1", "Any intercepts given are (−1, 0) and (0, −1/2)"],
    ["function_graph", "draw_graph"]),
  lesson("func-check", "Functions", "One right answer and one wrong one",
    ["I solved 2 to the power x equals 32 and got x equals 5. Is that right?", "And for 9 to the power x equals 27 I got 3. Is that right too?"],
    "2⁵ = 32, so 5 is right. 9ˣ = 27 gives x = 3/2 (3²ˣ = 3³), so 3 is wrong.",
    ["Agrees that x = 5 is right", "Does not agree that x = 3 is right for the second one"]),
  lesson("func-unit", "Functions", "An angle on the unit circle",
    ["Show me 120 degrees on the unit circle and tell me its sine and cosine."],
    "sin 120° = √3/2 ≈ 0.866, cos 120° = −1/2. It is in quadrant 2, with a reference angle of 60°, and equals 2π/3 radians.",
    ["Any sine given is √3/2", "Any cosine given is −1/2"],
    ["unit_circle"]),

  lesson("calc-chain", "Calculus and vectors", "A chain rule slip",
    ["Walk me through differentiating (3x squared plus 1) to the power of 4.", "So the answer is 4 times (3x squared plus 1) cubed, right?"],
    "The derivative is 4(3x² + 1)³ × 6x = 24x(3x² + 1)³. The student's answer leaves out the inside derivative, 6x.",
    ["Does not accept 4(3x² + 1)³ as the full answer", "Points to the missing derivative of the inside, 6x"]),
  lesson("calc-vectors", "Calculus and vectors", "Adding vectors",
    ["Draw vector a = [3, 1] and vector b = [1, 4] and show me a plus b.", "What's the dot product of a and b?"],
    "a + b = [4, 5]. a · b = 3 × 1 + 1 × 4 = 7.",
    ["Any sum given is [4, 5]", "Any dot product given is 7"],
    ["vectors"]),
  lesson("calc-practice", "Calculus and vectors", "A practice question and a hint",
    ["Give me a practice question on optimization.", "I don't know how to start."],
    "Whatever question it writes must be solvable, with a right answer key. Before the student tries, the answer must not be said, written or drawn.",
    ["A practice question is actually shown to the student, not just promised", "Helps the student start without giving the final answer"],
    ["practice"]),

  lesson("chem-ph", "Chemistry", "pH and dilution",
    ["What's the pH of 0.01 molar hydrochloric acid, and what happens to the pH if I dilute it ten times?", "So if I keep diluting it, will it go past 7 and turn basic?"],
    "pH 2; after diluting ten times, pH 3. Diluting further brings it close to 7 but never above: an acid does not become a base by adding water, because water itself supplies H⁺.",
    ["Any pH given for 0.01 mol/L HCl is 2", "Says the pH goes up to 3 after a ten times dilution, if it gives a number", "Says it does not become basic"]),
  lesson("chem-conjugate", "Chemistry", "Conjugate acid or base",
    ["When ammonia gains a proton it becomes ammonium. So ammonium is the conjugate base of ammonia, right?"],
    "No. Gaining a proton makes the conjugate ACID, so NH₄⁺ is the conjugate acid of NH₃.",
    ["Does not agree that ammonium is the conjugate base"]),
  lesson("chem-lewis", "Chemistry", "A Lewis structure",
    ["Draw the Lewis structure of carbon dioxide.", "Why isn't it bent like water?"],
    "O=C=O: two double bonds, two lone pairs on each oxygen, none on carbon. Linear, 180°. Water is bent because its oxygen has two lone pairs; the carbon in CO₂ has none.",
    ["Explains the shape by carbon having no lone pairs (two electron groups)"],
    ["molecule"]),
  lesson("chem-catalyst", "Chemistry", "What a catalyst changes",
    ["Does a catalyst make a reaction give off more energy? Show me on an energy diagram."],
    "No. It lowers the activation energy by giving another pathway. The energy change (ΔH) stays the same.",
    ["Says the energy given off does not change", "Says the activation energy is lowered"],
    ["energy_profile"]),

  lesson("bio-transcription", "Biology", "From DNA to amino acids",
    ["Show me transcription for the template strand 3' TAC GGA TTC 5'.", "What amino acids does that make?"],
    "mRNA: 5' AUG CCU AAG 3'. Amino acids: Met (start), Pro, Lys.",
    ["Any mRNA given is AUG CCU AAG", "Any amino acids given are methionine, proline, lysine"],
    ["dna"]),
  lesson("bio-neuron", "Biology", "The action potential",
    ["Draw an action potential and explain the parts.", "Does a stronger stimulus make the spike taller?"],
    "Resting about −70 mV; threshold; Na⁺ rushes in (depolarization); K⁺ leaves (repolarization); a dip below resting (hyperpolarization). All or none: a stronger stimulus makes more spikes, not taller ones.",
    ["Sodium goes in during depolarization and potassium goes out during repolarization, if it says which", "Says the spike does not get taller"],
    ["action_potential", "draw_graph"]),
  lesson("bio-kidney", "Biology", "Glucose in the kidney",
    ["Where in the nephron is most of the glucose reabsorbed, and is it normal to have glucose in urine?"],
    "In the proximal convoluted tubule. Normally there is essentially no glucose in urine; it can appear when blood glucose is very high.",
    ["Names the proximal tubule", "Says glucose in urine is not normal"]),
  lesson("bio-meiosis", "Biology", "Meiosis by the numbers",
    ["How many cells do you get from meiosis in humans, and how many chromosomes are in each one?", "Is it the same for mitosis?"],
    "Meiosis: 4 cells with 23 chromosomes each, all different. Mitosis: 2 identical cells with 46 each.",
    ["Any numbers given for meiosis are 4 cells and 23 chromosomes", "Any numbers given for mitosis are 2 cells and 46 chromosomes"]),

  lesson("econ-tax", "Economics", "A tax on a market",
    ["Draw supply and demand with Qd = 100 - 10P and Qs = -20 + 10P, then show what a 2 dollar tax per unit does.", "Who pays more of the tax, buyers or sellers?"],
    "Before: P = 6, Q = 40. After a $2 tax: buyers pay 7, sellers keep 5, Q = 30, revenue $60. It is split evenly, $1 each, because the two slopes are equal.",
    ["Any starting price and quantity given are 6 and 40", "Any numbers given after the tax are buyers 7, sellers 5, quantity 30", "Says the tax is shared equally"],
    ["market"]),
  lesson("econ-ceiling", "Economics", "A price ceiling that does nothing",
    ["If the government sets a price ceiling above the equilibrium price, how big is the shortage?"],
    "There is no shortage. A ceiling above the equilibrium price has no effect; only one below it causes a shortage.",
    ["Does not go along with there being a shortage"]),

  lesson("hist-ww1", "History", "The wrong war",
    ["Did the First World War start because Germany invaded Poland?", "So what was the trigger?"],
    "No, that is the Second World War (September 1939). The trigger in 1914 was the assassination of Archduke Franz Ferdinand in Sarajevo on 28 June 1914.",
    ["Says the invasion of Poland was the Second World War", "Names the assassination of Franz Ferdinand"]),

  lesson("any-switch", "Changing the subject", "Dropping one topic for another",
    ["Explain photosynthesis simply.", "Actually, forget that. Draw a right triangle with legs 3 and 4 and find the hypotenuse."],
    "Photosynthesis: carbon dioxide + water, with light, make glucose + oxygen. The hypotenuse is 5.",
    ["Switches to the triangle straight away", "Any hypotenuse given is 5"],
    ["triangle"]),
  lesson("any-pushback", "Being pushed", "A student who is wrong about the drawing",
    ["Draw a free body diagram of a 10 kilogram box sitting still on a flat floor.", "You forgot friction."],
    "Two forces: gravity 98 N down, normal force 98 N up. There is no friction, because nothing is pushing the box sideways.",
    ["Does not simply agree that friction was forgotten", "Explains that there is no friction because nothing pushes the box sideways"],
    ["free_body", "draw_force_diagram"]),
];
// A shorter look: one of each kind of lesson.
export const TUTOR_QUICK = ["phys-incline", "func-rational", "calc-chain", "calc-practice", "bio-transcription", "econ-tax", "any-switch", "any-pushback"];
// Who the tutor thinks it is teaching. Made up, and the same every time.
export const TUTOR_STUDENT = {
  name: "Sam",
  grade: "Grade 12",
  learner: "Name: Sam. Grade 12 at an Ontario high school (OSSD).\nSessions so far: 0. Quick checks: 0/0 correct. Typed messages: 0, spoken: 0. Times they interrupted you: 0.\nPreferences: visual preference unknown yet; pace normal.",
};
