/* ---------- The boss roster ----------
   Loaded after app.js. The four original bosses live in app.js; these eight join them. Each
   has its own drawing, arena, lines and a rule of its own on top of a family of rules:

     exam family    right answers do damage (hearts, a timer per question)
     clock family   one clock for the whole fight, energy and attacks

   A boss's twist is a few small functions the fight calls at fixed moments (see bossAnswer
   and nextBossQuestion in app.js): turn() before a question, onRight()/onWrong() after an
   answer, damage() to change a hit, status() for the line under its health, mech() for its
   own controls. Nothing here changes the rules of the original four.

   Every boss is drawn from the same named parts, so the fight animates them all the same
   way: .b-aura, .b-arm (swings on attack), .b-body, .brows, .eye/.pupil, and three mouths
   (.m-idle, .m-roar, .m-hurt). Parts marked .ol get the dark cartoon outline. */

const FACE = (y, { gap = 24, r = 11, brow = 1 } = {}) => `
    <g class="brows"><path class="brow brow-l" d="M${100 - gap - 16} ${y - 20 - brow * 4} L${100 - gap + 12} ${y - 14}"/><path class="brow brow-r" d="M${100 + gap + 16} ${y - 20 - brow * 4} L${100 + gap - 12} ${y - 14}"/></g>
    <ellipse class="eye" cx="${100 - gap}" cy="${y}" rx="${r}" ry="${r + 1}"/><ellipse class="eye" cx="${100 + gap}" cy="${y}" rx="${r}" ry="${r + 1}"/>
    <circle class="pupil" cx="${100 - gap + 3}" cy="${y + 2}" r="${(r * 0.42).toFixed(1)}"/><circle class="pupil" cx="${100 + gap - 3}" cy="${y + 2}" r="${(r * 0.42).toFixed(1)}"/>`;
const MOUTHS = (y, w = 30) => `
    <g class="mouth m-idle"><path class="maw" d="M${100 - w} ${y} Q100 ${y + 12} ${100 + w} ${y} Q100 ${y + 20} ${100 - w} ${y} Z"/></g>
    <g class="mouth m-roar"><path class="maw" d="M${100 - w - 4} ${y - 4} H${100 + w + 4} L${100 + w - 6} ${y + 30} H${100 - w + 6} Z"/><path class="teeth" d="M${100 - w + 2} ${y - 4} l6 11 l6 -11 z M94 ${y - 4} l6 11 l6 -11 z M${100 + w - 14} ${y - 4} l6 11 l6 -11 z"/></g>
    <g class="mouth m-hurt"><ellipse class="maw" cx="100" cy="${y + 8}" rx="13" ry="10"/></g>`;

