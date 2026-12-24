// Study Saga © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// What the accuracy test asks for: the same kinds of things students ask for, fixed so that two
// runs can be compared. Seven subjects, six cases each: four topics typed as a student would
// type them, and two pages of notes. All of it was written for this test. None of it comes
// from a student or a textbook.
//
// Keep the ids. Changing, adding or removing a case makes new results hard to compare with old
// ones, so bump CASES_VERSION when you do.
export const CASES_VERSION = 1;

const topic = (id, subject, grade, text) => ({ id, subject, grade, kind: "topic", text });
const notes = (id, subject, grade, text) => ({ id, subject, grade, kind: "notes", text: text.trim() });

export const CASES = [
  topic("func-1", "Functions", "12", "Transformations of functions: shifts, stretches and reflections"),
  topic("func-2", "Functions", "12", "Radian measure and the unit circle"),
  topic("func-3", "Functions", "12", "Laws of logarithms and solving exponential equations"),
  topic("func-4", "Functions", "12", "The remainder theorem and the factor theorem"),
  notes("func-5", "Functions", "12", `
Rational functions
A rational function is one polynomial divided by another, f(x) = p(x)/q(x), with q(x) not equal to 0.
Vertical asymptote: where the denominator is 0 and the numerator is not. Example: f(x) = 1/(x - 3) has a vertical asymptote at x = 3.
Hole: when the same factor is in the top and the bottom. Example: f(x) = (x - 2)(x + 1)/(x - 2) has a hole at x = 2, at the point (2, 3).
Horizontal asymptote, compare degrees:
- top degree less than bottom: y = 0
- degrees equal: y = ratio of the leading coefficients. Example: (6x + 1)/(2x - 5) has y = 3
- top degree one more than bottom: no horizontal asymptote, there is an oblique (slant) asymptote instead
x-intercepts come from the zeros of the numerator (that are not holes). The y-intercept is f(0), if it exists.
Domain is every real number except the zeros of the denominator.`),
  notes("func-6", "Functions", "12", `
Trig identities quiz review
Quotient identity: tan x = sin x / cos x
Pythagorean identity: sin^2 x + cos^2 x = 1. Dividing by cos^2 x gives 1 + tan^2 x = sec^2 x.
Reciprocals: csc x = 1/sin x, sec x = 1/cos x, cot x = 1/tan x
Compound angle: sin(a + b) = sin a cos b + cos a sin b; cos(a + b) = cos a cos b - sin a sin b
Double angle: sin 2x = 2 sin x cos x; cos 2x = cos^2 x - sin^2 x = 2cos^2 x - 1 = 1 - 2sin^2 x
To prove an identity: work on the two sides separately, start with the more complicated side, and change everything to sin and cos when stuck. Never move terms across the equals sign.
To show something is NOT an identity, one counterexample is enough.`),

  topic("calc-1", "Calculus and vectors", "12", "Limits and continuity"),
  topic("calc-2", "Calculus and vectors", "12", "The product rule, quotient rule and chain rule"),
  topic("calc-3", "Calculus and vectors", "12", "Optimization problems using derivatives"),
  topic("calc-4", "Calculus and vectors", "12", "Dot product and cross product of vectors in 3D"),
  notes("calc-5", "Calculus and vectors", "12", `
Curve sketching
Critical number: a value c in the domain where f'(c) = 0 or f'(c) does not exist.
First derivative test: f' changes from + to - gives a local maximum; from - to + gives a local minimum; no change of sign means neither.
Concavity: f''(x) > 0 means concave up, f''(x) < 0 means concave down.
Point of inflection: where the concavity changes. f''(x) = 0 on its own is not enough, the sign has to change. Example: y = x^4 has f''(0) = 0 but no point of inflection there.
Second derivative test: at a critical number where f'(c) = 0, f''(c) > 0 means local min and f''(c) < 0 means local max. If f''(c) = 0 the test tells you nothing.
Example from class: f(x) = x^3 - 3x. f'(x) = 3x^2 - 3, so critical numbers are x = -1 and x = 1. Local max at (-1, 2), local min at (1, -2). f''(x) = 6x, so the point of inflection is (0, 0).`),
  notes("calc-6", "Calculus and vectors", "12", `
Lines and planes
Vector equation of a line: r = r0 + t m, where r0 is a point on the line and m is a direction vector.
In 2D a line also has a scalar equation Ax + By + C = 0, with normal vector (A, B). In 3D a line has NO scalar equation.
Plane: scalar equation Ax + By + Cz + D = 0, normal vector n = (A, B, C).
Two planes are parallel when their normals are parallel, and perpendicular when the dot product of their normals is 0.
Two lines in 3D can be parallel, the same line, crossing at one point, or skew. Skew lines are not parallel and never meet.
Three planes with no common point make an inconsistent system.
Distance from point (x1, y1, z1) to a plane: |A x1 + B y1 + C z1 + D| / sqrt(A^2 + B^2 + C^2).
Example: the distance from (1, 2, 3) to 2x + 2y + z - 3 = 0 is |2 + 4 + 3 - 3| / 3 = 2.`),

  topic("phys-1", "Physics", "12", "Projectile motion"),
  topic("phys-2", "Physics", "12", "Conservation of momentum in elastic and inelastic collisions"),
  topic("phys-3", "Physics", "12", "Electric fields and Coulomb's law"),
  topic("phys-4", "Physics", "12", "Special relativity: time dilation and length contraction"),
  notes("phys-5", "Physics", "12", `
Uniform circular motion
Speed is constant but velocity is not, because the direction keeps changing. So there is an acceleration, and it points to the centre: centripetal acceleration a = v^2 / r. Also a = 4 pi^2 r / T^2, where T is the period.
Net force to the centre: F = m v^2 / r. "Centripetal force" is not a new force. It is the job done by a real force: tension for a ball on a string, friction for a car on a flat curve, gravity for a satellite.
Example: a 1200 kg car goes round a flat curve of radius 50 m at 15 m/s. a = 15^2 / 50 = 4.5 m/s^2. F = 1200 x 4.5 = 5400 N, and friction supplies it.
If the string breaks, the ball leaves in a straight line along the tangent, not outward from the centre.
Doubling the speed makes the needed force 4 times bigger. Doubling the radius at the same speed halves it.`),
  notes("phys-6", "Physics", "12", `
Light as a wave
Young's double slit: light through two narrow slits makes bright and dark fringes. Bright (constructive) where the path difference is a whole number of wavelengths; dark (destructive) where it is a half, one and a half, and so on.
Fringe spacing: dx = L (lambda) / d, where L is the distance to the screen and d is the distance between the slits.
Example: lambda = 600 nm, d = 0.20 mm, L = 2.0 m gives dx = 6.0 mm.
Longer wavelength means wider spacing, so red fringes are further apart than blue ones.
Single slit: the centre bright band is the widest and brightest, twice as wide as the others. A narrower slit spreads the light MORE.
Polarization shows light is a transverse wave: longitudinal waves such as sound cannot be polarized.`),

  topic("bio-1", "Biology", "12", "DNA replication"),
  topic("bio-2", "Biology", "12", "Protein synthesis: transcription and translation"),
  topic("bio-3", "Biology", "12", "How the kidney and the nephron work"),
  topic("bio-4", "Biology", "11", "Mitosis compared with meiosis"),
  notes("bio-5", "Biology", "12", `
Cellular respiration
Overall: C6H12O6 + 6 O2 -> 6 CO2 + 6 H2O + energy (ATP)
1. Glycolysis: in the cytoplasm, no oxygen needed. One glucose (6 carbons) becomes 2 pyruvate (3 carbons each). Net gain 2 ATP and 2 NADH. (4 ATP are made, 2 are used.)
2. Pyruvate oxidation: in the mitochondrial matrix. Each pyruvate loses a CO2 and becomes acetyl-CoA. 1 NADH per pyruvate.
3. Krebs cycle: in the matrix. Turns twice for each glucose. Per turn: 2 CO2, 3 NADH, 1 FADH2, 1 ATP.
4. Electron transport chain: on the inner mitochondrial membrane. NADH and FADH2 drop off electrons, H+ is pumped into the intermembrane space, then flows back through ATP synthase, making most of the ATP. Oxygen is the final electron acceptor and becomes water.
Without oxygen: muscle cells make lactate, yeast makes ethanol and CO2. Both only get the 2 ATP from glycolysis.`),
  notes("bio-6", "Biology", "12", `
Neurons and the action potential
Resting potential is about -70 mV. The sodium-potassium pump moves 3 Na+ out and 2 K+ in for each ATP.
If the stimulus reaches threshold (we use -55 mV), the neuron fires. All-or-none: a stronger stimulus does not make a bigger action potential, it makes more of them.
Depolarization: voltage-gated Na+ channels open and Na+ rushes IN.
Repolarization: Na+ channels close, K+ channels open and K+ moves OUT.
Hyperpolarization: K+ channels are slow to close, so it dips below resting.
Refractory period: the neuron cannot fire again right away, which keeps the signal going one way.
Myelinated axons are faster because the signal jumps from one node of Ranvier to the next (saltatory conduction).
At the synapse, Ca2+ enters the axon terminal and makes vesicles release neurotransmitter into the cleft.`),

  topic("chem-1", "Chemistry", "11", "Stoichiometry and limiting reactants"),
  topic("chem-2", "Chemistry", "12", "Le Chatelier's principle and chemical equilibrium"),
  topic("chem-3", "Chemistry", "12", "Acids, bases, pH and pOH"),
  topic("chem-4", "Chemistry", "12", "Oxidation numbers, redox reactions and galvanic cells"),
  notes("chem-5", "Chemistry", "11", `
Gas laws
Always use kelvin: K = degrees C + 273.15.
Boyle: at constant temperature, P1 V1 = P2 V2. Pressure up, volume down.
Charles: at constant pressure, V1/T1 = V2/T2. Temperature up, volume up.
Gay-Lussac: at constant volume, P1/T1 = P2/T2.
Combined: P1 V1 / T1 = P2 V2 / T2.
Ideal gas law: PV = nRT with R = 8.314 kPa L / (mol K).
Example: 2.0 L of gas at 100 kPa is squeezed to 0.50 L at the same temperature. The new pressure is 400 kPa.
Dalton's law: the total pressure of a mixture is the sum of the partial pressures. When gas is collected over water, subtract the water vapour pressure.
Real gases act least like ideal gases at high pressure and low temperature.`),
  notes("chem-6", "Chemistry", "12", `
Rates of reaction
Collision theory: particles react only if they hit each other with enough energy (at least the activation energy, Ea) and the right orientation.
What makes a reaction faster: higher temperature, higher concentration, more surface area, a catalyst.
Temperature: more particles have energy above Ea, and they also collide more often. The first reason matters most.
Catalyst: gives another pathway with a lower Ea. It is not used up, and it does not change the enthalpy change (delta H) or the position of equilibrium.
Energy diagram: exothermic means products are lower than reactants (delta H negative). Endothermic means products are higher (delta H positive). The top of the hill is the activated complex.
Rate law: rate = k [A]^m [B]^n. The exponents come from experiments, not from the balanced equation.
Example: if doubling [A] makes the rate 4 times bigger, the reaction is second order in A.
The slowest step is the rate-determining step.`),

  topic("econ-1", "Economics", "12", "Supply, demand and market equilibrium"),
  topic("econ-2", "Economics", "12", "Price elasticity of demand and what affects it"),
  topic("econ-3", "Economics", "12", "Market failure and externalities"),
  topic("econ-4", "Economics", "12", "Inflation, its causes and how it is measured"),
  notes("econ-5", "Economics", "12", `
Government intervention
Price ceiling: a legal maximum price. Only does anything if it is set BELOW equilibrium. Causes a shortage. Example: rent control.
Price floor: a legal minimum price. Only does anything if set ABOVE equilibrium. Causes a surplus. Examples: minimum wage, farm price supports.
Indirect tax: a tax on spending, paid by the producer to the government. Shifts supply up (to the left) by the amount of the tax. Price goes up, quantity goes down.
Who really pays depends on elasticity: the less elastic side of the market carries more of the tax. If demand is inelastic, consumers pay most of it.
Specific tax: a fixed amount per unit. Ad valorem tax: a percentage of the price.
Subsidy: a payment from the government to producers. Shifts supply down (to the right). Price falls, quantity rises. It costs the government money, and that money has an opportunity cost.
Example: equilibrium price is $10. A price ceiling of $12 has no effect.`),
  notes("econ-6", "Economics", "12", `
Macro basics
GDP by spending: GDP = C + I + G + (X - M). C is consumption, I is investment by firms, G is government spending, X is exports, M is imports.
Nominal GDP uses current prices. Real GDP is adjusted for inflation. Real GDP = nominal GDP / price deflator x 100.
Example: nominal GDP $840 billion, deflator 105. Real GDP = $800 billion.
GDP per capita = GDP / population.
GDP leaves out unpaid work, the black market, and says nothing about how income is shared.
Unemployment rate = unemployed / labour force x 100. The labour force is people working plus people looking for work. Discouraged workers have stopped looking, so they are not counted.
Types: frictional (between jobs), structural (skills or location no longer match the jobs), cyclical (not enough demand in a recession), seasonal.
Fiscal policy: government spending and taxes. Monetary policy: interest rates and the money supply, run by the central bank.`),

  topic("hum-1", "History and English", "10", "Causes of the First World War"),
  topic("hum-2", "History and English", "10", "Canada's Charter of Rights and Freedoms"),
  topic("hum-3", "History and English", "10", "The Great Depression in Canada"),
  topic("hum-4", "History and English", "10", "Literary devices: metaphor, irony, foreshadowing and symbolism"),
  notes("hum-5", "History and English", "10", `
Canadian government
Three levels: federal, provincial/territorial, municipal.
Three branches: legislative (makes laws), executive (carries them out), judicial (interprets them).
Parliament has three parts: the monarch (represented by the Governor General), the Senate and the House of Commons.
MPs are elected, one for each riding. Senators are appointed by the Governor General on the advice of the Prime Minister, and must retire at 75.
How a bill becomes law: first reading, second reading, committee, report stage, third reading, then the same in the other house, then Royal Assent.
Voting system: first past the post. The candidate with the most votes in a riding wins, even without a majority (more than half).
Minority government: the governing party has fewer than half the seats, so it needs support from other parties.
Provinces look after education and most of health care. The federal government looks after defence, currency and criminal law.`),
  notes("hum-6", "History and English", "10", `
How to write an essay (from class)
Thesis: one sentence that takes a position someone could disagree with. A fact is not a thesis.
Introduction: hook, short background, then the thesis at the end.
Body paragraph: point, proof, explanation (PPE). Point is the topic sentence. Proof is a quotation or an example. Explanation says how the proof supports the thesis, and it should be the longest part.
Never end a body paragraph with a quotation.
Introduce quotations: say who is speaking and when. Use square brackets for a word you changed, and three dots (an ellipsis) for words you took out.
Conclusion: restate the thesis in new words, sum up the points, end with why it matters. No new evidence.
Write about literature in the present tense: "Macbeth fears", not "Macbeth feared".
MLA in-text citation: author's last name and page number, no comma: (Golding 45).`),
];
// A cheap first look: one case from each subject. Too few answers to publish a number from.
export const QUICK = ["func-3", "calc-5", "phys-1", "bio-2", "chem-3", "econ-5", "hum-1"];
