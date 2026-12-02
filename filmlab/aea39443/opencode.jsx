// "You Take the Last Penalty in a World Cup Final" — a second-person story film, look "pop", 9:16.
// Narration (one line per scene):
//   0 You have twelve yards, one ball, and a whole country watching.
//   1 World Cup final. Penalty shootout. The last kick is yours.
//   2 Score, and you're a legend. Miss... and they never forget.
//   3 Your legs shake. The keeper is huge. The goal looks tiny.
//   4 But here's the thing. The ball needs about half a second.
//   5 Too fast to react. So the keeper has to guess.
//   6 And keepers almost always dive... left or right.
//   7 So you don't blast it. You run up...
//   8 ...and chip it softly. Straight down the middle.
//   9 The keeper flies to the corner. The ball floats in.
//   10 So tell me... would you dare to chip it?
function Film({ f }) {
  const ground = H * 0.7;
  const hero = T.cast[0];
  const keeper = T.cast[1];
  const paper = T.paper;
  const goalX = W * 0.2, goalW = 300, goalH = 210;
  const keeperX = W * 0.4, heroX = W * 0.72;

  const twelve = cue("twelve yards");
  const country = cue("whole country");
  const world = cue("World Cup");
  const shootout = cue("Penalty shootout");
  const lastKick = cue("last kick");
  const score = cue("Score");
  const legend = cue("legend");
  const miss = cue("Miss");
  const forget = cue("forget");
  const legs = cue("legs shake");
  const keeperIs = cue("keeper is");
  const huge = cue("huge");
  const tiny = cue("tiny");
  const ballNeeds = cue("ball needs");
  const halfSec = cue("half a second");
  const tooFast = cue("Too fast");
  const react = cue("react");
  const keeperHas = cue("keeper has");
  const guess = cue("guess");
  const dive = cue("dive");
  const leftRight = cue("left or right");
  const blastIt = cue("blast it");
  const runUp = cue("run up");
  const chipIt = cue("chip it");
  const softly = cue("softly");
  const middle = cue("middle");
  const keeperFlies = cue("keeper flies");
  const corner = cue("corner");
  const floatsIn = cue("floats in");
  const wouldYou = cue("would you");
  const dare = cue("dare");

  const ball = (x, y, s = 1, spin = 0) => (
    <g transform={`translate(${x} ${y}) scale(${s}) rotate(${spin})`}>
      <circle r={38} fill={paper} stroke={T.ink} strokeWidth={T.line} />
      <path d="M -15 -24 L 15 -24 L 24 8 L 0 27 L -24 8 Z" fill={T.ink} opacity={0.9} />
      <path d="M -15 -24 L 0 27 M 15 -24 L 0 27 M -24 8 L 24 8" stroke={paper} strokeWidth={T.line * 0.5} opacity={0.55} />
    </g>
  );

  const goal = (x, y, w, hgt) => (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-w / 2} y={-hgt} width={w} height={hgt} fill={mix(paper, T.screen, 0.4)} opacity={0.28} />
      {Array.from({ length: 8 }, (_, i) => <line key={`n${i}`} x1={-w / 2 + (i + 1) * w / 9} y1={-hgt} x2={-w / 2 + (i + 1) * w / 9} y2={0} stroke={paper} strokeWidth={T.line * 0.4} opacity={0.55} />)}
      {Array.from({ length: 4 }, (_, i) => <line key={`m${i}`} x1={-w / 2} y1={-hgt + (i + 1) * hgt / 5} x2={w / 2} y2={-hgt + (i + 1) * hgt / 5} stroke={paper} strokeWidth={T.line * 0.4} opacity={0.55} />)}
      <rect x={-w / 2} y={-hgt} width={w} height={hgt} fill="none" stroke={paper} strokeWidth={T.line * 1.8} />
      <line x1={-w / 2} y1={0} x2={-w / 2} y2={-hgt} stroke={paper} strokeWidth={T.line * 2.2} />
      <line x1={w / 2} y1={0} x2={w / 2} y2={-hgt} stroke={paper} strokeWidth={T.line * 2.2} />
    </g>
  );

  const crowd = (y0, rows, cols, dim = 0, bob = 1) => (
    <g opacity={1 - dim * 0.82}>
      {Array.from({ length: rows * cols }, (_, i) => {
        const r = Math.floor(i / cols), c = i % cols;
        const x = (c + 0.5 + (r % 2) * 0.5) * (W / cols);
        const y = y0 + r * 76 + wave(f, 0.09, 5, i) * bob;
        return <circle key={i} cx={x} cy={y} r={23} fill={T.cast[i % T.cast.length]} stroke={T.ink} strokeWidth={T.line * 0.6} />;
      })}
    </g>
  );

  const pitch = (dim = 0, extra = null) => (
    <>
      <rect x={-W} y={-H} width={W * 3} height={H * 2} fill={T.sky[0]} />
      <rect x={-W} y={0} width={W * 3} height={620} fill={T.sky[1]} opacity={0.35} />
      <rect x={-W} y={600} width={W * 3} height={460} fill={mix(T.wall, T.ink, 0.14)} />
      <rect x={-W} y={600} width={W * 3} height={22} fill={T.wall2} stroke={T.ink} strokeWidth={T.line * 0.5} />
      {crowd(622, 3, 16, dim)}
      <rect x={-W} y={1060} width={W * 3} height={H * 2} fill={T.plant} />
      <line x1={-W} y1={1060} x2={W * 2} y2={1060} stroke={paper} strokeWidth={T.line * 0.8} opacity={0.5} />
      <line x1={0} y1={ground} x2={W} y2={ground} stroke={paper} strokeWidth={T.line * 0.5} opacity={0.22} />
      <circle cx={W * 0.5} cy={ground} r={14} fill={paper} stroke={T.ink} strokeWidth={T.line * 0.5} />
      <Spot x={W * 0.5} top={-40} bottom={ground + 60} w={W * 1.05} power={0.5} />
      {extra}
    </>
  );

  const trophy = (x, y, s) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={44} rx={122} ry={26} fill={T.cast[4]} stroke={T.ink} strokeWidth={T.line} />
      <rect x={-26} y={40} width={52} height={50} fill={T.cast[4]} stroke={T.ink} strokeWidth={T.line} />
      <path d="M -30 -86 L 30 -86 L 30 44 L -30 44 Z" fill={mix(T.cast[4], T.light, 0.25)} stroke={T.ink} strokeWidth={T.line} />
      <path d="M -58 -62 A 58 58 0 0 1 58 -62 L 58 -86 L -58 -86 Z" fill={mix(T.cast[4], T.light, 0.4)} stroke={T.ink} strokeWidth={T.line} />
      <path d="M -72 -74 A 72 72 0 0 1 72 -74" fill="none" stroke={T.ink} strokeWidth={T.line} />
    </g>
  );

  const crown = (x, y, s) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M -32 8 L -32 -20 L -15 -4 L 0 -28 L 15 -4 L 32 -20 L 32 8 Z" fill={T.cast[4]} stroke={T.ink} strokeWidth={T.line} />
    </g>
  );

  const shots = [
    // 0: wide side view, the ball drops from the sky onto the penalty spot, the distance line snaps to the goal
    { at: 0, zoom: [1, 1.08], focus: [W * 0.5, ground - 220], render: (lf) => {
      const t = clamp01((f - 4) / Math.max(1, (twelve + 6) - 4));
      const dropY = lerp(-260, ground - 30, eio(t));
      const bounce = f > twelve + 6 ? Math.sin((f - twelve - 6) * 0.5) * 26 * (1 - ramp(f, twelve + 6, twelve + 30)) : 0;
      return pitch(0, <>
        {goal(goalX, ground, goalW, goalH)}
        <g opacity={ramp(f, 0, 6)}>{ball(W * 0.5, Math.min(dropY - bounce, ground - 30), 1)}</g>
        <line x1={W * 0.5} y1={ground - 12} x2={lerp(W * 0.5, goalX, eout(ramp(f, twelve + 6, twelve + 16)))} y2={ground - 12} stroke={paper} strokeWidth={T.line * 0.7} strokeDasharray="10 14" opacity={ramp(f, twelve + 6, twelve + 10)} />
        <Figure x={keys(f, [[0, W * 0.9], [twelve - 4, heroX]])} y={ground} s={1.6} coat={hero} f={f} seed="kicker" hair="tuft" facing={-1} pose={f < twelve - 4 ? "walk" : "stand"} mood={f < twelve ? "neutral" : "surprised"} lookX={-0.6} />
      </>);
    } },

    // 1: the whole country watching — the stands fill and a floodlight sweeps on
    { at: country - 4, zoom: [1, 1.06], focus: [W * 0.5, 860], render: (lf) => {
      const dim = 1 - ramp(f, country, country + 20);
      return pitch(dim, <>
        {goal(goalX, ground, goalW, goalH)}
        <Figure x={heroX} y={ground} s={1.3} coat={hero} f={f} seed="kicker" hair="tuft" facing={-1} pose="stand" mood="neutral" lookX={-0.4} />
        <Glow x={W * 0.5} y={760} r={440} power={ramp(f, country, country + 16) * 0.8} />
        <Spot x={W * 0.18} top={-30} bottom={ground + 40} w={560} power={ramp(f, country, country + 12)} />
      </>);
    } },

    // 2: insert — the golden trophy on a pedestal and the shootout balls queuing up
    { at: world - 4, zoom: [1.1, 1.2], focus: [W * 0.5, H * 0.5], render: (lf) => (<>
      <rect x={-W} y={-H} width={W * 3} height={H * 2} fill={mix(T.bg, T.ink, 0.45)} />
      <Glow x={W * 0.5} y={H * 0.44} r={520} power={0.7} />
      <Spot x={W * 0.5} top={-30} bottom={H * 0.72} w={W * 0.7} power={0.9} />
      <rect x={W * 0.26} y={H * 0.58} width={W * 0.48} height={H * 0.2} rx={10} fill={T.wall2} stroke={T.ink} strokeWidth={T.line} />
      {trophy(W * 0.5, H * 0.56, 1.1)}
      <Sign x={W * 0.5} y={H * 0.26} text="0 - 0" size={60} />
      {[0, 1, 2].map((i) => {
        const t0 = shootout + i * 8;
        return <g key={i} opacity={ramp(f, t0, t0 + 5)} transform={`translate(${W * 0.3 + i * 108} ${H * 0.72 - 30 * pop(f, t0)})`}>{ball(0, 0, 0.5)}</g>;
      })}
      <Figure x={W * 0.8} y={H * 0.72} s={1.4} coat={hero} f={f} seed="kicker" hair="tuft" facing={-1} pose="point" mood="happy" lookX={-1} />
    </>) },

    // 3: the last kick is yours — the hero walks up and plants his foot behind the ball
    { at: lastKick - 6, zoom: [1.05, 1.16], focus: [heroX, ground - 320], render: (lf) => pitch(0, <>
      {goal(goalX, ground, goalW, goalH)}
      {ball(heroX - 90, ground - 26, 0.8)}
      <Figure x={heroX} y={ground} s={1.7} coat={hero} f={f} seed="kicker" hair="tuft" facing={-1} pose={f < lastKick ? "walk" : "stand"} mood={f < lastKick ? "neutral" : "worried"} lookX={-0.8} legL={f >= lastKick ? -10 : undefined} legR={f >= lastKick ? 12 : undefined} />
    </>) },

    // 4: payoff — the hero strikes, the ball rockets into the net, then gold, confetti and a crown
    { at: score - 6, zoom: [1, 1.14], focus: [goalX + 110, ground - 150], render: (lf) => {
      const bt = clamp01(ramp(f, score, legend));
      const bx = lerp(W * 0.5, goalX, eio(bt));
      const by = ground - 24 - Math.sin(Math.PI * bt) * 170;
      return pitch(0, <>
        {goal(goalX, ground, goalW, goalH)}
        <g opacity={ramp(f, score - 4, score + 4)}>{ball(bx, by, 0.9, f * 0.4)}</g>
        <g opacity={ramp(f, legend, legend + 8)}>
          <Impact x={goalX} y={ground - goalH * 0.5} f={f} at={legend} r={120} />
          <Glow x={goalX} y={ground - goalH * 0.5} r={340} power={0.8} />
          {crown(heroX, ground - 640, 1.1)}
        </g>
        <g opacity={ramp(f, legend, legend + 10)}><Air W={W} H={H} f={f} kind="confetti" n={54} seed="win" /></g>
        <Figure x={heroX} y={ground} s={1.7} coat={hero} f={f} seed="kicker" hair="tuft" facing={-1} pose={f > legend ? "cheer" : "stand"} mood={f > legend ? "happy" : "neutral"} lookX={-0.6} />
      </>);
    } },

    // 5: the miss — the ball clangs off the near post, the whole stadium darkens, the hero sinks
    { at: miss - 4, zoom: [1, 1.1], focus: [goalX, ground - 120], shake: [miss, 14], dip: true, render: (lf) => {
      const bt = clamp01(ramp(f, miss - 12, miss));
      const bx = lerp(W * 0.5, goalX - goalW / 2 + 6, eio(bt));
      const by = ground - 26 - Math.sin(Math.PI * bt) * 130;
      const dark = ramp(f, forget, forget + 18);
      return pitch(dark, <>
        {goal(goalX, ground, goalW, goalH)}
        <g opacity={ramp(f, miss - 12, miss + 2)}>
          {ball(f < miss ? bx : goalX - goalW / 2 + 6 - (f - miss) * 3, f < miss ? by : ground - 60 - (f - miss) * 1.5, 0.9, f * 0.5)}
        </g>
        <Impact x={goalX - goalW / 2} y={ground - goalH * 0.5} f={f} at={miss} r={110} />
        <rect x={-W} y={-H} width={W * 3} height={H * 2} fill={T.ink} opacity={dark * 0.55} />
        <Figure x={heroX} y={ground} s={1.7} coat={hero} f={f} seed="kicker" hair="tuft" facing={-1} pose="sad" mood={f > forget ? "sad" : "worried"} tilt={dark * 8} />
      </>);
    } },

    // 6: close-up — the hero's legs shaking
    { at: legs - 4, zoom: [1.3, 1.42], focus: [heroX, ground - 90], hand: 0.3, render: (lf) => {
      const shk = ramp(f, legs, legs + 8);
      return pitch(0, <>
        {ball(heroX - 90, ground - 26, 0.8)}
        <Figure x={heroX} y={ground} s={1.7} coat={hero} f={f} seed="kicker" hair="tuft" facing={-1} pose="stand" mood="worried" legL={-4 + wave(f, 0.55, 16) * shk} legR={4 + wave(f, 0.55, 16, Math.PI) * shk} />
      </>);
    } },

    // 7: forced perspective — the keeper rises huge and spreads his arms
    { at: keeperIs - 4, zoom: [1, 1.12], focus: [keeperX, ground - 300], render: (lf) => {
      const g = ramp(f, keeperIs, huge + 6);
      return pitch(0, <>
        {goal(goalX, ground, goalW, goalH)}
        <Figure x={keeperX} y={ground} s={lerp(1.3, 1.95, eio(g))} coat={keeper} f={f} seed="keeper" hair="long" facing={1} pose="scared" mood="angry" lookX={1} />
      </>);
    } },

    // 8: the goal shrinks to a tiny frame behind the giant keeper
    { at: tiny - 6, zoom: [1.05, 1.18], focus: [goalX, ground - 140], render: (lf) => {
      const k = ramp(f, tiny, tiny + 14);
      return pitch(0, <>
        <g transform={`translate(${goalX} ${ground}) scale(${lerp(1, 0.5, eio(k))})`}>{goal(0, 0, goalW, goalH)}</g>
        <Figure x={keeperX + 30} y={ground} s={1.8} coat={keeper} f={f} seed="keeper" hair="long" facing={1} pose="scared" mood="angry" lookX={1} />
      </>);
    } },

    // 9: insert — top-down, a stopwatch sweeps and the ball zips to the line in half a second
    { at: ballNeeds - 4, zoom: [1, 1.12], focus: [W * 0.5, H * 0.5], render: (lf) => {
      const bt = clamp01(ramp(f, halfSec, halfSec + 8));
      const by = lerp(H * 0.5, H * 0.9, eout(bt));
      const bx = W * 0.5 + wave(f, 0.3, 6) * (1 - bt);
      return (<>
        <rect x={-W} y={-H} width={W * 3} height={H * 2} fill={T.plant} />
        {Array.from({ length: 8 }, (_, i) => <rect key={`s${i}`} x={-W} y={-H + i * (H * 1.6) / 8} width={W * 3} height={(H * 1.6) / 8} fill={i % 2 ? mix(T.plant, T.ink, 0.07) : T.plant} opacity={0.5} />)}
        <rect x={W * 0.08} y={H * 0.18} width={W * 0.84} height={H * 0.64} fill="none" stroke={paper} strokeWidth={T.line * 0.7} opacity={0.7} />
        <rect x={W * 0.16} y={H * 0.3} width={W * 0.68} height={H * 0.4} fill="none" stroke={paper} strokeWidth={T.line * 0.7} opacity={0.7} />
        <circle cx={W * 0.5} cy={H * 0.5} r={W * 0.26} fill="none" stroke={paper} strokeWidth={T.line * 0.7} opacity={0.45} />
        <line x1={W * 0.08} y1={H * 0.5} x2={W * 0.92} y2={H * 0.5} stroke={paper} strokeWidth={T.line * 0.7} opacity={0.7} />
        <rect x={W * 0.3} y={H * 0.88} width={W * 0.4} height={H * 0.1} fill={mix(paper, T.screen, 0.4)} opacity={0.4} stroke={paper} strokeWidth={T.line * 0.8} />
        {ball(bx, by, 0.9)}
        <Speed x={bx - 60} y={by} len={210} n={4} dir={-1} opacity={ramp(f, halfSec, halfSec + 6)} />
        <Clock x={W * 0.78} y={H * 0.24} t={lerp(0, 30, ramp(f, ballNeeds, halfSec))} />
      </>);
    } },

    // 10: close-up — the ball is already past the keeper before he can react
    { at: tooFast - 4, zoom: [1.28, 1.4], focus: [keeperX, ground - 330], hand: 0.35, render: (lf) => {
      const bt = clamp01(ramp(f, tooFast - 4, tooFast + 6));
      const bx = lerp(keeperX + 30, W * 0.95, bt);
      return pitch(0, <>
        {ball(bx, ground - 210 - (1 - bt) * 60, 0.9, f * 0.5)}
        <Speed x={bx - 40} y={ground - 210} len={200} n={4} dir={-1} opacity={ramp(f, tooFast, tooFast + 5)} />
        <Figure x={keeperX} y={ground} s={1.5} coat={keeper} f={f} seed="keeper" hair="long" facing={1} pose="stand" mood={f > react ? "surprised" : "neutral"} lookX={1} armL={-90} armR={90} />
      </>);
    } },

    // 11: the keeper has to guess — a thought bubble with two arrows flickering left and right
    { at: keeperHas - 4, zoom: [1.05, 1.16], focus: [keeperX, ground - 320], render: (lf) => pitch(0, <>
      {goal(goalX, ground, goalW, goalH)}
      <Figure x={keeperX} y={ground} s={1.5} coat={keeper} f={f} seed="keeper" hair="long" facing={1} pose="think" mood="worried" lookX={wave(f, 0.12, 1)} />
      <g opacity={pop(f, keeperHas, 8)}>
        <Bubble x={keeperX + 230} y={ground - 560} s={0.9} think tail={-1} w={300} hgt={190}>
          <g stroke={T.ink} strokeWidth={T.line * 1.4} fill="none" strokeLinecap="round">
            <path d="M -86 0 L 86 0 M 66 -18 L 86 0 L 66 18" opacity={0.5 + wave(f, 0.35, 0.5)} />
            <path d="M 86 0 L -86 0 M -66 -18 L -86 0 L -66 18" opacity={0.5 + wave(f, 0.35, 0.5, Math.PI)} />
          </g>
        </Bubble>
      </g>
    </>) },

    // 12: the dive — ghost keepers fly to the two corners while the middle stays open
    { at: dive - 4, zoom: [1, 1.1], focus: [goalX, ground - 120], shake: [dive, 12], render: (lf) => pitch(0, <>
      {goal(goalX, ground, goalW, goalH)}
      <Figure x={lerp(keeperX, goalX - goalW / 2 + 30, eout(ramp(f, leftRight, leftRight + 8)))} y={ground} s={1.35} coat={keeper} f={f} seed="kl" hair="long" facing={1} pose="fall" mood="scared" opacity={0.4 + ramp(f, leftRight, leftRight + 8) * 0.3} />
      <Figure x={lerp(keeperX, goalX + goalW / 2 - 30, eout(ramp(f, leftRight + 10, leftRight + 18)))} y={ground} s={1.35} coat={keeper} f={f} seed="kr" hair="long" facing={-1} pose="fall" mood="scared" opacity={0.4 + ramp(f, leftRight + 10, leftRight + 18) * 0.3} />
      {ball(W * 0.5, ground - 26, 0.8)}
    </>) },

    // 13: don't blast it — the big wind-up ghost gets a red X, the hero runs up gently instead
    { at: blastIt - 4, zoom: [1, 1.1], focus: [heroX, ground - 280], render: (lf) => pitch(0, <>
      {goal(goalX, ground, goalW, goalH)}
      <g opacity={ramp(f, blastIt - 8, blastIt) * 0.6}>
        <Figure x={heroX - 10} y={ground} s={1.9} coat={T.cast[3]} f={f} seed="ghost" hair="none" facing={-1} pose="cheer" mood="angry" />
      </g>
      <g opacity={pop(f, blastIt, 8)} transform={`translate(${heroX - 10} ${ground - 560}) scale(0.9)`}>
        <Symbol kind="cross" color={T.danger} s={1.2} />
      </g>
      <Figure x={keys(f, [[blastIt - 4, heroX + 120], [runUp, heroX]])} y={ground} s={1.6} coat={hero} f={f} seed="kicker" hair="tuft" facing={-1} pose={f < runUp ? "run" : "stand"} mood="neutral" lookX={-0.7} />
    </>) },

    // 14: the chip — the ball lifts in a gentle arc, and a dotted centre line shows the path
    { at: chipIt - 4, zoom: [1, 1.12], focus: [W * 0.5, ground - 300], render: (lf) => {
      const bt = clamp01(ramp(f, chipIt, middle));
      const bx = lerp(W * 0.5, goalX, eio(bt));
      const by = ground - 30 - Math.sin(Math.PI * bt) * 300;
      return pitch(0, <>
        {goal(goalX, ground, goalW, goalH)}
        <line x1={W * 0.5} y1={ground - 12} x2={goalX} y2={ground - 12} stroke={paper} strokeWidth={T.line * 0.6} strokeDasharray="8 16" opacity={ramp(f, middle, middle + 8)} />
        {ball(bx, by, 0.9, f * 0.2)}
        <Figure x={heroX} y={ground} s={1.7} coat={hero} f={f} seed="kicker" hair="tuft" facing={-1} pose={f > chipIt ? "reach" : "stand"} mood="sly" lookX={-0.8} />
      </>);
    } },

    // 15: the keeper flies to the corner, the ball floats into the empty middle
    { at: keeperFlies - 4, zoom: [1, 1.12], focus: [goalX, ground - 140], shake: [keeperFlies, 12], render: (lf) => {
      const kt = clamp01(ramp(f, keeperFlies, corner));
      const ft = clamp01(ramp(f, floatsIn - 14, floatsIn));
      const fb = clamp01(ramp(f, floatsIn, floatsIn + 12));
      const by = lerp(ground - 320, ground - goalH * 0.55, eio(ft));
      const bx = lerp(W * 0.62, goalX, eio(ft));
      return pitch(0, <>
        {goal(goalX, ground, goalW, goalH)}
        <Figure x={lerp(keeperX, goalX - goalW / 2 + 40, eio(kt))} y={ground} s={1.5} coat={keeper} f={f} seed="keeper" hair="long" facing={1} pose="fall" mood="scared" />
        {ball(bx, by, 0.85, f * 0.25)}
        <g opacity={ramp(f, floatsIn, floatsIn + 8)}><Impact x={goalX} y={ground - goalH * 0.55} f={f} at={floatsIn} r={100} /></g>
        <Glow x={goalX} y={ground - goalH * 0.55} r={300} power={fb * 0.7} />
      </>);
    } },

    // 16: close-up — the hero holds the ball and asks the question
    { at: wouldYou - 6, zoom: [1.22, 1.34], focus: [heroX, ground - 330], hand: 0.25, render: (lf) => pitch(0, <>
      {goal(goalX, ground, goalW, goalH)}
      <Figure x={heroX} y={ground} s={1.8} coat={hero} f={f} seed="kicker" hair="tuft" facing={-1} pose="hold" mood="sly" lookX={-0.15} holding={<g>{ball(0, 0, 0.45)}</g>} />
      <g opacity={pop(f, dare, 10)}>
        <Bubble x={heroX + 300} y={ground - 640} s={0.9} tail={-1}><Symbol kind="question" s={1} /></Bubble>
      </g>
    </>) },
  ];

  return <Shots f={f} shots={shots} W={W} H={H} />;
}