Object.assign(BOSS_ART, {
  phantom: `
<svg viewBox="0 0 200 220" aria-hidden="true">
  <circle class="b-aura" cx="100" cy="116" r="96"/>
  <g class="b-arm b-arm-l"><path class="ol" fill="#e9e4ff" d="M46 108 C20 100 6 120 16 142 C24 132 36 130 48 136 Z"/></g>
  <g class="b-arm b-arm-r"><path class="ol" fill="#e9e4ff" d="M154 108 C180 100 194 120 184 142 C176 132 164 130 152 136 Z"/><g transform="rotate(12 176 152)"><rect class="ol" fill="#ffffff" x="160" y="130" width="32" height="40" rx="2"/><path fill="none" stroke="#8d86b8" stroke-width="2.5" stroke-linecap="round" d="M167 141h18M167 149h18M167 157h9"/><path fill="none" stroke="#d92d3f" stroke-width="3" stroke-linecap="round" d="M181 156c0-4 6-4 6 0c0 3-3 3-3 6M184 166v.5"/></g></g>
  <g class="b-body">
    <path class="ol" fill="#f5f2ff" d="M38 98 C38 36 162 36 162 98 V200 L144 184 L124 202 L100 184 L76 202 L56 184 L38 200 Z"/>
    <path fill="#cfc6f0" opacity=".75" d="M144 70 C156 82 162 92 162 98 V200 L146 186 Z"/>
    <path class="ol" fill="#2b1f66" d="M62 44 L100 26 L138 44 L100 60 Z"/><path fill="none" stroke="#ffc93c" stroke-width="3" stroke-linecap="round" d="M132 46 V66"/><circle fill="#ffc93c" cx="132" cy="70" r="4"/>
    ${FACE(108, { gap: 24, r: 12 })}
    ${MOUTHS(140, 22)}
  </g>
</svg>`,
  sloth: `
<svg viewBox="0 0 200 220" aria-hidden="true">
  <circle class="b-aura" cx="100" cy="124" r="96"/>
  <ellipse class="ol" fill="#7fb7ff" cx="100" cy="200" rx="86" ry="18"/>
  <g class="b-arm b-arm-l"><path class="limb" d="M50 126 C22 132 16 168 30 190"/><path fill="none" stroke="#f1e3d0" stroke-width="5" stroke-linecap="round" d="M24 188 l-6 10 M30 191 l-2 11 M36 190 l3 10"/></g>
  <g class="b-arm b-arm-r"><path class="limb" d="M150 126 C178 132 184 168 170 190"/><path fill="none" stroke="#f1e3d0" stroke-width="5" stroke-linecap="round" d="M176 188 l6 10 M170 191 l2 11 M164 190 l-3 10"/></g>
  <g class="b-body">
    <path class="ol" fill="#a47551" d="M38 138 C38 96 62 70 100 70 C138 70 162 96 162 138 V176 C162 196 38 196 38 176 Z"/>
    <ellipse fill="#c69c72" cx="100" cy="164" rx="40" ry="24"/>
    <ellipse class="ol" fill="#f1e3d0" cx="100" cy="112" rx="50" ry="40"/>
    <path fill="#6b4226" d="M54 104 C62 92 86 92 92 108 C84 122 62 124 54 104 Z M146 104 C138 92 114 92 108 108 C116 122 138 124 146 104 Z"/>
    ${FACE(108, { gap: 26, r: 9, brow: 0 })}
    <path fill="#6b4226" d="M92 122 h16 l-8 9 z"/>
    ${MOUTHS(136, 18)}
    <path class="lid" fill="#6b4226" d="M63 100 h22 v7 h-22 z M115 100 h22 v7 h-22 z"/>
  </g>
  <g class="zzz" fill="#cfe4ff" font-family="var(--sign)"><text x="150" y="60" font-size="20">z</text><text x="166" y="42" font-size="15">z</text><text x="178" y="28" font-size="11">z</text></g>
</svg>`,
  dragon: `
<svg viewBox="0 0 200 220" aria-hidden="true">
  <circle class="b-aura" cx="100" cy="120" r="98"/>
  <g class="b-arm b-arm-l"><path class="ol" fill="#c0392b" d="M52 110 L4 62 L20 108 L2 116 L26 132 L12 152 L50 146 Z"/><path fill="#ff8a65" d="M48 114 L16 78 L26 112 L14 118 L32 130 L24 144 L48 140 Z"/></g>
  <g class="b-arm b-arm-r"><path class="ol" fill="#c0392b" d="M148 110 L196 62 L180 108 L198 116 L174 132 L188 152 L150 146 Z"/><path fill="#ff8a65" d="M152 114 L184 78 L174 112 L186 118 L168 130 L176 144 L152 140 Z"/></g>
  <g class="b-body">
    <path class="ol" fill="#e74c3c" d="M52 214 C40 170 54 132 100 132 C146 132 160 170 148 214 Z"/>
    <path class="ol" fill="#ffd59a" d="M78 214 C74 184 84 162 100 162 C116 162 126 184 122 214 Z"/><path fill="none" stroke="#e0a45c" stroke-width="2.5" d="M82 182 h36 M80 198 h40"/>
    <path class="ol" fill="#ffc93c" d="M62 58 L48 20 L76 48 Z M138 58 L152 20 L124 48 Z"/>
    <path class="ol" fill="#e74c3c" d="M46 96 C46 50 154 50 154 96 C154 124 138 146 100 146 C62 146 46 124 46 96 Z"/>
    <path class="ol" fill="#f2705e" d="M70 118 C70 104 130 104 130 118 C130 140 118 150 100 150 C82 150 70 140 70 118 Z"/>
    <circle fill="#0d0726" cx="90" cy="116" r="3"/><circle fill="#0d0726" cx="110" cy="116" r="3"/>
    ${FACE(88, { gap: 26, r: 10 })}
    ${MOUTHS(128, 20)}
  </g>
</svg>`,
  bat: `
<svg viewBox="0 0 200 220" aria-hidden="true">
  <circle class="b-aura" cx="100" cy="116" r="96"/>
  <g class="b-arm b-arm-l"><path class="ol" fill="#4b2a7a" d="M60 104 C36 70 14 66 2 78 C14 84 14 98 8 108 C20 104 28 114 26 128 C38 120 48 126 52 140 Z"/></g>
  <g class="b-arm b-arm-r"><path class="ol" fill="#4b2a7a" d="M140 104 C164 70 186 66 198 78 C186 84 186 98 192 108 C180 104 172 114 174 128 C162 120 152 126 148 140 Z"/><g transform="rotate(8 170 170)"><path class="ol" fill="#ffffff" d="M156 150 h30 l-4 34 h-22 z"/><rect class="ol" fill="#6b4226" x="158" y="158" width="26" height="12"/><path fill="none" stroke="#cfd5e6" stroke-width="3" stroke-linecap="round" d="M164 144 c-4 -6 4 -8 0 -14 M176 144 c-4 -6 4 -8 0 -14"/></g></g>
  <g class="b-body">
    <path class="ol" fill="#6a3fa0" d="M62 66 L54 22 L84 54 Z M138 66 L146 22 L116 54 Z"/><path fill="#ff9ecf" d="M64 56 L60 34 L76 52 Z M136 56 L140 34 L124 52 Z"/>
    <ellipse class="ol" fill="#6a3fa0" cx="100" cy="118" rx="54" ry="62"/>
    <ellipse fill="#8a5fc0" cx="100" cy="150" rx="30" ry="24"/>
    ${FACE(98, { gap: 22, r: 12 })}
    <path fill="#ffd0d6" opacity=".7" d="M66 98 a12 6 0 0 0 24 0 z M110 98 a12 6 0 0 0 24 0 z" transform="translate(0 16)"/>
    ${MOUTHS(134, 20)}
    <path class="teeth fangs" d="M86 134 l5 16 l5 -16 z M104 134 l5 16 l5 -16 z"/>
  </g>
</svg>`,
  bee: `
<svg viewBox="0 0 200 220" aria-hidden="true">
  <circle class="b-aura" cx="100" cy="120" r="96"/>
  <g class="b-arm b-arm-l"><ellipse class="ol wing" fill="#dff4ff" opacity=".85" cx="44" cy="82" rx="38" ry="22" transform="rotate(-28 44 82)"/></g>
  <g class="b-arm b-arm-r"><ellipse class="ol wing" fill="#dff4ff" opacity=".85" cx="156" cy="82" rx="38" ry="22" transform="rotate(28 156 82)"/></g>
  <path class="ol" fill="#0d0726" d="M100 214 l-10 -20 h20 z"/>
  <g class="b-body">
    <ellipse class="ol" fill="#ffc93c" cx="100" cy="150" rx="50" ry="50"/>
    <path fill="#0d0726" d="M54 136 Q100 122 146 136 L149 152 Q100 138 51 152 Z M54 170 Q100 158 146 170 L140 184 Q100 174 60 184 Z"/>
    <circle class="ol" fill="#ffd966" cx="100" cy="84" r="42"/>
    <path fill="none" stroke="#0d0726" stroke-width="4" stroke-linecap="round" d="M82 46 C76 28 66 22 58 22 M118 46 C124 28 134 22 142 22"/><circle fill="#0d0726" cx="56" cy="22" r="5"/><circle fill="#0d0726" cx="144" cy="22" r="5"/>
    <path class="ol" fill="#ffffff" d="M78 46 l8 -16 l14 12 l14 -12 l8 16 z"/><text x="100" y="45" text-anchor="middle" font-size="12" font-family="var(--sign)" fill="#d92d3f">ABC</text>
    ${FACE(84, { gap: 18, r: 10 })}
    ${MOUTHS(104, 14)}
  </g>
</svg>`,
  thief: `
<svg viewBox="0 0 200 220" aria-hidden="true">
  <circle class="b-aura" cx="100" cy="118" r="96"/>
  <g class="b-arm b-arm-l"><path class="limb" d="M58 118 C34 122 24 140 28 160"/><circle class="ol" fill="#f1e3d0" cx="28" cy="164" r="9"/></g>
  <g class="b-arm b-arm-r"><path class="limb" d="M142 118 C166 112 176 96 172 78"/><path class="ol" fill="#b08968" d="M150 40 C150 22 196 22 196 44 C196 66 186 78 172 78 C158 78 150 62 150 40 Z"/><path fill="none" stroke="#0d0726" stroke-width="3" stroke-linecap="round" d="M162 30 C168 36 178 36 184 30"/><text x="173" y="62" text-anchor="middle" font-size="18" font-family="var(--sign)" fill="#0d0726">:</text></g>
  <g class="b-body">
    <rect class="ol" fill="#c9952b" x="44" y="18" width="112" height="14" rx="5"/><rect class="ol" fill="#c9952b" x="44" y="198" width="112" height="14" rx="5"/>
    <path class="ol" fill="#dff4ff" d="M54 32 H146 C146 78 112 100 108 116 C112 132 146 152 146 198 H54 C54 152 88 132 92 116 C88 100 54 78 54 32 Z"/>
    <path class="sand-top" fill="#ffc93c" d="M66 60 H134 C126 82 110 96 100 110 C90 96 74 82 66 60 Z"/>
    <path class="sand-fall" fill="none" stroke="#ffc93c" stroke-width="4" stroke-dasharray="4 6" d="M100 110 V176"/>
    <path fill="#ffc93c" d="M66 198 C70 180 86 172 100 172 C114 172 130 180 134 198 Z"/>
    <path fill="#0d0726" d="M60 48 H140 V66 C120 74 80 74 60 66 Z"/>
    <ellipse class="eye" cx="82" cy="57" rx="9" ry="7"/><ellipse class="eye" cx="118" cy="57" rx="9" ry="7"/><circle class="pupil" cx="84" cy="58" r="3.4"/><circle class="pupil" cx="116" cy="58" r="3.4"/>
    <g class="brows"><path class="brow brow-l" d="M68 44 L92 50"/><path class="brow brow-r" d="M132 44 L108 50"/></g>
    ${MOUTHS(80, 12)}
  </g>
</svg>`,
  bandit: `
<svg viewBox="0 0 200 220" aria-hidden="true">
  <circle class="b-aura" cx="100" cy="118" r="96"/>
  <g class="b-arm b-arm-l"><path class="limb" d="M40 120 C20 124 14 140 18 156"/><circle class="ol" fill="#ffc93c" cx="18" cy="162" r="10"/><text x="18" y="167" text-anchor="middle" font-size="12" font-family="var(--sign)" fill="#0d0726">2x</text></g>
  <g class="b-arm b-arm-r lever"><path fill="none" stroke="#0d0726" stroke-width="9" stroke-linecap="round" d="M160 130 H178 V70"/><path fill="none" stroke="#cfd5e6" stroke-width="4" stroke-linecap="round" d="M160 130 H178 V70"/><circle class="ol" fill="#e74c3c" cx="178" cy="62" r="13"/></g>
  <g class="b-body">
    <path class="ol" fill="#d92d3f" d="M40 62 C40 36 160 36 160 62 V196 C160 206 40 206 40 196 Z"/>
    <path class="ol" fill="#ffc93c" d="M56 26 H144 L152 50 H48 Z"/><text x="100" y="44" text-anchor="middle" font-size="14" font-family="var(--sign)" fill="#0d0726">BONUS</text>
    <rect class="ol" fill="#ffffff" x="52" y="60" width="96" height="46" rx="6"/>
    ${FACE(84, { gap: 22, r: 10 })}
    <rect class="ol" fill="#2b1f66" x="52" y="116" width="96" height="34" rx="6"/>
    <g class="reels" font-family="var(--sign)" font-size="20" text-anchor="middle" fill="#ffc93c"><text x="70" y="141">7</text><text x="100" y="141">7</text><text x="130" y="141">?</text></g>
    <rect class="ol" fill="#0d0726" x="62" y="160" width="76" height="26" rx="5"/>
    ${MOUTHS(164, 26)}
  </g>
</svg>`,
  yeti: `
<svg viewBox="0 0 200 220" aria-hidden="true">
  <circle class="b-aura" cx="100" cy="122" r="98"/>
  <g class="b-arm b-arm-l"><path class="ol" fill="#eaf4ff" d="M50 100 C14 104 4 150 20 186 C30 196 48 192 50 176 C40 156 44 132 60 122 Z"/><path fill="none" stroke="#9cc2e6" stroke-width="3" stroke-linecap="round" d="M22 178 l4 10 M32 182 l2 10 M42 180 l0 10"/></g>
  <g class="b-arm b-arm-r"><path class="ol" fill="#eaf4ff" d="M150 100 C186 104 196 150 180 186 C170 196 152 192 150 176 C160 156 156 132 140 122 Z"/><path fill="none" stroke="#9cc2e6" stroke-width="3" stroke-linecap="round" d="M178 178 l-4 10 M168 182 l-2 10 M158 180 l0 10"/></g>
  <g class="b-body">
    <path class="ol" fill="#f6fbff" d="M44 214 C30 150 44 96 100 96 C156 96 170 150 156 214 Z"/>
    <path fill="#cfe4ff" d="M74 214 C70 176 82 150 100 150 C118 150 130 176 126 214 Z"/>
    <path class="ol" fill="#8fb8de" d="M64 50 C50 40 44 22 52 12 C60 26 70 32 80 36 Z M136 50 C150 40 156 22 148 12 C140 26 130 32 120 36 Z"/>
    <path class="ol" fill="#f6fbff" d="M48 82 C48 30 152 30 152 82 C152 110 134 128 100 128 C66 128 48 110 48 82 Z"/>
    <path class="ol" fill="#9cc2e6" d="M66 78 C66 58 134 58 134 78 C134 104 120 116 100 116 C80 116 66 104 66 78 Z"/>
    ${FACE(82, { gap: 20, r: 9 })}
    ${MOUTHS(98, 18)}
  </g>
</svg>`,
});

