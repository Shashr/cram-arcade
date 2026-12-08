# What Atlas can draw exactly, chapter by chapter

This table is written out from `CHAPTER_VISUALS` in `curriculum.js`. `tests/chapters.mjs` builds every example below, compares its numbers with values worked out by hand in the test, builds a practice version and searches it for the answer, and draws each one on the real whiteboard.

A visual being listed means the app draws it from numbers and refuses values that break the subject's rules. It does not mean every question in the chapter needs a picture, and it says nothing about what the live voice tutor chooses to say.

## Advanced Functions (MHF4U)

| Ch | Chapter | Checked visuals | What the test checks | Not built |
| --- | --- | --- | --- | --- |
| 1 | Polynomial Functions | `function_graph`: a polynomial plotted from its equation, with its zeros, turning points and end behaviour (pass features: true) | Zeros −2, 0, 2 and turning points (±2/√3, ∓16/(3√3)) of x³ − 4x; no asymptotes or holes reported for a polynomial. |  |
| 2 | Polynomial Equations and Inequalities | `sign_chart`: a number line with the sign of f(x) on each interval and the solution of an inequality<br>`function_graph`: two sides of an equation plotted together, to see where they cross | Zeros −2, 1, 3, the sign on each of the four intervals, and the solution −2 ≤ x ≤ 1 or x ≥ 3. |  |
| 3 | Rational Functions | `function_graph`: a rational function with its vertical, horizontal or oblique asymptotes and any holes marked (pass features: true)<br>`function_graph`: a hole (removable discontinuity), drawn as an open circle and not as an asymptote<br>`sign_chart`: sign analysis of a rational expression, with the undefined values marked | (2x + 1)/(x − 3): vertical asymptote x = 3, horizontal y = 2, no hole. (x² − 4)/(x − 2): a hole at (2, 4) and no asymptote. |  |
| 4 | Trigonometry | `unit_circle`: angles in standard position with exact coordinates, in degrees and radians<br>`triangle`: a special triangle with exact side ratios | Exact values at 30°, 135°, 240°, 270° (√3/2, −√2/2, −√3/2, tan undefined) and radian measures. |  |
| 5 | Trigonometric Functions | `function_graph`: sine, cosine or tangent curves with a transformed copy, on a π axis<br>`show_demo`: the phase-shift demonstration the student can drag (show_demo with demo: phase_shift) | Zeros of sin x at multiples of π; amplitude 2 and the peak at x = π for 2 sin(x − π/2). |  |
| 6 | Exponential and Logarithmic Functions | `function_graph`: an exponential and its inverse logarithm, with the asymptote marked (pass features: true) | 2ˣ crosses y at 1, log₂ x crosses x at 1, and y = 0 is the asymptote of 2ˣ as x → −∞ only. |  |
| 7 | Solving Exponential and Logarithmic Equations | `function_graph`: an equation solved graphically: plot the difference of the two sides and read its zero | 2ˣ − 8 has its only zero at x = 3. | The algebraic steps are written on the board by the tutor; only the graphical solution is drawn by the app. |
| 8 | Combining Functions | `function_graph`: f, g and a combination or composition of them on one grid | f(g(x)) = (x + 1)² has y-intercept 1 and zero at −1, and equals f(g(2)) computed step by step. | Mapping (arrow) diagrams are not built; composition is shown on a graph. |

## Calculus and Vectors (MCV4U)

| Ch | Chapter | Checked visuals | What the test checks | Not built |
| --- | --- | --- | --- | --- |
| 1 | Rates of Change | `function_graph`: a secant (average rate) and a tangent (instantaneous rate) on the same curve: pass secant: [a, b] and tangent_at: a | On x²: secant through (1, 1) and (3, 9) has slope 4; tangent at (1, 1) has slope 2. |  |
| 2 | Derivatives | `function_graph`: a function with its derivative drawn underneath as a dashed curve (pass show_derivative: true) | f′ of x³ − 3x is zero at x = ±1, with a maximum of 2 and a minimum of −2. |  |
| 3 | Curve Sketching | `function_graph`: a full curve sketch: local maxima and minima, inflection points and asymptotes found from the function (pass features: true)<br>`sign_chart`: where f′ is positive and negative, to read increasing and decreasing intervals | Maximum (−1, 2), minimum (1, −2), one inflection point at (0, 0); the sign chart of 3x² − 3 reads + − +. |  |
| 4 | Derivatives of Sinusoidal Functions | `function_graph`: sin x with its derivative, to see that the slope of sine is cosine | sin x has horizontal tangents at ±π/2 and ±3π/2, where its derivative crosses zero. |  |
| 5 | Exponential and Logarithmic Functions | `function_graph`: an exponential or logarithm with a tangent, to read its rate of change | The tangent to eˣ at (0, 1) has slope 1. |  |
| 6 | Geometric Vectors | `vectors`: geometric vectors by magnitude and direction, added tip to tail | 3 east plus 4 north gives 5 at 53.1°. |  |
| 7 | Cartesian Vectors | `vectors`: Cartesian vectors in two or three dimensions from their components, with the resultant<br>`vectors`: vectors in three-space | [2, 3] + [4, 1] = [6, 4], magnitude 7.21, direction 33.7°; [1, 2, 2] + [2, 0, 1] = [3, 2, 3]. |  |
| 8 | Lines and Planes | `space3d`: lines and planes in three-space from their vector equations, with where and how they meet worked out<br>`space3d`: two planes and their line of intersection | (1, 2, 0) + t[1, 1, 1] meets x + y + z = 6 at (2, 3, 1) at 90°; x + y + z = 3 and x − y = 0 meet along [1, 1, −2] through a point that satisfies both. | Three planes at once are not drawn (two at most). |

