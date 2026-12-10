// Cram Arcade © 2026. All rights reserved. See LICENSE.
/* ---------- Courses: learn by chapter ----------
   Loaded after tutor.js. A course is a list of chapters and sections that follows the order
   Ontario classes teach it in, so a student can say "teach me 3.2" and get exactly that.

   What's here is an outline in our own words: chapter and section topics, what a student
   should be able to do by the end of each (from Ontario's curriculum expectations for the
   course), and the mistakes worth watching for. No textbook text is stored or shown; the
   tutor teaches every topic itself. Chapter and section numbers match the books most Ontario
   schools use (McGraw-Hill Ryerson "Advanced Functions 12", "Calculus and Vectors 12" and
   "Biology 12", Nelson "Physics 12"), so they line up with homework. Biology 12 also carries
   its units and the printed page each section starts on (from the table of contents only).

   A section is [number, topic, what the student should be able to do, the mistake to watch
   for, and optionally the checked diagram that suits it]. */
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
  {
    id: "mcv4u", code: "MCV4U", name: "Calculus and Vectors", grade: "Grade 12", subject: "Math",
    note: "Ontario Grade 12, university preparation. Chapters follow the McGraw-Hill Ryerson textbook order.",
    chapters: [
      { n: 1, title: "Rates of Change", sections: [
        ["1.1", "Rates of change and the slope of a curve", "Tell average from instantaneous rate of change; find an average rate as a secant slope and estimate an instantaneous one from a graph or table, with units.", "Calling a secant slope over a wide interval 'instantaneous'.", "function_graph"],
        ["1.2", "Rates of change using equations", "Use the difference quotient [f(a + h) - f(a)]/h with smaller and smaller h to estimate the slope of the tangent at a point.", "Expanding f(a + h) wrongly, for example writing (a + h)^2 as a^2 + h^2."],
        ["1.3", "Limits", "Say what a limit is, find one from a graph, a table or by algebra, and use left-hand and right-hand limits to decide whether a limit exists.", "Assuming the limit must equal the function's value at that point."],
        ["1.4", "Limits and continuity", "Evaluate limits by substituting, factoring or rationalising; classify a break as a hole, a jump or an asymptote; state the three conditions for continuity.", "Stopping at 0/0 and calling the limit undefined instead of simplifying first.", "function_graph"],
        ["1.5", "Introduction to derivatives", "Find a derivative from first principles, f'(x) = lim h→0 [f(x + h) - f(x)]/h, use both f'(x) and dy/dx notation, and spot where a function has no derivative.", "Dropping 'lim' partway through, or cancelling h before factoring it out."],
      ] },
      { n: 2, title: "Derivatives", sections: [
        ["2.1", "Derivative of a polynomial function", "Apply the constant, power, constant-multiple, sum and difference rules, including negative and fractional exponents, and find a tangent's equation.", "Differentiating a constant to itself instead of zero; mishandling x^-n or roots."],
        ["2.2", "The product rule", "Differentiate a product with (fg)' = f'g + fg', and decide when expanding first is quicker.", "Multiplying the two derivatives together."],
        ["2.3", "Velocity, acceleration and second derivatives", "Treat velocity as the derivative of position and acceleration as the derivative of velocity; say when an object is speeding up, slowing down or turning round.", "Confusing a negative velocity with slowing down: it slows only when v and a have opposite signs."],
        ["2.4", "The chain rule", "Differentiate a composite function as outer derivative times inner derivative, in both Leibniz and function notation, and combine it with the power rule.", "Forgetting to multiply by the derivative of the inside."],
        ["2.5", "Derivatives of quotients", "Use the quotient rule, or rewrite a quotient as a product with a negative exponent and use the product and chain rules.", "Getting the order of the numerator wrong: it is f'g - fg', not the reverse."],
        ["2.6", "Rate of change problems", "Use derivatives in context: marginal cost, revenue and profit, linear density, rates in science; give units and say what the number means.", "Giving a derivative's value with no units or interpretation."],
      ] },
      { n: 3, title: "Curve Sketching", sections: [
        ["3.1", "Increasing and decreasing functions", "Use the sign of f'(x) on each interval to say where a function rises and falls.", "Testing the sign of f instead of f'.", "function_graph"],
        ["3.2", "Maxima and minima", "Find critical numbers, classify local maxima and minima with the first derivative test, and find absolute extremes on a closed interval by checking endpoints too.", "Forgetting the endpoints, or assuming every critical number is a turning point."],
        ["3.3", "Concavity and the second derivative test", "Use f''(x) for concave up and concave down, locate points of inflection, and classify critical points with the second derivative test.", "Calling every point where f'' = 0 an inflection point without checking that concavity changes.", "function_graph"],
        ["3.4", "Simple rational functions", "Find vertical asymptotes and the behaviour on each side of them, and use derivatives to find where a rational function rises, falls and bends.", "Treating an asymptote as a critical point of the function."],
        ["3.5", "Putting it all together", "Sketch a curve from a full analysis: domain, intercepts, symmetry, asymptotes, intervals of increase and decrease, extremes, concavity and inflection points.", "Plotting a few points and joining them instead of using the analysis."],
        ["3.6", "Optimization problems", "Turn a word problem into one function of one variable using a constraint, state the domain, and find the best value with derivatives, checking it really is a maximum or minimum.", "Optimising the wrong quantity, or not checking the endpoints of the domain."],
      ] },
      { n: 4, title: "Derivatives of Sinusoidal Functions", sections: [
        ["4.1", "Instantaneous rates of change of sinusoidal functions", "See from the slopes of y = sin x that its rate of change is itself a wave, and predict where the slope is zero, greatest and least.", "Working in degrees: these results need radians.", "function_graph"],
        ["4.2", "Derivatives of the sine and cosine functions", "Use d/dx sin x = cos x and d/dx cos x = -sin x, with constant multiples and sums.", "Losing the negative sign in the derivative of cosine."],
        ["4.3", "Differentiation rules for sinusoidal functions", "Combine the power, product and chain rules with sine and cosine, for example sin(3x), cos^2 x and x·sin x.", "Reading sin^2 x as sin(x^2), or leaving out the inner derivative."],
        ["4.4", "Applications of sinusoidal functions and their derivatives", "Model periodic motion such as a mass on a spring or AC voltage, and find velocity, acceleration and greatest values from the derivatives.", "Forgetting that the coefficient of t comes out front each time you differentiate."],
      ] },
      { n: 5, title: "Exponential and Logarithmic Functions", sections: [
        ["5.1", "Rates of change and the number e", "Show that the rate of change of b^x is proportional to b^x, and that e is the base for which the constant is exactly 1.", "Using the power rule on b^x as if the exponent were a constant.", "function_graph"],
        ["5.2", "The natural logarithm", "Use ln as the inverse of e^x, move between exponential and logarithmic form, and solve equations with e and ln.", "Treating ln(a + b) as ln a + ln b."],
        ["5.3", "Derivatives of exponential functions", "Use d/dx e^x = e^x and d/dx b^x = b^x·ln b.", "Writing the derivative of e^x as x·e^(x-1)."],
        ["5.4", "Differentiation rules for exponential functions", "Combine exponentials with the product, quotient and chain rules, for example x^2·e^x and e^(-2x), and find extremes of such functions.", "Leaving out the derivative of the exponent in e^(g(x))."],
        ["5.5", "Making connections: exponential models", "Model growth, decay and damped oscillation, and use derivatives to find rates and turning points in context.", "Mixing up the amount with its rate of change when answering."],
      ] },
      { n: 6, title: "Geometric Vectors", sections: [
        ["6.1", "Introduction to vectors", "Tell a vector from a scalar, describe direction with true and quadrant bearings, and recognise equal, opposite and parallel vectors.", "Mixing up a true bearing (clockwise from north) with an angle from the x-axis."],
        ["6.2", "Addition and subtraction of vectors", "Add vectors tip to tail or with a parallelogram, subtract by adding the opposite, and use the properties of vector addition.", "Joining vectors tail to tail and calling the gap the sum.", "vectors"],
        ["6.3", "Multiplying a vector by a scalar", "Scale a vector, recognise collinear vectors, and use the distributive and associative properties.", "Forgetting that a negative scalar reverses the direction."],
        ["6.4", "Applications of vector addition", "Find resultants and equilibrants for forces and velocities with the sine and cosine laws, for example a plane in wind or a boat in a current.", "Using the wrong angle between the vectors in the cosine law.", "vectors"],
        ["6.5", "Resolution of vectors into rectangular components", "Split a vector into horizontal and vertical components with sine and cosine, and rebuild a vector from its components.", "Swapping sine and cosine for the angle given.", "vectors"],
      ] },
      { n: 7, title: "Cartesian Vectors", sections: [
        ["7.1", "Cartesian vectors", "Write vectors as [x, y] and with unit vectors i and j, add, subtract and scale them by components, and find magnitude and the vector between two points.", "Subtracting the points in the wrong order for the vector from A to B.", "vectors"],
        ["7.2", "Dot product", "Calculate a dot product from components or from |a||b|cos θ, use its properties, and test for perpendicular vectors.", "Writing the dot product as a vector: it is a number."],
        ["7.3", "Applications of the dot product", "Find the angle between two vectors, the projection of one on another, and the work done by a force.", "Projecting onto the wrong vector."],
        ["7.4", "Vectors in three-space", "Plot points and vectors in three dimensions, and extend components, magnitude and the dot product to [x, y, z].", "Leaving the z-component out of the magnitude.", "vectors"],
        ["7.5", "The cross product and its properties", "Calculate a cross product, give its direction with the right-hand rule, and know that its magnitude is |a||b|sin θ, the area of the parallelogram.", "Assuming a × b equals b × a: reversing the order reverses the direction."],
        ["7.6", "Applications of the dot product and cross product", "Find torque, areas of parallelograms and triangles, the volume of a parallelepiped with the triple scalar product, and projections.", "Using the dot product where a perpendicular vector, and so the cross product, is needed."],
      ] },
      { n: 8, title: "Lines and Planes", sections: [
        ["8.1", "Equations of lines in two-space and three-space", "Write a line in vector, parametric, symmetric and scalar form, move between them, and tell whether a point is on a line.", "Using a point where the direction vector belongs, or the reverse."],
        ["8.2", "Equations of planes", "Write a plane in vector, parametric and scalar form, and move between them.", "Forgetting that a plane needs two direction vectors that are not parallel."],
        ["8.3", "Properties of planes", "Use a normal vector to write the scalar equation, find a normal with a cross product, and decide whether planes are parallel, perpendicular or neither.", "Mixing up a plane's normal with a direction vector lying in it."],
        ["8.4", "Intersections of lines in two-space and three-space", "Decide whether two lines meet at a point, are parallel, coincide or are skew, and find the point where they meet.", "Calling non-parallel lines in three-space intersecting without checking all three equations."],
        ["8.5", "Intersections of lines and planes", "Find where a line meets a plane by substituting its parametric equations, recognise no solution or infinitely many, and find the distance from a point to a plane.", "Reading 0 = 0 as 'no solution': it means the line lies in the plane."],
        ["8.6", "Intersections of planes", "Solve two or three planes by elimination, and describe the result: a point, a line, a plane or nothing.", "Assuming three planes always meet at one point."],
      ] },
    ],
  },
  {
    id: "sph4u", code: "SPH4U", name: "Physics", grade: "Grade 12", subject: "Physics",
    note: "Ontario Grade 12, university preparation. Chapters follow the Nelson Physics 12 textbook order.",
    chapters: [
      { n: 1, title: "Kinematics", unit: "Dynamics", sections: [
        ["1.1", "Motion and motion graphs", "Tell position, displacement and distance apart, and velocity from speed; read position-time, velocity-time and acceleration-time graphs, using slope and area.", "Reading the height of a position-time graph as speed instead of its slope."],
        ["1.2", "Equations of motion", "Pick and use the five constant-acceleration equations, including free fall, with a sign convention you state first.", "Changing which direction is positive partway through a problem."],
        ["1.3", "Displacement in two dimensions", "Add displacements with a scale diagram, with the sine and cosine laws, and by components.", "Adding magnitudes when the vectors point in different directions.", "vectors"],
        ["1.4", "Velocity and acceleration in two dimensions", "Find average velocity and acceleration as vectors, including the change in velocity when only the direction changes.", "Subtracting speeds to get a change in velocity instead of subtracting vectors.", "vectors"],
        ["1.5", "Projectile motion", "Treat horizontal and vertical motion separately, linked only by time; find time of flight, range and maximum height for level and angled launches.", "Putting acceleration into the horizontal motion, or thinking the velocity is zero at the top.", "projectile"],
        ["1.6", "Relative motion", "Use relative-velocity subscripts to combine velocities, for a boat crossing a river or a plane in wind.", "Adding velocities in a chain whose inner subscripts don't match.", "vectors"],
      ] },
      { n: 2, title: "Dynamics", unit: "Dynamics", sections: [
        ["2.1", "Forces and free-body diagrams", "Name the forces on one object (gravity, normal, tension, friction, applied), draw its free-body diagram and find the net force by components.", "Drawing forces the object exerts on other things, or adding a 'force of motion'.", "free_body"],
        ["2.2", "Newton's laws of motion", "State and apply the three laws: inertia, net force equals mass times acceleration, and action-reaction pairs acting on different objects.", "Thinking action and reaction forces cancel because they are equal and opposite."],
        ["2.3", "Applying Newton's laws of motion", "Solve problems with connected objects, pulleys, inclines and equilibrium by drawing a diagram for each object and choosing axes that suit it.", "Using the full weight mg instead of its component along or across an incline.", "free_body"],
        ["2.4", "Forces of friction", "Tell static from kinetic friction, use the coefficients with the normal force, and solve problems on level ground and inclines.", "Assuming the normal force always equals mg.", "free_body"],
        ["2.5", "Application: linear actuators", "Explain how a linear actuator turns energy into straight-line force and motion, and weigh up where they are used.", "Describing the device without linking it to the forces involved."],
        ["2.6", "Physics journal: the physics of downhill skiing", "Analyse the forces on a skier (gravity, normal force, friction, air resistance) and how technique and equipment change them.", "Leaving air resistance out when the speed is high."],
      ] },
      { n: 3, title: "Uniform Circular Motion", unit: "Dynamics", sections: [
        ["3.1", "Inertial and non-inertial frames of reference", "Tell an inertial frame from an accelerating one, and explain the fictitious forces felt in an accelerating frame.", "Treating a fictitious force as a real push from some object."],
        ["3.2", "Centripetal acceleration", "Explain why constant speed in a circle is still acceleration towards the centre, and use a = v²/r and a = 4π²r/T².", "Saying there is no acceleration because the speed is constant."],
        ["3.3", "Centripetal force", "Identify which real force or forces supply the net force towards the centre (tension, friction, gravity, normal force) for level and banked curves and vertical circles.", "Adding 'centripetal force' to the free-body diagram as an extra force.", "free_body"],
        ["3.4", "Rotating frames of reference", "Explain centrifugal and Coriolis effects as seen from a rotating frame, and artificial gravity in a rotating station.", "Calling centrifugal force a real outward force in the inertial frame."],
        ["3.5", "Physics journal: the physics of roller coasters", "Apply circular motion and energy to loops and hills: the least speed at the top, and why loops are not circles.", "Forgetting that at the top of a loop gravity and the normal force both point to the centre."],
        ["3.6", "Issue: improvements in athletic technology", "Use dynamics to judge how equipment changes performance, and argue a position on fairness with evidence.", "Giving an opinion with no physics behind it."],
      ] },
      { n: 4, title: "Work and Energy", unit: "Energy and Momentum", sections: [
        ["4.1", "Work done by a constant force", "Calculate work as F·Δd·cos θ, and recognise positive, negative and zero work.", "Counting work for a force at right angles to the motion."],
        ["4.2", "Kinetic energy and the work-energy theorem", "Use Ek = ½mv² and the fact that net work equals the change in kinetic energy.", "Forgetting to square the speed, so doubling v is read as doubling the energy."],
        ["4.3", "Gravitational potential energy", "Use Eg = mgh relative to a chosen reference level, and link work done against gravity to the change in Eg.", "Changing the reference level partway through."],
        ["4.4", "Issue: gravitational potential energy and hydroelectricity", "Trace the energy changes in a hydroelectric station and weigh its benefits and costs.", "Ignoring efficiency: not all the potential energy becomes electrical energy."],
        ["4.5", "The law of conservation of energy", "Apply conservation of mechanical energy, include thermal energy lost to friction, and calculate power and efficiency.", "Using conservation of mechanical energy when friction is doing work."],
        ["4.6", "Elastic potential energy and simple harmonic motion", "Use Hooke's law F = kx and Ee = ½kx², and describe simple harmonic motion and the period of a mass on a spring.", "Measuring x from the wrong place: it is the stretch from the natural length."],
        ["4.7", "Springs and conservation of energy", "Solve problems where energy moves between kinetic, gravitational and elastic forms, including vertical springs and damping.", "Leaving out one form of energy at the start or the end."],
      ] },
      { n: 5, title: "Momentum and Collisions", unit: "Energy and Momentum", sections: [
        ["5.1", "Momentum and impulse", "Use p = mv and impulse FΔt = Δp, including the area under a force-time graph, and explain why a longer stopping time means a smaller force.", "Ignoring direction: a ball bouncing back has a change in momentum bigger than mv."],
        ["5.2", "Conservation of momentum in one dimension", "Apply conservation of momentum to collisions and explosions on a line, with a clear sign convention.", "Dropping the negative sign for an object moving the other way.", "collision"],
        ["5.3", "Collisions", "Classify collisions as elastic, inelastic or perfectly inelastic by what happens to kinetic energy, while momentum is conserved in all of them.", "Thinking momentum is lost in an inelastic collision.", "collision"],
        ["5.4", "Head-on elastic collisions", "Use conservation of both momentum and kinetic energy to find the final velocities, and know the special cases for equal and very unequal masses.", "Using the elastic-collision formulas for a collision that is not elastic.", "collision"],
        ["5.5", "Collisions in two dimensions: glancing collisions", "Conserve momentum separately in the x and y directions to solve collisions at an angle.", "Adding momenta as numbers instead of by components.", "vectors"],
        ["5.6", "Application: staying safe at every speed", "Explain crumple zones, seat belts, airbags and helmets with impulse and momentum.", "Saying safety devices reduce the change in momentum: they lengthen the time."],
        ["5.7", "Physics journal: momentum and the neutrino", "Explain how missing momentum and energy in beta decay led to the prediction of the neutrino.", "Treating conservation laws as optional when the numbers don't seem to balance."],
      ] },
      { n: 6, title: "Gravitational Fields", unit: "Gravitational, Electric and Magnetic Fields", sections: [
        ["6.1", "Newtonian gravitation", "Use F = Gm₁m₂/r² and the field strength g = GM/r², and see how each changes with distance and mass.", "Measuring r from the surface instead of from the centre."],
        ["6.2", "Orbits", "Set gravity equal to the centripetal force to get orbital speed and period, and use gravitational potential energy -GMm/r, escape speed and binding energy.", "Using mgh for large changes in height, where g is not constant."],
        ["6.3", "Application: satellites", "Compare low, medium and geostationary orbits and what each is used for.", "Thinking a satellite stays up because there is no gravity there."],
        ["6.4", "Physics journal: general relativity", "Describe gravity as curved space-time, and name evidence for it such as light bending and gravitational time effects.", "Presenting general relativity as replacing Newton's law everywhere: Newton still works well for weak fields."],
      ] },
      { n: 7, title: "Electric Fields", unit: "Gravitational, Electric and Magnetic Fields", sections: [
        ["7.1", "Properties of electric charge", "Explain charging by friction, contact and induction, conservation of charge, and conductors and insulators.", "Saying positive charges move through a solid conductor: electrons do."],
        ["7.2", "Coulomb's law", "Use F = kq₁q₂/r², compare it with gravity, and add the forces from several charges as vectors.", "Adding forces from several charges as plain numbers.", "vectors"],
        ["7.3", "Electric fields", "Define field strength as force per unit charge, use ε = kq/r² for a point charge, and draw field lines for point charges and parallel plates.", "Drawing field lines that cross, or pointing them towards a positive charge.", "electric_field"],
        ["7.4", "Potential difference and electric potential", "Define electric potential energy and potential difference, use ΔV = ΔE/q, and ε = ΔV/Δd between parallel plates.", "Confusing potential (per unit charge) with potential energy."],
        ["7.5", "Electric potential and electric potential energy due to point charges", "Use E = kq₁q₂/r and V = kq/r with signs, and solve problems with conservation of energy.", "Dropping the signs of the charges: they matter for energy and potential."],
        ["7.6", "The Millikan oil drop experiment", "Explain how balancing a charged drop between plates showed charge comes in multiples of e, and find the charge on a balanced drop.", "Expecting the drop's charge to be any value rather than a whole number of e."],
      ] },
      { n: 8, title: "Magnetic Fields", unit: "Gravitational, Electric and Magnetic Fields", sections: [
        ["8.1", "Magnets and electromagnets", "Describe magnetic fields round magnets, straight wires, loops and solenoids, and use the right-hand rules for their direction.", "Using the left hand, or mixing up which rule applies.", "wire_field"],
        ["8.2", "Magnetic force on moving charges", "Use F = qvB sin θ and the right-hand rule for the direction, reversed for a negative charge.", "Giving a force to a charge moving along the field, where it is zero.", "magnetic_force"],
        ["8.3", "Magnetic force on a current-carrying conductor", "Use F = BIL sin θ and explain how this force drives a motor.", "Using electron flow with a rule written for conventional current."],
        ["8.4", "Motion of charged particles in magnetic fields", "Explain why a charge moves in a circle in a uniform field, and use r = mv/(qB).", "Thinking the magnetic force changes the particle's speed: it only changes its direction.", "magnetic_force"],
        ["8.5", "Applications of electric and magnetic fields", "Explain a velocity selector, a mass spectrometer and field-based technologies such as MRI.", "Forgetting that in a velocity selector the electric and magnetic forces must balance."],
        ["8.6", "Application: particle accelerators", "Describe how linear accelerators, cyclotrons and synchrotrons use electric fields to speed particles up and magnetic fields to steer them.", "Saying the magnetic field speeds the particles up."],
      ] },
      { n: 9, title: "Waves and Light", unit: "The Wave Nature of Light", sections: [
        ["9.1", "Properties of waves and light", "Use the universal wave equation v = fλ, and describe reflection and the wave model's terms: amplitude, period, phase.", "Thinking frequency changes when a wave enters a new medium: the speed and wavelength do.", "wave"],
        ["9.2", "Refraction and total internal reflection", "Use the index of refraction, Snell's law, the critical angle and dispersion, and explain fibre optics.", "Measuring angles from the surface instead of from the normal.", "ray"],
        ["9.3", "Diffraction and interference of water waves", "Describe how diffraction depends on wavelength and gap width, and explain two-source interference with nodal lines and path difference.", "Mixing up constructive (whole wavelengths) and destructive (half wavelengths) path differences.", "diffraction"],
        ["9.4", "Light: wave or particle?", "Compare how the wave and particle models explain reflection, refraction and diffraction, and what evidence favoured each.", "Claiming one model explains everything."],
        ["9.5", "Interference of light waves: Young's double-slit experiment", "Explain the double-slit pattern and use Δx = Lλ/d and d sin θ = nλ to find wavelength or fringe spacing.", "Mixing units: wavelength in nanometres, slit separation in millimetres, screen distance in metres.", "interference"],
        ["9.6", "Issue: should governments restrict network access?", "Describe how fibre-optic networks carry information and argue a position on access with evidence.", "Arguing without separating the science from the policy."],
      ] },
      { n: 10, title: "Applications of the Wave Nature of Light", unit: "The Wave Nature of Light", sections: [
        ["10.1", "Interference in thin films", "Explain the colours of soap films and coatings using path difference inside the film and the phase flip on reflection from a higher index.", "Forgetting the phase flip, or using the wavelength in air instead of in the film.", "thin_film"],
        ["10.2", "Single-slit diffraction", "Describe the wide central maximum and use w sin θ = nλ for the dark fringes.", "Using the double-slit bright-fringe formula for single-slit dark fringes.", "diffraction"],
        ["10.3", "The diffraction grating", "Use d sin θ = mλ for a grating, find d from lines per metre, and explain why gratings give sharp, widely spaced maxima.", "Using the number of lines per metre as d instead of its reciprocal.", "diffraction_grating"],
        ["10.4", "Electromagnetic radiation", "Describe an electromagnetic wave as changing electric and magnetic fields at right angles, use c = fλ, and order the spectrum.", "Thinking electromagnetic waves need a medium."],
        ["10.5", "Polarization of light", "Explain polarization by filters, reflection and scattering, and why it shows light is a transverse wave.", "Saying a polarizing filter changes the light's colour or wavelength."],
        ["10.6", "Application: electromagnetic waves", "Link each part of the spectrum to a technology and to its risks and benefits.", "Treating all radiation as equally dangerous regardless of frequency."],
        ["10.7", "Physics journal: light nanotechnology and counterfeit prevention", "Explain how tiny structures that diffract and interfere with light make security features on banknotes.", "Describing the effect as pigment colour rather than interference."],
        ["10.8", "Issue: global positioning systems", "Explain how GPS finds position from signal travel times, and weigh its uses against privacy.", "Forgetting that timing errors of a billionth of a second matter at the speed of light."],
      ] },
      { n: 11, title: "Relativity", unit: "Revolutions in Modern Physics", sections: [
        ["11.1", "The special theory of relativity", "State the two postulates: the laws of physics are the same in all inertial frames, and the speed of light is the same for all observers.", "Adding velocities to the speed of light as if it were a ball."],
        ["11.2", "Time dilation", "Use Δt = Δt₀/√(1 - v²/c²) and identify the proper time as the one measured where both events happen in the same place.", "Putting the proper time on the wrong side of the equation."],
        ["11.3", "Length contraction, simultaneity and relativistic momentum", "Use L = L₀√(1 - v²/c²) along the direction of motion, explain why simultaneity is relative, and use p = mv/√(1 - v²/c²).", "Contracting lengths at right angles to the motion."],
        ["11.4", "Mass-energy equivalence", "Use E = mc² for rest energy and the relativistic total and kinetic energy, and link mass change to energy released.", "Using ½mv² for kinetic energy at speeds close to c."],
      ] },
      { n: 12, title: "Quantum Mechanics", unit: "Revolutions in Modern Physics", sections: [
        ["12.1", "Introducing quantum theory", "Explain how blackbody radiation led Planck to energy in packets, E = hf.", "Thinking energy can take any value at the atomic scale."],
        ["12.2", "Photons and the quantum theory of light", "Explain the photoelectric effect with photons: threshold frequency, work function and Ek = hf - W, and photon momentum p = h/λ.", "Saying brighter light gives each electron more energy: it gives more electrons."],
        ["12.3", "Wave properties of classical particles", "Use the de Broglie wavelength λ = h/(mv), and describe electron diffraction and the uncertainty principle.", "Expecting to notice the wavelength of everyday objects: it is far too small."],
        ["12.4", "Application: medical diagnostic tools", "Explain how PET and MRI rely on quantum effects, and weigh their benefits and limits.", "Mixing up which scan uses radioactive tracers (PET) and which uses magnetic fields (MRI)."],
        ["12.5", "Physics journal: quantum information theory", "Describe superposition and qubits, and why a quantum computer could solve some problems faster.", "Saying a qubit is just a bit that is both 0 and 1 with nothing more to it."],
        ["12.6", "The Standard Model of elementary particles", "Sort particles into quarks, leptons and force carriers, describe the four fundamental forces, and say what the Higgs boson does.", "Calling protons and neutrons elementary: they are made of quarks."],
      ] },
    ],
  },
  {
    id: "sbi4u", code: "SBI4U", name: "Biology 12", grade: "Grade 12", subject: "Biology", byUnit: true,
    book: "McGraw-Hill Ryerson Biology 12 (2011)",
    note: "Ontario Grade 12, university preparation. Units, chapters and sections follow McGraw-Hill Ryerson Biology 12 (2011), with the page each section starts on. Lessons are taught in the tutor's own words; the book's text is not stored here.",
    // The printed page each section starts on. Checked against the book's table of contents and against the page each section heading sits on (Dec 2026).
    pages: { "1.1": 10, "1.2": 18, "1.3": 32, "2.1": 58, "2.2": 72, "3.1": 114, "3.2": 122, "3.3": 134, "4.1": 156, "4.2": 166, "5.1": 204, "5.2": 219, "6.1": 244, "6.2": 251, "6.3": 257, "6.4": 267, "7.1": 286, "7.2": 301, "8.1": 344, "8.2": 349, "8.3": 363, "8.4": 370, "9.1": 390, "9.2": 396, "9.3": 404, "9.4": 414, "10.1": 444, "10.2": 449, "10.3": 456, "11.1": 498, "11.2": 509, "11.3": 520, "12.1": 550, "12.2": 557 },
    chapters: [
      { n: 1, title: "The Molecules of Life", unit: "Unit 1: Biochemistry", sections: [
        ["1.1", "Chemistry in Living Systems", "Explain how electronegativity makes bonds polar or non-polar, why water is polar and forms hydrogen bonds, and how that accounts for water's properties; tell intramolecular bonds from intermolecular forces; recognise the main functional groups.", "Calling a hydrogen bond a bond inside one water molecule, when it is the attraction between molecules.", "molecule"],
        ["1.2", "Biologically Important Molecules", "For carbohydrates, lipids, proteins and nucleic acids: name the monomer, the bond that joins monomers (glycosidic, ester, peptide, phosphodiester), draw or recognise the structure, and link structure to function, including the four levels of protein structure.", "Calling lipids polymers of a repeating monomer, or mixing up which linkage belongs to which macromolecule."],
        ["1.3", "Biochemical Reactions", "Describe neutralization, redox, condensation (dehydration synthesis) and hydrolysis reactions; explain how enzymes lower activation energy, the induced-fit model, and how temperature, pH, concentration and competitive or non-competitive inhibitors change enzyme activity.", "Saying an enzyme is used up in the reaction, or that it changes how much energy the reaction releases overall.", "energy_profile"],
      ] },
      { n: 2, title: "The Cell and Its Components", unit: "Unit 1: Biochemistry", sections: [
        ["2.1", "Structures and Functions of Eukaryotic Cells", "Identify the organelles of animal and plant cells and say what each does; follow a protein through the endomembrane system from rough ER to the Golgi apparatus to a vesicle; describe the cytoskeleton and the fluid mosaic model of the membrane.", "Giving an organelle's name without its job, or treating the membrane as a rigid wall rather than a fluid layer of phospholipids and proteins.", "cell"],
        ["2.2", "The Transport of Substances Across a Cell Membrane", "Compare simple diffusion, osmosis, facilitated diffusion and active transport by direction, need for a protein and need for ATP; predict water movement in hypotonic, isotonic and hypertonic solutions; describe the sodium-potassium pump, endocytosis and exocytosis.", "Saying water moves towards the lower solute concentration, or that facilitated diffusion uses ATP because a protein is involved.", "membrane_transport"],
      ] },
      { n: 3, title: "Energy and Cellular Respiration", unit: "Unit 2: Metabolic Processes", sections: [
        ["3.1", "Metabolism and Energy", "Tell anabolic from catabolic pathways; apply the first and second laws of thermodynamics to cells; explain how ATP couples exergonic to endergonic reactions, and the roles of NAD⁺ and FAD as electron carriers in redox reactions.", "Saying energy is 'made' in respiration; it is transferred from glucose to ATP, with much of it lost as heat."],
        ["3.2", "Aerobic Respiration", "Follow glucose through glycolysis, pyruvate oxidation, the Krebs cycle and the electron transport chain: where each happens, what goes in and comes out, and how chemiosmosis uses the proton gradient to make ATP; account for the ATP yield.", "Placing glycolysis in the mitochondrion, or saying oxygen reacts with glucose directly; oxygen is the final electron acceptor at the end of the chain.", "energy_process"],
        ["3.3", "Anaerobic Respiration and Fermentation", "Explain how cells regenerate NAD⁺ without oxygen so glycolysis can continue; compare lactate and ethanol fermentation with aerobic respiration by products and ATP yield; give uses of fermentation.", "Thinking fermentation itself makes extra ATP; its job is to recycle NAD⁺, and the only ATP comes from glycolysis."],
      ] },
      { n: 4, title: "Photosynthesis", unit: "Unit 2: Metabolic Processes", sections: [
        ["4.1", "Capturing Solar Energy: The Light-Dependent Reactions", "Describe the chloroplast (thylakoids, grana, stroma) and how pigments absorb light; follow electrons from water through photosystem II and photosystem I; explain how the proton gradient makes ATP and how NADPH forms; say where the oxygen comes from.", "Saying the oxygen released comes from carbon dioxide; it comes from splitting water.", "energy_process"],
        ["4.2", "Fixing Carbon Dioxide: The Light-Independent Reactions", "Follow the Calvin cycle in the stroma through carbon fixation by rubisco, reduction using ATP and NADPH, and regeneration of RuBP; link the two sets of reactions; compare how C3, C4 and CAM plants limit photorespiration.", "Calling these the 'dark reactions' and concluding they happen at night; they depend on ATP and NADPH from the light-dependent reactions.", "energy_process"],
      ] },
      { n: 5, title: "The Structure and Function of DNA", unit: "Unit 3: Molecular Genetics", sections: [
        ["5.1", "DNA Structure and Organization in the Cell", "Describe the experiments that showed DNA is the hereditary material; build a nucleotide; explain the double helix with antiparallel strands, complementary base pairing and Chargaff's rule; compare how DNA is packaged in prokaryotes and eukaryotes.", "Pairing A with G or C with T, or drawing both strands running in the same 5′ to 3′ direction.", "dna"],
        ["5.2", "DNA Replication", "Explain semi-conservative replication and the evidence for it; give the job of helicase, primase, DNA polymerase and ligase; explain why one strand is made continuously and the other in Okazaki fragments; describe proofreading and repair.", "Saying DNA polymerase can build in either direction; it only adds nucleotides to a 3′ end, so new strands grow 5′ to 3′.", "dna"],
      ] },
      { n: 6, title: "Gene Expression", unit: "Unit 3: Molecular Genetics", sections: [
        ["6.1", "The Transfer of Information from DNA", "State the central dogma, explain the one-gene/one-polypeptide idea, compare DNA with RNA and explain why a messenger (mRNA) is needed, and use the genetic code: triplet codons, start and stop codons, and why the code is redundant but not ambiguous.", "Reading codons from the DNA template strand instead of from the mRNA."],
        ["6.2", "Transcription: Synthesizing RNA from DNA", "Describe initiation at the promoter, elongation by RNA polymerase and termination; write the mRNA made from a template strand; describe eukaryotic processing: the 5′ cap, the poly-A tail, and splicing out introns.", "Writing T in an RNA sequence, or copying the coding strand's complement instead of the template's.", "dna"],
        ["6.3", "Translation: Synthesizing Proteins from mRNA", "Explain how tRNA anticodons match codons at the ribosome through initiation, elongation and termination; translate an mRNA into an amino acid sequence; predict the effect of substitution, insertion and deletion mutations.", "Starting translation at the first base rather than at the start codon AUG, or treating a stop codon as an amino acid.", "dna"],
        ["6.4", "Regulation of Gene Expression", "Explain how the lac and trp operons switch genes on and off in prokaryotes, and describe the levels at which eukaryotes control expression, from chromatin and transcription factors to mRNA processing and protein breakdown.", "Mixing up the two operons: lactose switches the lac operon on, while tryptophan switches the trp operon off."],
      ] },
      { n: 7, title: "Genetic Research and Biotechnology", unit: "Unit 3: Molecular Genetics", sections: [
        ["7.1", "Techniques for Producing and Analyzing DNA", "Explain how restriction enzymes and ligase make recombinant DNA, how plasmids clone a gene in bacteria, how PCR copies DNA, how gel electrophoresis separates fragments by size, and what DNA sequencing and profiling are used for.", "Reading a gel backwards: the smallest fragments travel farthest, towards the positive electrode."],
        ["7.2", "Production and Regulation of Genetically Modified Organisms", "Describe how transgenic bacteria, plants and animals are made and used in medicine, farming and industry; weigh benefits against risks; outline how such products are assessed and regulated in Canada, and the social and ethical questions they raise.", "Arguing only one side; an assessment needs the benefit, the risk and who is affected by each."],
      ] },
      { n: 8, title: "The Nervous System and Homeostasis", unit: "Unit 4: Homeostasis", sections: [
        ["8.1", "Human Body Systems and Homeostasis", "Define homeostasis; identify the sensor, control centre and effector in a feedback system; tell negative feedback, which reverses a change, from positive feedback, which amplifies it, with examples.", "Thinking negative feedback means a harmful result; it means the response opposes the change.", "feedback_loop"],
        ["8.2", "Structures and Processes of the Nervous System", "Label a neuron; explain the resting membrane potential, then depolarization, repolarization and the refractory period of an action potential, the all-or-none principle, saltatory conduction along myelinated axons, and transmission across a synapse.", "Saying a stronger stimulus makes a bigger action potential; it makes more of them per second, each the same size.", "action_potential"],
        ["8.3", "The Central Nervous System", "Describe the spinal cord and the main regions of the brain and what each controls; explain how the meninges, cerebrospinal fluid and blood-brain barrier protect the central nervous system.", "Swapping the cerebellum (balance and coordination) with the cerebrum (thought, voluntary movement, senses)."],
        ["8.4", "The Peripheral Nervous System", "Tell the somatic from the autonomic system, and the sympathetic from the parasympathetic division by their effects on the body; trace a reflex arc from receptor to effector.", "Saying a reflex has to go through the brain first; the arc passes through the spinal cord, and the brain is told afterwards.", "body_system"],
      ] },
      { n: 9, title: "The Endocrine System", unit: "Unit 4: Homeostasis", sections: [
        ["9.1", "The Glands and Hormones of the Endocrine System", "Locate the main endocrine glands and name their hormones; compare how steroid and water-soluble (protein) hormones act on target cells; explain how the hypothalamus controls the anterior and posterior pituitary.", "Saying a hormone affects every cell; it acts only on cells that have a receptor for it."],
        ["9.2", "Hormonal Regulation of Growth, Development, and Metabolism", "Explain the roles of human growth hormone, thyroxine, calcitonin and parathyroid hormone, the negative feedback that keeps thyroxine and blood calcium steady, and what too much or too little of each hormone does.", "Mixing up calcitonin, which lowers blood calcium, with parathyroid hormone, which raises it.", "feedback_loop"],
        ["9.3", "Hormonal Regulation of the Stress Response and Blood Sugar", "Compare the short-term stress response (epinephrine and norepinephrine from the adrenal medulla) with the long-term one (cortisol from the adrenal cortex); explain how insulin and glucagon control blood glucose, and the causes and effects of type 1 and type 2 diabetes.", "Mixing up glucagon, the hormone, with glycogen, the stored carbohydrate.", "feedback_loop"],
        ["9.4", "Hormonal Regulation of the Reproductive System", "Explain how GnRH, FSH and LH control testosterone and sperm production in males; follow the ovarian and uterine cycles through the changes in FSH, LH, estrogen and progesterone; identify where feedback is negative and where it is positive.", "Missing that the mid-cycle LH surge is positive feedback from high estrogen, unlike most of the cycle."],
      ] },
      { n: 10, title: "Excretion and the Interaction of Systems", unit: "Unit 4: Homeostasis", sections: [
        ["10.1", "Overview of the Excretory System", "Name the organs of the excretory system and their jobs; identify the nitrogenous wastes (ammonia, urea, uric acid) and where they come from; describe the regions of the kidney and the parts of a nephron and its blood supply.", "Mixing up the ureter (kidney to bladder) with the urethra (bladder to outside).", "nephron"],
        ["10.2", "Urine Formation in the Nephron", "Explain glomerular filtration, tubular reabsorption, tubular secretion and water reabsorption: where along the nephron each happens, what moves, and how the loop of Henle and the collecting duct concentrate urine.", "Saying urine is simply filtered blood; most of the filtrate is reabsorbed, and some substances are secreted into it.", "nephron"],
        ["10.3", "Other Functions and Disorders of the Excretory System", "Explain how ADH and aldosterone adjust water and salt balance and so blood volume and pressure; describe the kidney's part in keeping blood pH steady; describe disorders such as kidney stones and renal failure, dialysis and transplants.", "Saying ADH makes the body produce more urine; it makes the kidney reabsorb more water, so there is less.", "feedback_loop"],
      ] },
      { n: 11, title: "Describing Populations and Their Growth", unit: "Unit 5: Population Dynamics", sections: [
        ["11.1", "Characteristics of Populations", "Calculate population density; estimate population size from quadrat and mark-recapture samples; recognise uniform, random and clumped distribution; read survivorship curves and link them to life history.", "Applying mark-recapture without checking its assumptions, such as marked animals mixing back in and no births, deaths or migration between samples."],
        ["11.2", "Changes in Population Size", "Use births, deaths, immigration and emigration to find the change in population size and the growth rate; compare exponential (J-shaped) and logistic (S-shaped) growth and explain carrying capacity; compare r-selected and K-selected strategies.", "Treating carrying capacity as a fixed ceiling that a population can never pass, or reading the steep part of an S-curve as exponential growth that continues.", "population_growth"],
        ["11.3", "Factors that Regulate Natural Populations", "Tell density-dependent factors (competition, predation, disease, parasitism) from density-independent ones (weather, natural disasters); explain predator-prey cycles, competition and the forms of symbiosis.", "Calling a harsh winter density-dependent; it affects the same fraction of a population whatever its density."],
      ] },
      { n: 12, title: "Human Populations", unit: "Unit 5: Population Dynamics", sections: [
        ["12.1", "Human Population Growth", "Describe how the human population has grown and why it sped up; use birth and death rates to find a growth rate and a doubling time; read age pyramids to predict whether a population will grow, hold steady or shrink.", "Reading an age pyramid's wide base as a large population, rather than as a young one that is set to grow.", "population_growth"],
        ["12.2", "Managing Growth and Resources", "Explain ecological footprint and Earth's carrying capacity for humans; assess how population growth affects food, water, energy and biodiversity; evaluate ways of using resources sustainably.", "Counting population alone; impact depends on how many people there are and on how much each one consumes."],
      ] },
    ],
  },
  {
    id: "ibecon", code: "IB Econ", name: "Economics", grade: "IB Diploma", subject: "Economics", system: "IB",
    note: "IB Diploma Economics, SL and HL. Sections use the IB guide's numbering; topics marked HL are for Higher Level only.",
    chapters: [
      { n: 1, title: "Introduction to Economics", unit: "Unit 1: Introduction to economics", sections: [
        ["1.1", "What is economics?", "Explain scarcity, choice and opportunity cost; the factors of production; and show them on a production possibilities curve (efficiency, growth, opportunity cost).", "Calling money a factor of production, or thinking a point inside the PPC is unattainable.", "ppc"],
        ["1.2", "How do economists approach the world?", "Use ceteris paribus, positive and normative statements, models and the circular flow of income with leakages and injections; know the nine key concepts (scarcity, choice, efficiency, equity, economic well-being, sustainability, change, interdependence, intervention).", "Mixing up a positive statement (testable) with a normative one (a value judgement)."],
      ] },
      { n: 2, title: "Demand, Supply and Equilibrium", unit: "Unit 2: Microeconomics", sections: [
        ["2.1", "Demand", "Explain the law of demand (income and substitution effects, diminishing marginal utility), movements along versus shifts of demand, and the non-price determinants; HL: use Qd = a − bP and plot it.", "Saying a price change shifts the demand curve instead of moving along it.", "market"],
        ["2.2", "Supply", "Explain the law of supply, movements versus shifts, and the non-price determinants (costs, technology, taxes, subsidies, expectations, number of firms); HL: use Qs = c + dP.", "Thinking more demand shifts the supply curve.", "market"],
        ["2.3", "Competitive market equilibrium", "Find equilibrium where Qd = Qs, show what happens after shifts, explain the price mechanism's signalling, incentive and rationing functions, and consumer and producer surplus; HL: solve for equilibrium from the equations.", "Moving both curves at once when only one determinant changed.", "market"],
        ["2.4", "Critique of the maximising behaviour of consumers and producers", "Explain rational consumer choice and its limits (biases, bounded rationality, bounded self-control, bounded selfishness, imperfect information), nudges and choice architecture, and the other goals firms pursue besides profit.", "Treating behavioural economics as 'people are stupid' rather than as predictable patterns."],
      ] },
      { n: 3, title: "Elasticity", unit: "Unit 2: Microeconomics", sections: [
        ["2.5", "Elasticity of demand", "Calculate and interpret PED (and its link to total revenue), YED (normal, inferior, necessity, luxury) and their determinants; know why PED changes along a straight demand line; HL: why primary products tend to have low PED and YED.", "Reading the slope of the demand curve as its elasticity.", "market"],
        ["2.6", "Elasticity of supply", "Calculate and interpret PES and its determinants (time, spare capacity, stocks, mobility of factors); HL: why primary commodities have lower PES than manufactured goods.", "Forgetting that supply is more elastic in the long run."],
      ] },
      { n: 4, title: "Government Intervention", unit: "Unit 2: Microeconomics", sections: [
        ["2.7", "Role of government in microeconomics", "Show and evaluate price ceilings, price floors (including minimum wages), indirect taxes (specific and ad valorem), subsidies and direct provision: effects on consumers, producers, government and welfare; HL: calculate tax incidence, revenue, subsidy cost and welfare loss.", "Putting a maximum price above the equilibrium and saying it causes a shortage.", "market"],
      ] },
      { n: 5, title: "Market Failure", unit: "Unit 2: Microeconomics", sections: [
        ["2.8", "Externalities and common pool resources", "Show negative and positive externalities of production and consumption with MSC, MPC, MSB and MPB and the welfare loss; evaluate carbon taxes, tradable permits, regulation, education and subsidies; explain the tragedy of the commons and sustainability.", "Shading the wrong triangle for the welfare loss, or labelling only S and D.", "market"],
        ["2.9", "Public goods", "Explain rivalry and excludability, the free-rider problem, and why governments provide public goods or contract them out.", "Calling anything the government provides a public good."],
        ["2.10", "Asymmetric information (HL)", "Explain adverse selection and moral hazard, with responses such as screening, signalling, regulation and licensing.", "Mixing up adverse selection (before the deal) with moral hazard (after it)."],
        ["2.11", "Market power (HL)", "Compare perfect competition, monopoly, oligopoly and monopolistic competition; explain why monopolies cause allocative inefficiency, and evaluate legislation, regulation, nationalisation and fines; use game theory for oligopoly.", "Assuming a monopolist charges the highest price it can rather than producing where MR = MC."],
        ["2.12", "The market's inability to achieve equity (HL)", "Explain why free markets may not give a fair distribution of income and how that links to the macro topics on inequality.", "Treating equity and equality as the same thing."],
      ] },
      { n: 6, title: "Measuring the Economy and AD/AS", unit: "Unit 3: Macroeconomics", sections: [
        ["3.1", "Measuring economic activity and illustrating its variations", "Measure GDP, GNI and their real and per capita forms by the output, income and expenditure methods; use the business cycle; know the limits of GDP as a measure of well-being and alternatives (OECD Better Life Index, Happy Planet Index); HL: calculate nominal and real GDP and use a price deflator.", "Comparing nominal GDP across years without adjusting for inflation."],
        ["3.2", "Variations in economic activity: aggregate demand and aggregate supply", "Explain the components of AD (C + I + G + X − M) and their determinants, SRAS and LRAS, and macroeconomic equilibrium in the neoclassical and Keynesian models, with recessionary and inflationary gaps; HL: the Keynesian multiplier.", "Drawing a shift in AD as a movement along it, or mixing up the axis labels with a market diagram.", "ad_as"],
      ] },
      { n: 7, title: "Macroeconomic Objectives", unit: "Unit 3: Macroeconomics", sections: [
        ["3.3", "Macroeconomic objectives", "Explain and measure unemployment (types and costs), inflation and deflation (CPI, causes and costs), economic growth and its costs, and the conflicts between objectives (Phillips curve); HL: calculate the unemployment rate and a weighted price index.", "Thinking deflation always means good news for consumers."],
        ["3.4", "Economics of inequality and poverty", "Measure inequality with the Lorenz curve and Gini coefficient and poverty with absolute and relative measures; explain the causes and the role of taxes (progressive, regressive, proportional), transfer payments and spending; HL: calculate average and marginal tax rates.", "Reading a Lorenz curve that bows further out as more equal.", "lorenz"],
      ] },
      { n: 8, title: "Macroeconomic Policies", unit: "Unit 3: Macroeconomics", sections: [
        ["3.5", "Demand management: monetary policy", "Explain the goals and tools of central banks (interest rates, open market operations, reserve requirements, quantitative easing) and how they shift AD; evaluate monetary policy's strengths and limits; HL: the money market and the real interest rate.", "Saying lower interest rates shift AS rather than AD.", "ad_as"],
        ["3.6", "Demand management: fiscal policy", "Explain government revenue and spending, expansionary and contractionary fiscal policy, automatic stabilisers, and evaluate fiscal policy (time lags, crowding out, debt); HL: the multiplier.", "Mixing up a budget deficit with the national debt.", "ad_as"],
        ["3.7", "Supply-side policies", "Explain market-based and interventionist supply-side policies, how they shift LRAS (and AD), and evaluate them, including their effects on equity.", "Showing only AD shifting for a supply-side policy.", "ad_as"],
      ] },
      { n: 9, title: "International Trade", unit: "Unit 4: The global economy", sections: [
        ["4.1", "Benefits of international trade", "Explain the gains from trade, specialisation and absolute and comparative advantage (HL: calculate it from opportunity costs and show it on PPCs), and the role of the WTO.", "Thinking a country with an absolute advantage in everything gains nothing from trade.", "ppc"],
        ["4.2", "Types of trade protection", "Show and evaluate tariffs, quotas, subsidies to domestic producers and administrative barriers, with their effects on consumers, producers, government and welfare; HL: calculate the effects.", "Forgetting that a tariff raises the domestic price for consumers too.", "market"],
        ["4.3", "Arguments for and against trade control", "Weigh the arguments for protection (infant industries, jobs, national security, anti-dumping, the balance of payments) against its costs (retaliation, inefficiency, higher prices).", "Accepting 'it saves jobs' without asking whose jobs and at what cost."],
        ["4.4", "Economic integration", "Explain preferential trade agreements, trading blocs (free trade areas, customs unions, common markets), monetary union, trade creation and trade diversion.", "Mixing up a free trade area with a customs union (the common external tariff)."],
      ] },
      { n: 10, title: "Exchange Rates and the Balance of Payments", unit: "Unit 4: The global economy", sections: [
        ["4.5", "Exchange rates", "Show how a floating exchange rate is set by demand and supply of a currency, what shifts them, fixed and managed systems, and the effects of appreciation and depreciation; HL: calculate exchange rates and prices in other currencies.", "Saying a stronger currency helps exporters.", "market"],
        ["4.6", "Balance of payments", "Explain the current, capital and financial accounts and how they balance; the causes and consequences of persistent current account deficits and surpluses; HL: the Marshall-Lerner condition and the J-curve.", "Thinking a current account deficit must mean the country is poor."],
      ] },
      { n: 11, title: "Development", unit: "Unit 4: The global economy", sections: [
        ["4.7", "Sustainable development", "Explain sustainable development and the UN Sustainable Development Goals, and the links between poverty and environmental damage.", "Treating sustainability as only an environmental idea."],
        ["4.8", "Measuring development", "Use single indicators (GDP per capita at PPP, health, education) and composite indicators (HDI, IHDI, GII, MPI), and explain why growth and development differ.", "Assuming higher GDP per capita always means higher development."],
        ["4.9", "Barriers to economic growth and development", "Explain poverty traps, inequality, weak institutions, corruption, debt, geography, lack of infrastructure and reliance on primary commodities as barriers.", "Blaming a single cause when barriers reinforce each other."],
        ["4.10", "Growth and development strategies", "Evaluate trade-led strategies, diversification, foreign direct investment, aid, microfinance, fair trade, targeted programmes and good governance.", "Judging a strategy without asking who gains and over what time."],
      ] },
    ],
  },
];