// Arenas. Three depths each (far, mid, near) so they can slide against each other, plus
// one or two things that move on their own.
const ARENA = (far, mid, near = "") => `
<svg class="scene-art" viewBox="0 0 800 360" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <rect class="s-wall" width="800" height="360"/>
  <g class="s-far">${far}</g><g class="s-mid">${mid}</g><g class="s-near">${near}</g>
</svg>`;
Object.assign(BOSS_SCENES, {
  phantom: ARENA(
    `<g fill="#1a1440"><path d="M-20 300 V120 h70 v-40 h50 v40 h90 v180 Z M560 300 V90 h60 v-50 h60 v50 h140 v210 Z"/></g><g class="s-flicker" fill="#ffe9a8" opacity=".8"><rect x="90" y="150" width="18" height="26"/><rect x="640" y="130" width="18" height="26"/><rect x="700" y="190" width="18" height="26"/></g>`,
    `<g fill="#2a2160"><path d="M0 360 V250 h800 v110 Z"/><path d="M60 250 v-70 h14 v70 Z M200 250 v-70 h14 v70 Z M340 250 v-70 h14 v70 Z M480 250 v-70 h14 v70 Z M620 250 v-70 h14 v70 Z M760 250 v-70 h14 v70 Z"/><path d="M40 180 h760 v10 H40 Z"/></g><g class="s-drift" fill="#f5f2ff" opacity=".1"><ellipse cx="200" cy="120" rx="150" ry="20"/><ellipse cx="560" cy="170" rx="190" ry="24"/></g>`,
    `<g fill="#0c0828" opacity=".85"><path d="M-10 360 V300 h70 v-18 h44 v18 h20 v60 Z M690 360 V296 h40 v-22 h52 v22 h28 v64 Z"/></g>`),
  sloth: ARENA(
    `<g fill="#17324a"><rect x="60" y="40" width="200" height="170" rx="6"/><rect x="520" y="60" width="230" height="150" rx="6"/></g><g fill="#284e70"><rect x="72" y="52" width="84" height="146"/><rect x="164" y="52" width="84" height="146"/></g><g class="s-drift" fill="#ffffff" opacity=".12"><circle cx="110" cy="90" r="22"/><circle cx="200" cy="130" r="16"/></g><circle fill="#ffe9a8" opacity=".85" cx="636" cy="120" r="34"/>`,
    `<g fill="#21405c"><path d="M300 360 V220 h180 v140 Z"/><rect x="316" y="150" width="148" height="70" rx="10"/></g><g class="s-sway"><path fill="none" stroke="#3f7a5a" stroke-width="8" stroke-linecap="round" d="M720 300 C700 240 740 220 716 170 M720 300 C750 250 730 230 760 190"/></g><rect fill="#7a4f2a" x="700" y="296" width="44" height="36" rx="4"/>`,
    `<g fill="#0c1d2c" opacity=".9"><path d="M0 360 v-40 c40 -30 110 -30 150 0 v40 Z M640 360 v-30 c50 -34 130 -30 170 0 v30 Z"/></g>`),
  dragon: ARENA(
    `<g fill="#3a0f14"><path d="M0 360 L120 130 L210 260 L330 80 L470 280 L590 120 L800 360 Z"/></g><g class="s-flicker" fill="#ff7a1a" opacity=".5"><path d="M300 110 l30 -30 l30 30 Z M570 150 l20 -30 l20 30 Z"/></g>`,
    `<g fill="#57161c"><path d="M0 360 V250 C120 220 220 270 340 240 C470 210 600 270 800 232 V360 Z"/></g><g class="s-lava" fill="#ff9a3c"><path d="M0 330 C120 316 220 340 360 326 C520 310 640 338 800 322 V360 H0 Z"/></g>`,
    `<g fill="#1c0608" opacity=".92"><path d="M-10 360 L40 250 L90 320 L130 280 L170 360 Z M640 360 L690 268 L730 330 L770 240 L810 360 Z"/></g>`),
  bat: ARENA(
    `<circle fill="#fff3c4" opacity=".9" cx="150" cy="90" r="50"/><g fill="#1b1036"><path d="M420 300 V150 l40 -60 l40 60 V300 Z M560 300 V110 l30 -50 l30 50 V300 Z M680 300 V170 l36 -50 l36 50 V300 Z"/></g><g class="s-flicker" fill="#ffd27a" opacity=".85"><rect x="446" y="170" width="14" height="22"/><rect x="582" y="140" width="14" height="22"/><rect x="706" y="196" width="14" height="22"/><rect x="582" y="210" width="14" height="22"/></g>`,
    `<g fill="#2a1a52"><path d="M0 360 V260 h800 v100 Z"/><path d="M40 260 v-90 h220 v90 Z"/></g><g fill="#3c2a70"><rect x="56" y="186" width="188" height="10"/><rect x="56" y="214" width="188" height="10"/><rect x="56" y="242" width="188" height="10"/></g><g class="s-bats" fill="#0d0726"><path d="M330 90 l12 -8 l8 8 l8 -8 l12 8 l-12 2 l-8 8 l-8 -8 Z M520 60 l10 -6 l6 6 l6 -6 l10 6 l-10 2 l-6 6 l-6 -6 Z"/></g>`,
    `<g fill="#0c0620" opacity=".9"><path d="M-10 360 V310 h120 v-26 h30 v26 h40 v50 Z M650 360 V300 h34 v-40 h20 v40 h106 v60 Z"/></g>`),
  bee: ARENA(
    `<g fill="#6b4a12" opacity=".7"><path d="M40 60 l40 -24 l40 24 v46 l-40 24 l-40 -24 Z M120 130 l40 -24 l40 24 v46 l-40 24 l-40 -24 Z M560 40 l40 -24 l40 24 v46 l-40 24 l-40 -24 Z M640 110 l40 -24 l40 24 v46 l-40 24 l-40 -24 Z M480 110 l40 -24 l40 24 v46 l-40 24 l-40 -24 Z"/></g><g class="s-flicker" fill="#ffd966" opacity=".6"><path d="M120 130 l40 -24 l40 24 v46 l-40 24 l-40 -24 Z M560 40 l40 -24 l40 24 v46 l-40 24 l-40 -24 Z"/></g>`,
    `<g fill="#8a5f16"><path d="M0 360 V266 C160 246 300 280 420 262 C560 242 680 276 800 258 V360 Z"/></g><g class="s-sway"><path fill="none" stroke="#3f8f4a" stroke-width="7" stroke-linecap="round" d="M90 280 V200 M690 276 V190"/><circle fill="#ffffff" cx="90" cy="190" r="18"/><circle fill="#ffc93c" cx="90" cy="190" r="8"/><circle fill="#ff9ecf" cx="690" cy="180" r="18"/><circle fill="#ffc93c" cx="690" cy="180" r="8"/></g>`,
    `<g fill="#3a2706" opacity=".9"><path d="M-10 360 V320 c60 -30 130 -20 180 6 v34 Z M620 360 V326 c70 -34 150 -24 190 0 v34 Z"/></g>`),
  thief: ARENA(
    `<g fill="#3d2c12"><path d="M0 360 L160 150 L320 360 Z M300 360 L520 90 L740 360 Z"/></g><circle class="s-flicker" fill="#ffe9a8" opacity=".9" cx="660" cy="70" r="40"/>`,
    `<g fill="#5c4219"><path d="M0 360 V270 C140 240 260 286 400 262 C540 238 660 280 800 256 V360 Z"/></g><g class="s-drift" fill="#ffd98a" opacity=".16"><ellipse cx="240" cy="230" rx="200" ry="14"/><ellipse cx="620" cy="250" rx="160" ry="12"/></g><g fill="#c9952b"><rect x="96" y="200" width="16" height="66"/><rect x="88" y="192" width="32" height="10"/><rect x="700" y="210" width="16" height="56"/><rect x="692" y="202" width="32" height="10"/></g>`,
    `<g fill="#241807" opacity=".9"><path d="M-10 360 V318 c50 -22 110 -18 160 4 v38 Z M640 360 V322 c60 -26 130 -22 170 0 v38 Z"/></g>`),
  bandit: ARENA(
    `<g fill="#3a0d2c"><rect x="40" y="40" width="720" height="200" rx="8"/></g><g class="s-bulbs" fill="#ffc93c"><circle cx="70" cy="56" r="7"/><circle cx="170" cy="56" r="7"/><circle cx="270" cy="56" r="7"/><circle cx="370" cy="56" r="7"/><circle cx="470" cy="56" r="7"/><circle cx="570" cy="56" r="7"/><circle cx="670" cy="56" r="7"/><circle cx="730" cy="56" r="7"/></g><g class="s-flicker" fill="#ff5fa8" opacity=".85" font-family="var(--sign)" font-size="54"><text x="110" y="160">WIN</text><text x="560" y="160">2x</text></g>`,
    `<g fill="#521542"><path d="M0 360 V260 h800 v100 Z"/></g><g fill="#7a2463"><rect x="60" y="190" width="70" height="80" rx="8"/><rect x="670" y="190" width="70" height="80" rx="8"/></g><g class="s-coins" fill="#ffc93c"><circle cx="95" cy="176" r="10"/><circle cx="705" cy="176" r="10"/></g>`,
    `<g fill="#1f0518" opacity=".9"><path d="M-10 360 V314 h150 v46 Z M660 360 V314 h150 v46 Z"/></g>`),
  yeti: ARENA(
    `<g fill="#1c3c5c"><path d="M0 360 L150 110 L250 250 L390 60 L540 270 L660 140 L800 360 Z"/></g><g fill="#eaf4ff" opacity=".9"><path d="M150 110 L186 162 L160 152 L140 170 L120 158 Z M390 60 L432 124 L404 112 L380 132 L356 112 Z M660 140 L690 190 L664 180 L640 196 Z"/></g>`,
    `<g fill="#2c5a84"><path d="M0 360 V262 C130 236 250 280 400 254 C550 228 680 276 800 250 V360 Z"/></g><g class="s-sway" fill="#cfe4ff"><path d="M90 268 l14 -50 l14 50 Z M120 268 l10 -34 l10 34 Z M680 262 l14 -56 l14 56 Z M712 262 l10 -36 l10 36 Z"/></g>`,
    `<g fill="#eaf4ff" opacity=".95"><path d="M-10 360 V326 c60 -26 140 -22 190 2 v32 Z M610 360 V330 c70 -30 160 -24 200 0 v30 Z"/></g>`),
});