## Physics (SPH4U)

| Ch | Chapter | Checked visuals | What the test checks | Not built |
| --- | --- | --- | --- | --- |
| 1 | Kinematics | `motion_graphs`: position, velocity and acceleration graphs that agree with each other, from stages of constant acceleration<br>`projectile`: a projectile's path with its range, height and time | Three stages: velocities 8, 8, 0 m/s; displacements 16, 24, 8 m; total 48 m. Projectile at 20 m/s, 30°: range 35.35 m, height 5.10 m, time 2.04 s. | Relative-velocity triangles use the vectors diagram. |
| 2 | Dynamics | `free_body`: a free-body diagram with real forces only, and components shown dashed on an incline | 49 N on a 30° slope: 24.5 N along, 42.4 N into the slope; exactly three real forces, in the right directions. |  |
| 3 | Uniform Circular Motion | `circular_motion`: velocity along the tangent and acceleration towards the centre, with v²/r worked out | 4 m/s at 2 m: a = 8 m/s² towards the centre, net force 4 N for 0.5 kg, period π s, velocity along the tangent. | Banked curves and vertical circles use the free-body diagram; they have no dedicated picture. |
| 4 | Work and Energy | `energy_bars`: energy bar charts at two or more moments, worked out from mass, height and speed and checked for conservation | 2 kg falling 5 m: 98 J gravitational becomes 98 J kinetic; a state that would gain mechanical energy is refused. |  |
| 5 | Momentum and Collisions | `collision`: before and after a collision in one line, with momentum checked | Elastic, 2 kg at 5 m/s into 3 kg at rest: −1 m/s and 4 m/s; momentum 10 kg·m/s and kinetic energy 25 J before and after. |  |
| 6 | Gravitational Fields | `orbit`: a satellite in orbit: field lines towards the planet, speed along the tangent, gravity inward | 400 km Earth orbit: v = √(GM/r) ≈ 7.67 km/s, g ≈ 8.69 N/kg, T ≈ 92 min; field lines towards the planet. | Elliptical orbits and potential-energy graphs are not built. |
| 7 | Electric Fields | `electric_field`: field lines round charges and between plates, pointing away from positive | Field lines leave a positive charge. | Field-strength numbers and potential are worked on the board; the picture shows field lines only. |
| 8 | Magnetic Fields | `wire_field`: the field round a current-carrying wire by the right-hand rule<br>`magnetic_force`: the force on a moving charge from velocity and field | Current up: field into the page on the right, out on the left. v right, B into the page, positive charge: force up. | Solenoids and the motor are not drawn exactly. |
| 9 | Waves and Light | `ray`: reflection and refraction with exact angles from Snell's law<br>`wave`: a wave drawn from its amplitude and wavelength<br>`interference`: Young's double slits with the fringe spacing worked out | Snell's law, 30° air to water: 22.1°, towards the normal. v = fλ = 40; double-slit Δx = λL/d = 5.2 mm. | Standing waves use the wave diagram's harmonic option; polarization has no picture. |
| 10 | Applications of the Wave Nature of Light | `diffraction`: single-slit diffraction with its wide central maximum<br>`diffraction_grating`: a grating's maxima from d sin θ = mλ<br>`thin_film`: thin-film interference with the phase flips accounted for | Single slit: semicircular wavefronts, wavelength unchanged. Grating 600 lines/mm at 633 nm: 22.3°, highest order 2. Soap film: thinnest bright film λ/4n = 105 nm with one phase flip. |  |
| 11 | Relativity | `function_graph`: how the Lorentz factor γ grows with speed as a fraction of c | γ = 1 at rest, 1.25 at 0.6c, 1.667 at 0.8c. | Spacetime diagrams, light clocks and length-contraction pictures are not built; only the γ graph is. |
| 12 | Quantum Mechanics | `energy_levels`: an atom's allowed energy levels and the photon for each jump<br>`function_graph`: the photoelectric effect: maximum kinetic energy (eV) against frequency (×10¹⁵ Hz) | Hydrogen 3 → 2: 1.89 eV, 656 nm, visible. 2 → 1: 10.2 eV, 122 nm, ultraviolet. Photoelectric threshold at W/h. | Probability distributions use the orbitals diagram; the Standard Model has no picture. |