/* ----- What the app can draw exactly, chapter by chapter -----
   For every chapter: the checked diagrams that suit it, what each one is for, and one example.
   The tutor is told these when a section is chosen, and tests/chapters.mjs builds every example
   and checks its numbers. Each entry is [kind, what it is for, an example specification]. */
const CHAPTER_VISUALS = {
  mhf4u: {
    1: [["function_graph", "a polynomial plotted from its equation, with its zeros, turning points and end behaviour (pass features: true)", { functions: [{ expression: "x^3 - 4x" }], features: true, x_min: -4, x_max: 4 }]],
    2: [["sign_chart", "a number line with the sign of f(x) on each interval and the solution of an inequality", { expression: "(x + 2)(x - 1)(x - 3)", relation: ">= 0" }], ["function_graph", "two sides of an equation plotted together, to see where they cross", { functions: [{ expression: "x^3 - 4x" }, { expression: "x" }], x_min: -4, x_max: 4 }]],
    3: [["function_graph", "a rational function with its vertical, horizontal or oblique asymptotes and any holes marked (pass features: true)", { functions: [{ expression: "(2x + 1)/(x - 3)" }], features: true, x_min: -6, x_max: 12 }], ["function_graph", "a hole (removable discontinuity), drawn as an open circle and not as an asymptote", { functions: [{ expression: "(x^2 - 4)/(x - 2)" }], features: true }], ["sign_chart", "sign analysis of a rational expression, with the undefined values marked", { expression: "(x - 1)/(x + 2)", relation: "< 0" }]],
    4: [["unit_circle", "angles in standard position with exact coordinates, in degrees and radians", { angles: [30, 135, 240, 270] }], ["triangle", "a special triangle with exact side ratios", { angles: [30, 60, 90] }]],
    5: [["function_graph", "sine, cosine or tangent curves with a transformed copy, on a π axis", { functions: [{ expression: "sin(x)" }, { expression: "2sin(x - pi/2)" }] }], ["show_demo", "the phase-shift demonstration the student can drag (show_demo with demo: phase_shift)", null]],
    6: [["function_graph", "an exponential and its inverse logarithm, with the asymptote marked (pass features: true)", { functions: [{ expression: "2^x" }, { expression: "ln(x)/ln(2)", label: "y = log₂ x" }], features: true, x_min: -4, x_max: 8, y_min: -4, y_max: 8 }]],
    7: [["function_graph", "an equation solved graphically: plot the difference of the two sides and read its zero", { functions: [{ expression: "2^x - 8" }], x_min: -1, x_max: 5 }]],
    8: [["function_graph", "f, g and a combination or composition of them on one grid", { functions: [{ expression: "x^2", label: "f(x) = x²" }, { expression: "x + 1", label: "g(x) = x + 1" }, { expression: "(x + 1)^2", label: "f(g(x))" }], x_min: -4, x_max: 4 }]],
  },
  mcv4u: {
    1: [["function_graph", "a secant (average rate) and a tangent (instantaneous rate) on the same curve: pass secant: [a, b] and tangent_at: a", { functions: [{ expression: "x^2" }], secant: [1, 3], tangent_at: 1, x_min: -1, x_max: 4 }]],
    2: [["function_graph", "a function with its derivative drawn underneath as a dashed curve (pass show_derivative: true)", { functions: [{ expression: "x^3 - 3x" }], show_derivative: true, x_min: -3, x_max: 3 }]],
    3: [["function_graph", "a full curve sketch: local maxima and minima, inflection points and asymptotes found from the function (pass features: true)", { functions: [{ expression: "x^3 - 3x" }], features: true, x_min: -3, x_max: 3 }], ["sign_chart", "where f′ is positive and negative, to read increasing and decreasing intervals", { expression: "3x^2 - 3" }]],
    4: [["function_graph", "sin x with its derivative, to see that the slope of sine is cosine", { functions: [{ expression: "sin(x)" }], show_derivative: true }]],
    5: [["function_graph", "an exponential or logarithm with a tangent, to read its rate of change", { functions: [{ expression: "e^x" }], tangent_at: 0, x_min: -3, x_max: 3 }]],
    6: [["vectors", "geometric vectors by magnitude and direction, added tip to tail", { vectors: [{ label: "A", magnitude: 3, direction_deg: 0 }, { label: "B", magnitude: 4, direction_deg: 90 }] }]],
    7: [["vectors", "Cartesian vectors in two or three dimensions from their components, with the resultant", { vectors: [{ label: "a", components: [2, 3] }, { label: "b", components: [4, 1] }] }], ["vectors", "vectors in three-space", { vectors: [{ label: "a", components: [1, 2, 2] }, { label: "b", components: [2, 0, 1] }] }]],
    8: [["space3d", "lines and planes in three-space from their vector equations, with where and how they meet worked out", { lines: [{ label: "L1", point: [1, 2, 0], direction: [1, 1, 1] }], planes: [{ label: "π1", normal: [1, 1, 1], d: 6 }] }], ["space3d", "two planes and their line of intersection", { planes: [{ normal: [1, 1, 1], d: 3 }, { normal: [1, -1, 0], d: 0 }] }]],
  },
  sph4u: {
    1: [["motion_graphs", "position, velocity and acceleration graphs that agree with each other, from stages of constant acceleration", { initial_velocity: 0, segments: [{ duration: 4, acceleration: 2 }, { duration: 3, acceleration: 0 }, { duration: 2, acceleration: -4 }] }], ["projectile", "a projectile's path with its range, height and time", { speed: 20, angle_deg: 30, height: 0 }]],
    2: [["free_body", "a free-body diagram with real forces only, and components shown dashed on an incline", { surface: "incline", incline_deg: 30, forces: [{ type: "gravity", magnitude: 49 }, { type: "normal" }, { type: "friction", toward: "up_slope" }], show_components: true }]],
    3: [["circular_motion", "velocity along the tangent and acceleration towards the centre, with v²/r worked out", { radius: 2, speed: 4, mass: 0.5 }]],
    4: [["energy_bars", "energy bar charts at two or more moments, worked out from mass, height and speed and checked for conservation", { mass: 2, states: [{ label: "Top", height: 5, speed: 0 }, { label: "Bottom", height: 0, speed: 9.899 }] }]],
    5: [["collision", "before and after a collision in one line, with momentum checked", { m1: 2, m2: 3, v1: 5, v2: 0, collision: "elastic" }]],
    6: [["orbit", "a satellite in orbit: field lines towards the planet, speed along the tangent, gravity inward", { body: "earth", altitude_m: 400000, satellite_mass_kg: 1000 }]],
    7: [["electric_field", "field lines round charges and between plates, pointing away from positive", { arrangement: "positive" }]],
    8: [["wire_field", "the field round a current-carrying wire by the right-hand rule", { current: "up" }], ["magnetic_force", "the force on a moving charge from velocity and field", { velocity: "right", field: "into_page", charge: "+" }]],
    9: [["ray", "reflection and refraction with exact angles from Snell's law", { optic: "refraction", incident_deg: 30, n1: 1, n2: 1.33 }], ["wave", "a wave drawn from its amplitude and wavelength", { wave: "transverse", amplitude: 2, wavelength: 8, frequency: 5 }], ["interference", "Young's double slits with the fringe spacing worked out", { wavelength_nm: 650, slit_separation_mm: 0.25, screen_distance_m: 2 }], ["show_demo", "the live ripple tank: water waves through one gap, two gaps or past an edge, with Huygens' wavelets (show_demo with demo: ripple_tank)", null]],
    10: [["diffraction", "single-slit diffraction with its wide central maximum", {}], ["diffraction_grating", "a grating's maxima from d sin θ = mλ", { wavelength_nm: 633, lines_per_mm: 600 }], ["thin_film", "thin-film interference with the phase flips accounted for", { n_film: 1.33, n_below: 1, wavelength_nm: 560, thickness_nm: 105.26 }]],
    11: [["function_graph", "how the Lorentz factor γ grows with speed as a fraction of c", { functions: [{ expression: "1/sqrt(1 - x^2)", label: "γ = 1/√(1 − v²/c²)" }], x_min: 0, x_max: 0.99, y_min: 0, y_max: 8 }]],
    12: [["energy_levels", "an atom's allowed energy levels and the photon for each jump", { transitions: [{ from: 3, to: 2 }, { from: 2, to: 1 }] }], ["function_graph", "the photoelectric effect: maximum kinetic energy (eV) against frequency (×10¹⁵ Hz)", { functions: [{ expression: "4.136x - 2.3", label: "Eₖ = hf − W" }], x_min: 0, x_max: 2, y_min: -3, y_max: 6 }]],
  },
  sbi4u: {
    1: [["molecule", "a small molecule with every bond checked: water, to show polarity", { atoms: [{ el: "O" }, { el: "H" }, { el: "H" }], bonds: [{ a: 1, b: 2 }, { a: 1, b: 3 }], formula: "H2O" }], ["concept_map", "the four kinds of biological macromolecule side by side", { layout: "comparison", columns: [{ title: "Carbohydrates", points: ["Monomer: monosaccharide", "Bond: glycosidic linkage", "Energy and structure"] }, { title: "Proteins", points: ["Monomer: amino acid", "Bond: peptide bond", "Enzymes, transport, support"] }, { title: "Nucleic acids", points: ["Monomer: nucleotide", "Bond: phosphodiester bond", "Store and pass on information"] }] }], ["energy_profile", "how an enzyme lowers the activation energy without changing the overall energy change", { reactants_energy: 40, products_energy: 15, activation_energy: 70, catalysed_activation_energy: 30 }]],
    2: [["cell", "an animal cell with its organelles labelled where they are drawn", { cell: "animal" }], ["cell", "a plant cell, to compare", { cell: "plant" }], ["membrane_transport", "simple diffusion, facilitated diffusion and active transport side by side, each arrow in the right direction", { process: "overview" }], ["membrane_transport", "the sodium-potassium pump: 3 Na⁺ out, 2 K⁺ in, one ATP", { process: "sodium_potassium_pump" }], ["membrane_transport", "osmosis across a selectively permeable membrane", { process: "osmosis" }]],
    3: [["energy_process", "the stages of aerobic cellular respiration and where each happens", { process: "cellular_respiration", level: "grade12" }], ["concept_map", "aerobic respiration against the two kinds of fermentation", { layout: "comparison", columns: [{ title: "Aerobic respiration", points: ["Needs oxygen", "Ends with CO₂ and H₂O", "Most ATP per glucose"] }, { title: "Lactate fermentation", points: ["No oxygen needed", "Pyruvate becomes lactate", "2 ATP, from glycolysis"] }, { title: "Ethanol fermentation", points: ["No oxygen needed", "Makes ethanol and CO₂", "2 ATP, from glycolysis"] }] }]],
    4: [["energy_process", "the two stages of photosynthesis, where each happens and what links them", { process: "photosynthesis", level: "grade12" }], ["concept_map", "the light-dependent and light-independent reactions compared", { layout: "comparison", columns: [{ title: "Light-dependent", points: ["In the thylakoid membranes", "Uses light and water", "Makes ATP, NADPH and O₂"] }, { title: "Light-independent", points: ["In the stroma (Calvin cycle)", "Uses CO₂, ATP and NADPH", "Makes G3P, then glucose"] }] }]],
    5: [["dna", "both strands with complementary bases and antiparallel 5′ and 3′ ends", { sequence: "ATGCCGTA", process: "structure" }], ["dna", "replication: each old strand as the template for a new one", { sequence: "ATGCCGTA", process: "replication" }]],
    6: [["dna", "transcription: the mRNA made from the template strand", { sequence: "ATGGCCTGA", process: "transcription" }], ["dna", "translation: codons read into amino acids from the start codon", { sequence: "ATGGCCAAGTGA", process: "translation" }]],
    7: [["concept_map", "the steps for making recombinant DNA and cloning a gene", { layout: "sequence", nodes: [{ label: "Cut gene and plasmid" }, { label: "Sticky ends pair" }, { label: "Ligase joins them" }, { label: "Bacteria take up plasmid" }, { label: "Select and clone" }] }], ["concept_map", "one cycle of PCR: denature, anneal, extend", { layout: "cycle", nodes: [{ label: "Denature (heat)" }, { label: "Primers anneal" }, { label: "Polymerase extends" }] }]],
    8: [["action_potential", "membrane potential against time: resting, depolarization, repolarization and the refractory period", { threshold_mV: -50 }], ["action_potential", "a stimulus below threshold: no action potential (all-or-none)", { threshold_mV: -50, stimulus: "subthreshold" }], ["body_system", "a reflex arc from receptor to effector", { system: "nervous" }], ["feedback_loop", "a negative feedback loop with sensor, control centre and effector: body temperature", { system: "body_temperature" }]],
    9: [["feedback_loop", "insulin and glucagon keeping blood glucose steady", { system: "blood_glucose" }], ["feedback_loop", "hypothalamus, anterior pituitary and thyroid, with thyroxine feeding back", { system: "thyroid" }], ["feedback_loop", "the long-term stress response: ACTH and cortisol", { system: "cortisol" }]],
    10: [["nephron", "one nephron with filtration, reabsorption and secretion shown where they happen", {}], ["body_system", "the organs of the excretory system in order", { system: "urinary" }], ["feedback_loop", "ADH and water balance", { system: "water_balance" }]],
    11: [["population_growth", "exponential (J-shaped) and logistic (S-shaped) growth on one graph, with the carrying capacity", { model: "both", initial: 10, rate: 0.5, carrying_capacity: 1000, time: 20 }], ["population_growth", "logistic growth on its own, fastest at half the carrying capacity", { model: "logistic", initial: 50, rate: 0.8, carrying_capacity: 500, time: 15 }]],
    12: [["population_growth", "the shape of exponential growth, with example numbers (not real census data)", { model: "exponential", initial: 100, rate: 0.2, time: 15 }]],
  },
  ibecon: {
    1: [["ppc", "a production possibilities curve with efficient, inefficient and unattainable points and the opportunity cost of a move along it", { x_good: "Capital goods", y_good: "Consumer goods", x_max: 100, y_max: 80, points: [{ label: "A", x: 40, y: 73.3 }, { label: "B", x: 80, y: 48 }, { label: "C", x: 30, y: 30 }] }], ["ppc", "economic growth as an outward shift of the PPC", { x_good: "Capital goods", y_good: "Consumer goods", x_max: 100, y_max: 80, new_x_max: 120, new_y_max: 96 }]],
    2: [["market", "demand and supply from IB's Qd = a − bP and Qs = c + dP, with the equilibrium worked out", { demand: { a: 100, b: 10 }, supply: { c: -20, d: 10 } }], ["market", "a shift in demand or supply and the new equilibrium", { demand: { a: 100, b: 10 }, supply: { c: -20, d: 10 }, new_demand: { a: 120, b: 10 } }], ["market", "consumer and producer surplus shaded", { demand: { a: 100, b: 10 }, supply: { c: -20, d: 10 }, show_surplus: true }]],
    3: [["market", "a demand line with two prices, to compare total revenue and PED at different points", { demand: { a: 100, b: 10 }, supply: { c: -20, d: 10 }, new_supply: { c: -40, d: 10 } }]],
    4: [["market", "an indirect tax: consumer and producer burden, government revenue and welfare loss", { demand: { a: 100, b: 10 }, supply: { c: -20, d: 10 }, tax: 2 }], ["market", "a subsidy and what it costs the government", { demand: { a: 100, b: 10 }, supply: { c: -20, d: 10 }, subsidy: 2 }], ["market", "a maximum price and the shortage it causes", { demand: { a: 100, b: 10 }, supply: { c: -20, d: 10 }, price_ceiling: 4 }], ["market", "a minimum price and the surplus it causes", { demand: { a: 100, b: 10 }, supply: { c: -20, d: 10 }, price_floor: 8 }]],
    5: [["market", "a negative production externality: MSC above MPC, overproduction and the welfare loss", { demand: { a: 100, b: 10 }, supply: { c: -20, d: 10 }, externality: { type: "negative_production", per_unit: 2 } }], ["market", "a positive consumption externality: MSB above MPB and underconsumption", { demand: { a: 100, b: 10 }, supply: { c: -20, d: 10 }, externality: { type: "positive_consumption", per_unit: 2 } }]],
    6: [["ad_as", "the neoclassical AD/AS model with LRAS at full employment, and a shift", { model: "neoclassical", start: "full_employment", shifts: [{ curve: "AD", direction: "right" }] }], ["ad_as", "the Keynesian AS curve and what an AD shift does in each part of it", { model: "keynesian", start: "recession", shifts: [{ curve: "AD", direction: "right" }] }]],
    7: [["lorenz", "a Lorenz curve from income shares, with the Gini coefficient worked out", { shares: [5, 10, 15, 25, 45] }], ["lorenz", "income before and after taxes and transfers, to show redistribution", { shares: [5, 10, 15, 25, 45], label: "Before tax", compare: { shares: [8, 13, 17, 24, 38], label: "After tax" } }]],
    8: [["ad_as", "expansionary demand-side policy closing a recessionary gap", { model: "neoclassical", start: "recessionary_gap", shifts: [{ curve: "AD", direction: "right" }] }], ["ad_as", "supply-side policy shifting LRAS right", { model: "neoclassical", start: "full_employment", shifts: [{ curve: "LRAS", direction: "right" }, { curve: "SRAS", direction: "right" }] }]],
    9: [["ppc", "comparative advantage: one country's straight-line PPC", { x_good: "Wheat", y_good: "Cloth", x_max: 100, y_max: 50, shape: "straight", points: [{ label: "A", x: 60, y: 20 }] }], ["market", "a tariff on imports as a per-unit tax on supply", { demand: { a: 100, b: 10 }, supply: { c: -20, d: 10 }, tax: 2, quantity_label: "Quantity of imports" }]],
    10: [["market", "the market for a currency: demand and supply set the exchange rate, and a shift appreciates or depreciates it", { demand: { a: 100, b: 20 }, supply: { c: 10, d: 25 }, new_demand: { a: 127, b: 20 }, price_label: "Price of €1 in $", quantity_label: "Quantity of € (billions)" }]],
    11: [["lorenz", "inequality as a barrier to development: two countries' Lorenz curves and Gini coefficients", { shares: [3, 7, 12, 20, 58], label: "Country A", compare: { shares: [8, 13, 17, 23, 39], label: "Country B" } }]],
  },
};
window.CHAPTER_VISUALS = CHAPTER_VISUALS;
const visualsFor = (course, ch) => (CHAPTER_VISUALS[course.id]?.[ch.n] || []);