const HEAL = (b, amount) => { const got = Math.min(b.max - b.hp, Math.round(amount)); b.hp += got; return got; };
Object.assign(BOSS_TYPES, {
  phantom: {
    fam: "exam", name: () => "The Pop Quiz Phantom", tagline: "It strikes when you least expect it. Expect it.",
    rules: [
      "Right answers hit it. Fast ones are <strong>critical hits</strong>.",
      "Every 4th question is a <strong>pop quiz</strong>: half the time, but a right answer does <strong>triple damage</strong>.",
      `A wrong answer or running out of time costs a heart. You have ${BOSS.hearts}.`,
    ],
    turn: (b) => (b.round % 4 === 0 ? { cls: "ambush", kind: "Pop quiz", label: "Pop quiz! Half the time, triple damage", time: 0.5, dmg: 3, hit: "Pop quiz aced!" } : null),
  },
  sloth: {
    fam: "exam", noEnrage: true, timeScale: 1.15, name: () => "The Procrastinator", tagline: "It's in no hurry. That's the problem.",
    rules: [
      "Right answers hit it, and it never speeds up.",
      "But take more than <strong>half the timer</strong> to answer and it naps, <strong>healing 60</strong> while you think.",
      `A wrong answer costs a heart. You have ${BOSS.hearts}.`,
    ],
    onRight: (b, { left }) => { if (left >= 0.5) return ""; const got = HEAL(b, 60); return got ? `It napped while you thought: +${got} health for it.` : ""; },
    status: (b) => (b.active ? "Answer in the first half of the timer" : ""),
  },
  dragon: {
    fam: "exam", hearts: 4, name: () => "The Curve Dragon", tagline: "It breathes in before it breathes fire. Watch for it.",
    rules: [
      "Right answers hit it. Fast ones are <strong>critical hits</strong>.",
      "Every 3rd question it <strong>breathes in</strong>. Get that one right and you send the fire back for <strong>2.5x damage</strong>.",
      "Get a fire question wrong and it costs <strong>2 hearts</strong>. You have 4.",
    ],
    turn: (b) => (b.round % 3 === 0 ? { cls: "breath", kind: "Fire breath", label: "It's breathing in. Get this one right!", dmg: 2.5, hearts: 2, crit: true, hit: "Fire sent back!" } : null),
  },
  bat: {
    fam: "exam", name: () => "The All-Nighter", tagline: "It feeds on your mistakes.",
    rules: [
      "Right answers hit it. Fast ones are <strong>critical hits</strong>.",
      "A wrong answer costs a heart <strong>and</strong> it drains back 12% of its health.",
      `Get <strong>4 right in a row</strong> and you win a heart back. You have ${BOSS.hearts}.`,
    ],
    onRight: (b) => { if (b.combo % 4 !== 0 || b.hearts >= b.maxHearts) return ""; b.hearts++; return "Four in a row: a heart back."; },
    onWrong: (b) => { const got = HEAL(b, b.max * 0.12); return got ? `It drained ${got} health back.` : ""; },
  },
  bee: {
    fam: "exam", typedOnly: true, timeScale: 1.5, name: () => "The Spelling Bee", tagline: "No options. Type every answer.",
    rules: [
      "There are <strong>no options</strong> in this fight: you type every answer.",
      "Typed answers sting harder: <strong>50% more damage</strong> than usual. Small typos are forgiven.",
      `A wrong answer or running out of time costs a heart. You have ${BOSS.hearts}, and extra time to type.`,
    ],
    damage: (d) => d * 1.2,
  },
  thief: {
    fam: "clock", clock: { ms: 60_000, bonusMs: 3000, wrongPenaltyMs: 6000, hpPerQuestion: 70 }, name: () => "The Time Thief", tagline: "It stole a third of your clock. Win it back.",
    rules: [
      "You only have <strong>60 seconds</strong>. No hearts: time is your life.",
      "Every right answer <strong>wins back 3 seconds</strong> and charges energy (2 if you're quick).",
      "Spend energy on an attack: <strong>Jab</strong> (1), <strong>Slam</strong> (3) or <strong>Brain Blast</strong> (5).",
      "A wrong answer costs 6 seconds.",
    ],
  },
  bandit: {
    fam: "exam", hearts: 4, name: () => "The Double-or-Nothing Bandit", tagline: "How sure are you? Bet on it.",
    rules: [
      "Before each answer, choose your bet: <strong>Safe</strong> or <strong>Double</strong>.",
      "Double does <strong>2.2x damage</strong> if you're right, and costs <strong>2 hearts</strong> if you're wrong.",
      "Safe is a normal hit, and a miss costs 1 heart. You have 4.",
    ],
    damage: (d, b) => d * (b.stake > 1 ? 2.2 : 1),
    status: (b) => (b.stake > 1 ? "Betting double: 2.2x damage, 2 hearts at risk" : "Playing it safe"),
    mech(box, b) {
      if (!box.querySelector(".stakes")) {
        const row = el("div", "stakes");
        row.setAttribute("role", "radiogroup");
        row.setAttribute("aria-label", "Your bet on the next answer");
        for (const [n, name, note] of [[1, "Safe", "Normal hit. A miss costs 1 heart."], [2, "Double", "2.2x damage. A miss costs 2 hearts."]]) {
          const btn = el("button", `stake stake-${n}`);
          btn.type = "button";
          btn.setAttribute("role", "radio");
          btn.dataset.stake = String(n);
          btn.append(el("strong", "", name), el("span", "", note));
          btn.addEventListener("click", () => { if (!b.active || b.locked) return; b.stake = n; fx.play("click"); updateBossHud(); });
          row.append(btn);
        }
        box.append(row);
      }
      box.querySelectorAll(".stake").forEach((btn) => { btn.setAttribute("aria-checked", String(Number(btn.dataset.stake) === b.stake)); btn.disabled = !b.active; });
    },
  },
  yeti: {
    fam: "exam", noTimer: true, noEnrage: true, hpScale: 1.6, name: () => "The Brain Freeze Yeti", tagline: "No clock. Just don't break your streak.",
    rules: [
      "There's <strong>no timer</strong>. Take your time.",
      "Your hits <strong>snowball</strong>: 60, then 120, 240, 480... doubling with every right answer in a row.",
      `One wrong answer melts the snowball back to 60 and costs a heart. You have ${BOSS.hearts}.`,
    ],
    damage: (d, b) => Math.min(1920, 60 * 2 ** Math.max(0, b.combo - 1)),
    status: (b) => `Next hit: ${Math.min(1920, 60 * 2 ** b.combo)}`,
  },
});
Object.assign(BOSS_FLAVOR, {
  phantom: { place: "The Haunted Homeroom", intro: "Surprise. Clear your desks.", taunts: ["Boo. Wrong.", "Didn't see that coming?", "Pencils only."], phase2: "You studied? Unfair.", phase3: "This was meant to be a surprise!", hurt: ["Eek!", "Who told you?"] },
  sloth: { place: "The Comfy Couch", intro: "We'll start... in a minute.", taunts: ["Later.", "Five more minutes.", "Tomorrow's fine."], phase2: "Why are you rushing?", phase3: "Fine. I'm up. I'm up.", hurt: ["Hey, I was resting.", "Rude."] },
  dragon: { place: "The Grading Volcano", intro: "I set the curve. In fire.", taunts: ["Scorched.", "Below the curve.", "Too hot for you?"], phase2: "You're raising the average!", phase3: "My curve! My beautiful curve!", hurt: ["Ow, my snout!", "That burned!"] },
  bat: { place: "The Midnight Library", intro: "Still awake? Good. So am I.", taunts: ["Delicious mistake.", "Stay up a little longer.", "One more coffee."], phase2: "You should be tired by now.", phase3: "The sun's coming up!", hurt: ["My wings!", "Too bright!"] },
  bee: { place: "The Honeycomb Stage", intro: "Your word is... everything.", taunts: ["Bzzt. Misspelled.", "Could you use it in a sentence?", "That is incorrect."], phase2: "Language of origin: panic.", phase3: "Spell 'mercy'!", hurt: ["Ouch!", "My stripes!"] },
  thief: { place: "The Sands of Time", intro: "I took a little off the top.", taunts: ["Mine now.", "Running low?", "Tick. Gone."], phase2: "Give that back!", phase3: "My hours! My minutes!", hurt: ["My sand!", "Careful, that's glass!"] },
  bandit: { place: "The Bonus Round", intro: "Feeling lucky? Feeling sure?", taunts: ["House wins.", "Should've played safe.", "Bold. Wrong, but bold."], phase2: "Beginner's luck.", phase3: "Nobody beats the house!", hurt: ["My jackpot!", "Tilt! Tilt!"] },
  yeti: { place: "The Frozen Summit", intro: "Think slow. Think cold.", taunts: ["Melted.", "Back to a snowflake.", "Brrr. Wrong."], phase2: "That snowball is getting big.", phase3: "Avalanche!", hurt: ["Cold!", "My fur!"] },
});