/* ----- The picker on Learn ----- */
const COURSE_KEY = "cram-course"; // the open chapter, remembered per course
let courseOpen = ""; // which course's bar is open; every course is closed when the page loads
function openChapter(course) { try { return Number(JSON.parse(safeGet(COURSE_KEY) || "{}")[course.id]) || 0; } catch { return 0; } }
function setChapter(course, n) { let all = {}; try { all = JSON.parse(safeGet(COURSE_KEY) || "{}") || {}; } catch { all = {}; } if (typeof all !== "object") all = {}; all[course.id] = n; safeSet(COURSE_KEY, JSON.stringify(all)); }
// Which unit is open, for courses shown by unit (Biology 12). Remembered per course.
const UNIT_KEY = "cram-course-unit";
function openUnit(course) { try { return String(JSON.parse(safeGet(UNIT_KEY) || "{}")[course.id] || ""); } catch { return ""; } }
function setUnit(course, unit) { let all = {}; try { all = JSON.parse(safeGet(UNIT_KEY) || "{}") || {}; } catch { all = {}; } if (typeof all !== "object") all = {}; all[course.id] = unit; safeSet(UNIT_KEY, JSON.stringify(all)); }
const unitsOf = (course) => [...new Set(course.chapters.map((ch) => ch.unit))];
const sectionCount = (course) => course.chapters.reduce((n, ch) => n + ch.sections.length, 0);