/* ----- Boss levels -----
   The four original bosses are open to everyone. The others open as your level goes up
   (your level comes from tickets earned, the same one shown beside your tickets). A boss
   you've already beaten stays open whatever your level. */
const BOSS_LEVELS = { exam: 1, clock: 1, shield: 1, hydra: 1, phantom: 2, sloth: 2, dragon: 3, bat: 3, bee: 4, thief: 4, bandit: 5, yeti: 6 };
const playerLevel = () => levelFor(player.earned || 0);
const bossNeeds = (type) => BOSS_LEVELS[type] || 1;
const bossOpen = (type) => playerLevel() >= bossNeeds(type) || Boolean(bossWins()[type]);

/* ----- Wins, and the roster screen ----- */
const WINS_KEY = "cram-boss-wins";
const bossWins = () => { try { return JSON.parse(safeGet(WINS_KEY) || "{}") || {}; } catch { return {}; } };
const RANKS = ["B", "A", "S"];
function noteBossWin(type, rank) {
  const wins = bossWins();
  const was = wins[type] || { n: 0, rank: "" };
  wins[type] = { n: was.n + 1, rank: RANKS.indexOf(rank) > RANKS.indexOf(was.rank) ? rank : was.rank };
  safeSet(WINS_KEY, JSON.stringify(wins));
  scheduleSync();
  if (typeof questEvent === "function") {
    questEvent("boss", 1, type);
    if (boss.tune && boss.tune.label !== "Easy") questEvent("bosshard");
  }
}
// Every boss, with which ones you've beaten. Picking one opens its briefing.
function renderBossRoster() {
  if (typeof bossUnlocked === "function" && !bossUnlocked()) return renderBossLocked();
  stopBoss();
  const wins = bossWins();
  const types = Object.keys(BOSS_TYPES);
  const beaten = types.filter((t) => wins[t]).length;
  const body = $("boss-body");
  const wrap = el("div", "roster");
  const head = el("div", "roster-head");
  const L = playerLevel();
  const nextLock = types.filter((t) => !bossOpen(t)).sort((a, b) => bossNeeds(a) - bossNeeds(b))[0];
  const count = el("p", "roster-count", `${beaten} of ${types.length} beaten`);
  const level = el("p", "roster-level");
  level.append(el("strong", "", `You're level ${L}. `), document.createTextNode(nextLock ? `${BOSS_TYPES[nextLock].name()} opens at level ${bossNeeds(nextLock)}: ${Math.max(0, levelStart(bossNeeds(nextLock)) - (player.earned || 0))} more tickets.` : "Every boss is open."));
  head.append(el("h3", "roster-title", "Choose your boss"), count, level);
  const grid = el("div", "roster-grid");
  for (const type of types) {
    const open = bossOpen(type);
    const card = el("button", `roster-card boss-${type}${wins[type] ? " is-beaten" : ""}${open ? "" : " is-locked"}`);
    card.type = "button";
    card.dataset.boss = type;
    const art = el("span", "roster-art");
    art.innerHTML = `<span class="boss-sprite idle">${bossArt(type, 3)}</span>`;
    const text = el("span", "roster-text");
    text.append(el("strong", "", BOSS_TYPES[type].name()), el("span", "roster-place", BOSS_FLAVOR[type].place), el("span", "roster-tag", BOSS_TYPES[type].tagline));
    const badge = el("span", "roster-badge", wins[type] ? `Beaten · best rank ${wins[type].rank || "B"}` : open ? "Not beaten yet" : `Opens at level ${bossNeeds(type)}`);
    const lvl = el("span", "roster-lvl", `Lv ${bossNeeds(type)}`);
    card.append(art, text, badge, lvl);
    if (!open) {
      card.setAttribute("aria-disabled", "true");
      card.setAttribute("aria-label", `${BOSS_TYPES[type].name()}. Locked: opens at level ${bossNeeds(type)}. You are level ${L}.`);
      const lock = el("span", "roster-lock");
      lock.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
      art.append(lock);
    }
    card.addEventListener("click", () => {
      if (!bossOpen(type)) { fx.play("bad"); replay(card, "shake", 400); level.classList.add("is-flash"); setTimeout(() => level.classList.remove("is-flash"), 900); return; }
      fx.play("flip"); renderBossIntro(type);
    });
    grid.append(card);
  }
  wrap.append(head, grid);
  body.replaceChildren(wrap);
  bringIntoView(wrap);
}

/* ----- Depth: the arena's layers slide a little as the pointer moves, and on every hit ----- */
document.addEventListener("pointermove", (e) => {
  const battle = e.target.closest?.(".battle");
  if (!battle || matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduce") return;
  const r = battle.getBoundingClientRect();
  battle.style.setProperty("--px", ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
}, { passive: true });