/* ----- Progress through a course's sections, from real activity only -----
   Opening a section makes it "In progress". It becomes "Completed" once the student has
   answered two of that section's practice problems correctly (hints allowed, but a problem
   whose solution was revealed without an answer does not count). Nothing is ever marked
   complete just for being opened. Saved with the rest of the study data, so it follows
   the account. */
const PROGRESS_KEY = "cram-course-progress", DONE_AT = 2;
function courseProgressAll() { try { const v = JSON.parse(safeGet(PROGRESS_KEY) || "{}"); return v && typeof v === "object" ? v : {}; } catch { return {}; } }
function sectionState(course, sec) {
  const v = courseProgressAll()[course.id]?.[sec] || {};
  return { asked: Number(v.asked) || 0, right: Number(v.right) || 0, status: (Number(v.right) || 0) >= DONE_AT ? "done" : v.opened || v.asked ? "going" : "new" };
}
function noteSection(course, sec, change) {
  const all = courseProgressAll();
  const mine = (all[course.id] ||= {}), v = (mine[sec] ||= { opened: 0, asked: 0, right: 0 });
  change(v);
  safeSet(PROGRESS_KEY, JSON.stringify(all));
  if (typeof scheduleSync === "function") scheduleSync();
}
// Called by the tutor when the student answers a practice problem that belongs to a course section.
window.courseProgress = (c, right) => {
  const course = COURSES.find((x) => x.code === c?.code);
  if (!course || !c.section || !course.chapters.some((ch) => ch.sections.some((s) => s[0] === c.section))) return;
  noteSection(course, c.section, (v) => { v.opened ||= Date.now(); v.asked = (v.asked || 0) + 1; if (right) v.right = (v.right || 0) + 1; });
  renderCourses();
};
const STATUS_WORD = { done: "Completed", going: "In progress", new: "Not started" };
const doneIn = (course, chapters) => chapters.reduce((n, ch) => n + ch.sections.filter((s) => sectionState(course, s[0]).status === "done").length, 0);
// For a course that follows a named book: where the section sits in it, and what the tutor may and may not say about it.
function sourceLine(course, ch, sec) {
  if (!course.book || !course.pages) return "";
  const all = course.chapters.flatMap((c) => c.sections.map((s) => `${s[0]} ${s[1]} (p. ${course.pages[s[0]]})`)).join("; ");
  return `\nBook: this course follows ${course.book}. ${sec ? `Section ${sec[0]} starts on printed page ${course.pages[sec[0]]}.` : `Chapter ${ch.n} starts on printed page ${course.pages[ch.sections[0][0]]}.`} You have the book's table of contents only, NOT its text, figures or questions. So: teach from your own knowledge at this course's level, using the section's title and outline as the scope; when it helps, tell the student where to read ("In your textbook this is ${course.name}, Section ${sec ? sec[0] : ch.sections[0][0]}, starting on page ${course.pages[sec ? sec[0] : ch.sections[0][0]]}"); never quote the book, never say "the textbook says", never cite a figure, table, question number or any page other than a section's starting page, and never claim a detail is or is not in the book. If asked where a topic is covered, answer from this list of every section and its starting page, and if the topic is not in the list say it is outside this course's sections and that what follows is general knowledge: ${all}. The book is from ${(course.book.match(/\d{4}/) || [""])[0]}: where the science has moved on since (for example in genetic technology or population figures), teach the current understanding and say that it is newer than the book. Never invent statistics; use round example numbers and say they are examples. Make every practice question yourself; never reproduce the book's review questions.${course.id === "sbi4u" ? " Values this course uses: resting membrane potential about −70 mV, threshold close to −50 mV, peak about +40 mV (pass threshold_mV: -50 to action_potential); as many as 36 or 38 ATP per glucose; the names Krebs cycle, lactate fermentation and ethanol fermentation." : ""}`;
}
const where = (course) => (course.system === "IB" ? "IB Diploma" : `Ontario ${course.grade}`);
// How an IB Economics class works, and how IB marks it. In our own words, from the IB guide's structure.
const IB_WAY = "Teach it the way an IB Economics class would: IB definitions in precise words, the standard IB diagram for the idea (drawn with a checked kind, axes fully labelled), and a real-world example from a named country or firm. Use the IB command terms and say which one a question uses: define, outline, explain (cause and effect, with a diagram), analyse, discuss, evaluate (weigh both sides and reach a judgement). Exams: Paper 1 is extended response (a 10-mark explain question, then a 15-mark evaluate question with real-world examples); Paper 2 is data response on a text with calculations; Paper 3 (HL only) is a policy paper with calculations and a recommendation; the internal assessment is a portfolio of three commentaries on news articles, each using a key concept. For evaluation, help the student weigh short versus long run, stakeholders, assumptions and priorities, and end with a supported conclusion. Work one example fully, then check understanding with an exam-style question. ";
function courseRequest(course, ch, sec) {
  // What the tutor is asked, and the outline it gets as background (our own wording).
  if (sec) {
    return {
      ask: `Teach me ${course.name} ${sec[0]}: ${sec[1]}.`,
      title: `${course.code} ${sec[0]} ${sec[1]}`,
      material: `Course: ${where(course)} ${course.name} (${course.code}). ${ch.unit ? `Unit: ${ch.unit}. ` : ""}Chapter ${ch.n}: ${ch.title}. Section ${sec[0]}: ${sec[1]}.\nBy the end the student should be able to: ${sec[2]}\nCommon mistake to address: ${sec[3]}${sec[4] ? `\nThe app can draw this exactly: use draw_diagram with kind "${sec[4]}".` : ""}${visualsFor(course, ch).length ? `\nChecked visuals for this chapter (use them when a picture helps, not for every question):\n${visualsFor(course, ch).map(([k, what]) => `- ${k}: ${what}`).join("\n")}` : ""}\n${course.system === "IB" ? IB_WAY : `Teach it the way an Ontario ${course.code} class would: use the course's notation and vocabulary, start from what earlier sections covered, work one example fully with every step, then check understanding. `}${course.subject === "Economics" ? "" : course.subject === "Physics" ? "Give units and directions with every quantity, and draw a diagram before calculating." : course.subject === "Biology" ? "Use the precise term for each structure and process and say where in the cell or body it happens; for any process, give the stages in order with what goes in and what comes out of each; draw structures and pathways with a checked kind instead of describing them (in a diagram, every label must name the part it points at and every arrow must run the way the substance or signal really moves); answer a request for a definition with the definition, not a whole lesson." : "Plot every function with its formula."}${sourceLine(course, ch, sec)}${course.id === "mcv4u" ? " Write Cartesian vectors in square brackets, [x, y] or [x, y, z]." : ""}`,
    };
  }
  return {
    ask: `Give me an overview of ${course.name} chapter ${ch.n}: ${ch.title}, then ask where I want to start.`,
    title: `${course.code} Chapter ${ch.n}: ${ch.title}`,
    material: `Course: ${where(course)} ${course.name} (${course.code}). Chapter ${ch.n}: ${ch.title}.\nSections:\n${ch.sections.map((s) => `${s[0]} ${s[1]}: ${s[2]}`).join("\n")}\nGive a short map of the chapter and how the sections connect, then ask which section to start with.${sourceLine(course, ch, null)}`,
  };
}
// One bar per course. Opening a bar shows that course's chapters and nothing else;
// opening another closes it, and clicking the open one closes it again.
function coursePanel() {
  let panel = $("courses-panel");
  if (panel) return panel;
  panel = el("div", "courses-panel");
  panel.id = "courses-panel";
  const note = el("p", "courses-note"); note.id = "courses-note";
  const tabs = el("div", "courses-chapters"); tabs.id = "courses-chapters"; tabs.setAttribute("role", "tablist");
  const list = el("div", "courses-sections"); list.id = "courses-sections"; list.hidden = true;
  panel.append(note, tabs, list);
  return panel;
}
function renderCourses() {
  const bars = $("courses-bars");
  if (!bars) return;
  const course = COURSES.find((c) => c.id === courseOpen) || null;
  const focused = bars.contains(document.activeElement) ? document.activeElement.dataset.course : "";
  const panel = coursePanel();
  panel.hidden = !course;
  panel.dataset.course = course ? course.id : ""; // the open panel wears its course's colour
  bars.replaceChildren();
  for (const c of COURSES) {
    const b = el("button", "course-bar");
    b.type = "button";
    b.dataset.course = c.id;
    b.setAttribute("aria-expanded", String(c === course));
    b.setAttribute("aria-controls", "courses-panel");
    const text = el("span", "course-bar-t");
    text.append(el("strong", "", c.name), el("span", "", `${c.code} · ${c.grade} · ${c.byUnit ? `${unitsOf(c).length} units · ` : ""}${c.chapters.length} chapters`));
    if (c.book) text.append(el("span", "course-bar-book", c.book));
    b.append(text);
    b.addEventListener("click", () => { courseOpen = c === course ? "" : c.id; renderCourses(); });
    bars.append(b);
    if (c === course) bars.append(panel); // straight after its own bar, so on a phone it opens underneath it
  }
  if (!course) bars.append(panel);
  if (focused) bars.querySelector(`.course-bar[data-course="${focused}"]`)?.focus({ preventScroll: true });
  if (!course) return;
  const open = openChapter(course);
  panel.setAttribute("aria-label", `${course.name} chapters`);
  $("courses-note").textContent = course.note;
  const tabs = $("courses-chapters");
  const list = $("courses-sections");
  // A course shown by unit lists its units; the open unit shows its chapters, and the open chapter its sections.
  panel.querySelectorAll(".course-unit, .courses-progress").forEach((n) => n.remove());
  const unit = course.byUnit ? openUnit(course) : "";
  const shown = course.byUnit ? course.chapters.filter((ch) => ch.unit === unit) : course.chapters;
  if (course.byUnit) {
    const total = sectionCount(course), done = doneIn(course, course.chapters);
    const sum = el("p", "courses-progress", `${done} of ${total} sections completed. A section is completed once you've answered two of its practice problems correctly.`);
    sum.id = "courses-progress";
    $("courses-note").after(sum);
    let after = sum;
    for (const u of unitsOf(course)) {
      const chs = course.chapters.filter((ch) => ch.unit === u), n = chs.reduce((k, ch) => k + ch.sections.length, 0);
      const b = el("button", "course-unit");
      b.type = "button";
      b.dataset.unit = u;
      b.setAttribute("aria-expanded", String(u === unit));
      const t = el("span", "course-unit-t");
      t.append(el("strong", "", u), el("span", "", `${chs.length} chapters · ${doneIn(course, chs)} of ${n} sections completed`));
      b.append(t);
      b.addEventListener("click", () => { setUnit(course, u === unit ? "" : u); setChapter(course, 0); renderCourses(); });
      after.after(b); after = b;
      if (u === unit) { b.after(tabs, list); after = list; }
    }
  } else if (tabs.previousElementSibling !== $("courses-note")) $("courses-note").after(tabs, list);
  tabs.hidden = course.byUnit && !unit;
  tabs.setAttribute("aria-label", `${course.name} chapters`);
  tabs.replaceChildren(...shown.map((ch) => {
    const b = el("button", "course-ch");
    b.type = "button";
    b.setAttribute("role", "tab");
    b.setAttribute("aria-selected", String(ch.n === open));
    b.append(el("span", "course-ch-n", String(ch.n)), el("span", "course-ch-t", ch.title));
    if (ch.unit) b.title = `Unit: ${ch.unit}`;
    b.addEventListener("click", () => { setChapter(course, ch.n === open ? 0 : ch.n); renderCourses(); });
    return b;
  }));
  const ch = shown.find((c) => c.n === open);
  list.hidden = !ch;
  list.replaceChildren();
  if (!ch) return;
  const go = (sec) => {
    const r = courseRequest(course, ch, sec);
    if (typeof needAccount === "function" && !needAccount("learn with the AI tutor")) return;
    if (sec) noteSection(course, sec[0], (v) => { v.opened ||= Date.now(); });
    window.tutor.teach(r.ask, { title: r.title, material: r.material, course: { code: course.code, name: course.name, grade: course.grade, subject: course.subject, system: course.system || "", unit: ch.unit || "", chapter: ch.n, chapterTitle: ch.title, section: sec ? sec[0] : "", sectionTitle: sec ? sec[1] : "", visuals: [...new Set(visualsFor(course, ch).map(([k]) => k))] } });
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
    const st = sectionState(course, sec[0]), meta = el("span", "course-sec-meta");
    b.dataset.status = st.status;
    if (course.pages?.[sec[0]]) meta.append(el("span", "course-sec-page", `p. ${course.pages[sec[0]]}`));
    if (st.status !== "new" || course.byUnit) meta.append(el("span", `course-sec-status is-${st.status}`, st.status === "going" && st.right ? `In progress · ${st.right} of ${DONE_AT} correct` : STATUS_WORD[st.status]));
    if (meta.childNodes.length) text.append(meta);
    b.addEventListener("click", () => { go(sec); renderCourses(); });
    return b;
  }));
}
renderCourses();
