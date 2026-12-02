function Film({ f }) {
  const gy = H * 0.78;          // feet of foreground characters
  const hz = H * 0.52;          // where the pitch meets the stands
  const goalY = hz + 60;        // goal line
  const hero = T.cast[0];
  const keeperC = T.cast[1];
  const grass = mix(T.plant, T.floor, 0.35);

  // key moments
  const oneBall = cue("one ball");
  const country = cue("whole country");
  const wc = cue("World Cup");
  const finalW = cue("final");
  const last = cue("The last kick");
  const yours = cue("yours");
  const score = cue("Score");
  const legend = cue("legend");
  const miss = cue("Miss");
  const never = cue("never forget");
  const legs = cue("Your legs");
  const huge = cue("keeper is huge");
  const tiny = cue("looks tiny");
  const thing = cue("here's the thing");
  const half = cue("half a second");
  const fast = cue("Too fast");
  const guess = cue("guess");
  const dive = cue("almost always");
  const leftW = cue("left or");
  const rightW = cue("right");
  const blast = cue("you don't blast");
  const runup = cue("You run up");
  const chip = cue("chip it softly");
  const middle = cue("down the middle");
  const flies = cue("keeper flies");
  const floats = cue("ball floats");
  const ask = cue("So tell me");
  const dare = cue("dare");

  const ball = (x, y, s = 1, rot = 0) => (
    <g transform={`translate(${x} ${y}) scale(${s}) rotate(${rot})`}>
      <circle r={40} fill={T.paper} stroke={T.ink} strokeWidth={T.line} />
      <path d="M0 -14 L13 -4 L8 12 L-8 12 L-13 -4 Z" fill={T.ink} />
      <path d="M0 -14 L0 -38 M13 -4 L36 -12 M8 12 L22 32 M-8 12 L-22 32 M-13 -4 L-36 -12" stroke={T.ink} strokeWidth={3} fill="none" />
    </g>
  );

  const ripple = (arrive) => (f > arrive ? Math.exp(-(f - arrive) / 12) * Math.sin((f - arrive) * 0.7) : 0);

  const goal = (cx, by, w, h, rip = 0) => {
    const cols = 12, rows = 6;
    const sc = 1 + rip * 0.06;
    return (
      <g>
        <g transform={`translate(${cx} ${by - h / 2}) scale(${sc}) translate(${-cx} ${-(by - h / 2)})`}>
          <rect x={cx - w / 2} y={by - h} width={w} height={h} fill={alpha(T.ink, 0.35)} />
          {Array.from({ length: cols + 1 }, (_, i) => (
            <line key={"v" + i} x1={cx - w / 2 + (i * w) / cols} y1={by - h} x2={cx - w / 2 + (i * w) / cols} y2={by} stroke={alpha(T.paper, 0.3)} strokeWidth={2} />
          ))}
          {Array.from({ length: rows + 1 }, (_, i) => (
            <line key={"h" + i} x1={cx - w / 2} y1={by - h + (i * h) / rows} x2={cx + w / 2} y2={by - h + (i * h) / rows} stroke={alpha(T.paper, 0.3)} strokeWidth={2} />
          ))}
        </g>
        <rect x={cx - w / 2 - 10} y={by - h - 10} width={20} height={h + 10} fill={T.paper} stroke={T.ink} strokeWidth={T.line} />
        <rect x={cx + w / 2 - 10} y={by - h - 10} width={20} height={h + 10} fill={T.paper} stroke={T.ink} strokeWidth={T.line} />
        <rect x={cx - w / 2 - 10} y={by - h - 10} width={w + 20} height={20} fill={T.paper} stroke={T.ink} strokeWidth={T.line} />
      </g>
    );
  };

  const stadium = (o = {}) => {
    const rip = o.rip || 0, gs = o.gs || 1, dim = o.dim || 0, cheer = o.cheer || 0;
    const top = H * 0.27;
    return (
      <>
        <rect x={0} y={0} width={W} height={H} fill={T.sky[0]} />
        <rect x={0} y={top} width={W} height={hz - top} fill={mix(T.bg, T.ink, 0.35)} />
        {Array.from({ length: 110 }, (_, i) => (
          <circle key={"c" + i} cx={rnd(i + 3) * W} cy={top + 25 + rnd(i + 200) * (hz - top - 40) + wave(f, 0.22, 3 + cheer * 14, i)} r={11 + rnd(i + 400) * 6} fill={mix(T.cast[i % 6], T.bg, 0.65)} />
        ))}
        {Array.from({ length: 16 }, (_, i) => {
          const on = rnd(i * 7 + Math.floor(f / 4)) > 0.9 - cheer * 0.15 ? 1 : 0;
          return <circle key={"fl" + i} cx={rnd(i + 900) * W} cy={top + 30 + rnd(i + 950) * (hz - top - 60)} r={6} fill={T.paper} opacity={on * (0.3 + cheer * 0.7)} />;
        })}
        <rect x={W * 0.05} y={H * 0.07} width={170} height={60} rx={8} fill={T.paper} stroke={T.ink} strokeWidth={T.line} />
        <rect x={W * 0.95 - 170} y={H * 0.07} width={170} height={60} rx={8} fill={T.paper} stroke={T.ink} strokeWidth={T.line} />
        <Glow x={W * 0.05 + 85} y={H * 0.07 + 30} r={260} color={T.light} power={0.8 * (1 - dim * 0.7)} />
        <Glow x={W * 0.95 - 85} y={H * 0.07 + 30} r={260} color={T.light} power={0.8 * (1 - dim * 0.7)} />
        <rect x={0} y={hz} width={W} height={H - hz} fill={grass} />
        {Array.from({ length: 6 }, (_, i) => {
          const y0 = hz + Math.pow(i / 6, 1.6) * (H - hz), y1 = hz + Math.pow((i + 1) / 6, 1.6) * (H - hz);
          return i % 2 ? <rect key={"s" + i} x={0} y={y0} width={W} height={y1 - y0} fill={alpha(T.ink, 0.08)} /> : null;
        })}
        <line x1={0} y1={goalY} x2={W} y2={goalY} stroke={alpha(T.paper, 0.6)} strokeWidth={5} />
        <path d={`M${W * 0.12} ${goalY} L${-W * 0.05} ${H * 0.68} L${W * 1.05} ${H * 0.68} L${W * 0.88} ${goalY}`} stroke={alpha(T.paper, 0.5)} strokeWidth={5} fill="none" />
        <ellipse cx={W * 0.55} cy={gy + 6} rx={16} ry={6} fill={alpha(T.paper, 0.7)} />
        {goal(W / 2, goalY, W * 0.82 * gs, 340 * gs, rip)}
        <Spot x={W / 2} top={0} bottom={gy + 40} w={W * 1.1} color={T.light} power={0.45 * (1 - dim)} />
        {dim > 0 ? <rect x={0} y={0} width={W} height={H} fill={T.bg} opacity={dim * 0.55} /> : null}
      </>
    );
  };

  const keeper = (x, y, s, pose, mood, extra = {}) => (
    <Figure x={x} y={y} s={s} coat={keeperC} pose={pose} f={f} seed="keeper" hair="tuft" mood={mood}
      lookX={extra.lookX || 0} tilt={extra.tilt || 0} opacity={extra.opacity === undefined ? 1 : extra.opacity} facing={extra.facing || 1} />
  );

  const trophy = (x, y, s) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x={-75} y={-60} width={150} height={60} rx={8} fill={T.wood} stroke={T.ink} strokeWidth={T.line} />
      <path d="M-30 -60 L-18 -140 L18 -140 L30 -60 Z" fill={T.money} stroke={T.ink} strokeWidth={T.line} />
      <path d="M-18 -140 C-95 -185 -85 -300 0 -335 C85 -300 95 -185 18 -140 Z" fill={T.money} stroke={T.ink} strokeWidth={T.line} />
      <circle cx={-25} cy={-260} r={22} fill={alpha(T.paper, 0.45)} />
    </g>
  );

  const shots = [
    // 0: wide, the hero walks to the spot and puts the ball down; the crowd rises
    { at: 0, zoom: [1, 1.07], focus: [W / 2, H * 0.55], render: () => (<>
      {stadium({ cheer: ramp(f, country, country + 20) })}
      {keeper(W / 2 + wave(f, 0.06, 40), goalY, 0.62, "idle", "angry")}
      {f >= oneBall ? ball(W * 0.55, gy - 40 - 140 * (1 - eout(ramp(f, oneBall, oneBall + 10))), 1, f * 2) : null}
      <Figure x={keys(f, [[0, -160], [oneBall - 6, W * 0.34]])} y={gy} s={1.55} coat={hero} pose={f < oneBall - 6 ? "walk" : "stand"} f={f} seed="hero" hair="tuft"
        mood={f < country ? "neutral" : "worried"} lookX={f >= country ? 0.6 : 0} holding={f < oneBall ? ball(0, 0, 0.4) : null} />
      <Air W={W} H={H} f={f} kind="dust" n={40} seed="a0" />
    </>) },
    // 1: insert, the trophy under one light
    { at: wc - 4, zoom: [1.15, 1.3], focus: [W / 2, H * 0.5], hand: 0.4, render: () => (<>
      <rect x={0} y={0} width={W} height={H} fill={T.bg} />
      <Spot x={W / 2} top={0} bottom={H * 0.7} w={700} color={T.light} power={0.8} />
      <Glow x={W / 2} y={H * 0.48} r={420} color={T.money} power={0.5 + wave(f, 0.1, 0.15)} />
      {trophy(W / 2, H * 0.68, 1.7)}
      <g opacity={ramp(f, finalW, finalW + 6)}><Sign x={W / 2} y={H * 0.68 - 51} text="FINAL" size={40} /></g>
      <Air W={W} H={H} f={f} kind="sparks" n={20} seed="a1" />
    </>) },
    // 2: a teammate hands the hero the ball: the last kick is yours
    { at: last - 4, zoom: [1.05, 1.15], focus: [W / 2, gy - 350], render: () => {
      const t = ramp(f, last + 4, last + 18);
      const flying = f >= last + 4 && f < last + 18;
      return (<>
        {stadium({ cheer: 0.3 })}
        <Figure x={W * 0.72} y={gy} s={1.5} coat={T.cast[2]} facing={-1} pose={f < last + 4 ? "hold" : "point"} f={f} seed="mate" hair="bun" mood="worried" holding={f < last + 4 ? ball(0, 0, 0.4) : null} />
        {flying ? ball(lerp(W * 0.64, W * 0.4, eio(t)), gy - 330 - 90 * Math.sin(Math.PI * t), 0.6, f * 8) : null}
        <Figure x={W * 0.3} y={gy} s={1.55} coat={hero} pose={f >= last + 18 ? "hold" : "stand"} f={f} seed="hero" hair="tuft" mood={f >= yours ? "scared" : "worried"} holding={f >= last + 18 ? ball(0, 0, 0.4) : null} />
        <Air W={W} H={H} f={f} kind="dust" n={30} seed="a2" />
      </>);
    } },
    // 3: the dream: score, the stadium explodes
    { at: score - 4, zoom: [1.05, 1.14], focus: [W / 2, gy - 360], render: () => (<>
      {stadium({ cheer: 1 })}
      <Glow x={W / 2} y={gy - 400} r={520} color={T.good} power={0.4 * ramp(f, legend, legend + 10)} />
      <Figure x={W / 2} y={gy} s={1.6} coat={hero} pose="cheer" f={f} seed="hero" hair="tuft" mood="happy" />
      <Air W={W} H={H} f={f} kind="confetti" n={60} seed="a3" />
    </>) },
    // 4: the nightmare: miss, the ball rolls away, rain, silence
    { at: miss - 4, zoom: [1.12, 1.04], focus: [W / 2, gy - 330], render: () => (<>
      {stadium({ dim: 0.75 })}
      {ball(lerp(W * 0.6, W * 1.15, eout(ramp(f, miss, miss + 40))), gy - 40, 0.9, f * 6)}
      <Figure x={W * 0.42} y={gy} s={1.6} coat={hero} pose="sad" f={f} seed="hero" hair="tuft" mood="sad" tilt={f > never ? 6 : 0} />
      <Air W={W} H={H} f={f} kind="rain" n={80} seed="a4" />
    </>) },
    // 5: close-up: legs shaking, sweat
    { at: legs - 4, zoom: [1.2, 1.32], focus: [W / 2, gy - 420], hand: 0.5, render: () => {
      const hy = gy - 400 * 1.8;
      return (<>
        {stadium({ cheer: 0.4 })}
        <Figure x={W / 2} y={gy} s={1.8} coat={hero} pose="stand" f={f} seed="hero" hair="tuft" mood="scared"
          legL={wave(f, 0.9, 7)} legR={wave(f, 0.9, 7, 1.5)} tilt={wave(f, 0.5, 1.5)} />
        {[0, 1].map((i) => {
          const k = ((f + i * 22) % 44) / 44;
          return <path key={i} d={`M0 0 C-8 14 8 14 0 0`} transform={`translate(${W / 2 + 70 + i * 20} ${hy + 40 + k * 120}) scale(2.2)`} fill={alpha(T.glass, 0.8)} stroke={T.ink} strokeWidth={1.5} opacity={1 - k} />;
        })}
      </>);
    } },
    // 6: low angle: the keeper fills the frame, the goal shrinks behind him
    { at: huge - 4, zoom: [1.04, 1.14], focus: [W / 2, gy - 380], render: () => (<>
      {stadium({ gs: lerp(1.15, 0.55, eio(ramp(f, tiny, tiny + 20))) })}
      <Figure x={W / 2} y={gy} s={1.75} coat={keeperC} pose="cheer" f={f} seed="keeper" hair="tuft" mood="angry" tilt={wave(f, 0.12, 3)} />
    </>) },
    // 7: insert: the ball on the spot, then gone to the net in fifteen frames
    { at: thing - 4, zoom: [1.1, 1.2], focus: [W / 2, H * 0.55], render: () => {
      const t = ein(ramp(f, half, half + 15));
      const bx = lerp(W / 2, W * 0.68, t), by = lerp(H * 0.68, hz - 90, t), bs = lerp(2.8, 0.5, t);
      const going = f >= half && f < half + 15;
      return (<>
        {stadium({ rip: ripple(half + 15) })}
        {keeper(W / 2, goalY, 0.62, "idle", "neutral")}
        {going ? Array.from({ length: 5 }, (_, i) => (
          <line key={i} x1={bx - 30 + i * 15} y1={by + 60 + i * 10} x2={bx - 30 + i * 15 - 120 * (1 - t)} y2={by + 60 + i * 10 + 260 * (1 - t)} stroke={alpha(T.paper, 0.7)} strokeWidth={6} />
        )) : null}
        {f < half + 15 ? ball(bx, by, bs, f * (going ? 30 : 0.5)) : null}
        <Impact x={W * 0.68} y={hz - 90} f={f} at={half + 15} r={120} />
        <Air W={W} H={H} f={f} kind="dust" n={30} seed="a7" />
      </>);
    } },
    // 8: the keeper can't react: eyes dart, he has to guess
    { at: fast - 4, zoom: [1.12, 1.25], focus: [W / 2, gy - 480], hand: 0.3, render: () => (<>
      {stadium({ cheer: 0.3 })}
      {keeper(W / 2, gy, 1.7, "idle", f >= guess ? "worried" : "neutral", { lookX: wave(f, 0.3, 1) })}
      <g opacity={pop(f, guess)}>
        <Bubble x={W * 0.75} y={gy - 860} s={0.9 * pop(f, guess)} think={true} tail={-1}><Symbol kind="question" s={1.1} color={T.danger} /></Bubble>
      </g>
    </>) },
    // 9: the fact acted out: dive left... dive right... the middle stays empty
    { at: dive - 4, zoom: [1.02, 1.1], focus: [W / 2, goalY - 200], render: () => {
      const tl = eout(ramp(f, leftW, leftW + 12)), tr = eout(ramp(f, rightW, rightW + 12));
      return (<>
        {stadium({ cheer: 0.2 })}
        {f < rightW - 2 || true ? keeper(lerp(W / 2, W * 0.24, tl), goalY - 60 * Math.sin(Math.PI * tl), 0.75, f >= leftW ? "reach" : "idle", "neutral",
          { tilt: -70 * tl, facing: -1, opacity: f >= rightW ? 0.35 : 1 }) : null}
        {f >= rightW - 2 ? keeper(lerp(W / 2, W * 0.76, tr), goalY - 60 * Math.sin(Math.PI * tr), 0.75, "reach", "neutral", { tilt: 70 * tr, facing: 1 }) : null}
        <Glow x={W / 2} y={goalY - 170} r={180} color={T.good} power={0.6 * ramp(f, rightW + 10, rightW + 25) * (0.8 + wave(f, 0.15, 0.2))} />
        <Air W={W} H={H} f={f} kind="dust" n={30} seed="a9" />
      </>);
    } },
    // 10: the run-up: the hero shakes his head, then runs
    { at: blast - 4, zoom: [1.03, 1.12], focus: [W * 0.45, gy - 330], render: () => (<>
      {stadium({ cheer: 0.5 })}
      {keeper(W / 2 + wave(f, 0.12, 50), goalY, 0.62, "idle", "angry")}
      {ball(W * 0.55, gy - 40, 1)}
      <Figure x={keys(f, [[runup, W * 0.12], [runup + 30, W * 0.4]])} y={gy} s={1.55} coat={hero} pose={f >= runup && f < runup + 30 ? "run" : "stand"} f={f} seed="hero" hair="tuft"
        mood="sly" tilt={f < runup ? wave(f, 0.35, 5) * ramp(f, blast, blast + 6) : 0} />
      <Air W={W} H={H} f={f} kind="dust" n={30} seed="a10" />
    </>) },
    // 11: insert: the boot scoops under the ball, it lifts gently
    { at: chip - 4, zoom: [1.2, 1.32], focus: [W / 2, H * 0.55], hand: 0.4, render: () => {
      const kick = chip + 6;
      const bt = eout(ramp(f, kick, kick + 40));
      const bootX = keys(f, [[chip - 4, W * 0.05], [kick, W * 0.42], [kick + 12, W * 0.5]]);
      const bootR = keys(f, [[kick, 0], [kick + 12, -25]]);
      return (<>
        <rect x={0} y={0} width={W} height={H} fill={mix(grass, T.bg, 0.3)} />
        <rect x={0} y={H * 0.68} width={W} height={H * 0.32} fill={grass} />
        <Spot x={W / 2} top={0} bottom={H * 0.72} w={800} color={T.light} power={0.6} />
        <ellipse cx={W / 2 + 30} cy={H * 0.69} rx={110 * (1 - bt * 0.6)} ry={16} fill={alpha(T.ink, 0.3)} />
        {ball(W / 2 + 30 + 60 * bt, H * 0.69 - 100 - 560 * bt, 2.5 - bt, f * 1.5)}
        <g transform={`translate(${bootX} ${H * 0.69}) rotate(${bootR})`}>
          <rect x={-60} y={-260} width={70} height={210} rx={20} fill={hero} stroke={T.ink} strokeWidth={T.line} />
          <path d="M-80 -60 L60 -60 Q130 -55 130 -15 L130 0 L-80 0 Z" fill={T.ink} stroke={T.ink} strokeWidth={T.line} />
        </g>
        <Air W={W} H={H} f={f} kind="dust" n={25} seed="a11" />
      </>);
    } },
    // 12: the reveal, wide: the keeper flies to the corner, the ball floats into the middle
    { at: flies - 4, dip: true, zoom: [1.02, 1.1], focus: [W / 2, H * 0.5], render: () => {
      const arrive = floats + 18;
      const tb = eio(ramp(f, flies - 4, arrive));
      const tk = eout(ramp(f, flies, flies + 14));
      const scored = f >= arrive;
      return (<>
        {stadium({ rip: ripple(arrive), cheer: scored ? 1 : 0.2 })}
        {keeper(lerp(W / 2, W * 0.8, tk), goalY - 80 * Math.sin(Math.PI * Math.min(tk, 0.9)), 0.75, "reach", scored ? "sad" : "surprised", { tilt: 75 * tk })}
        {f < arrive + 4 ? ball(W / 2, lerp(H * 0.48, goalY - 150, tb) - 140 * Math.sin(Math.PI * tb), lerp(0.9, 0.45, tb), f * 1.2) : ball(W / 2, goalY - 110, 0.45)}
        <Figure x={W * 0.22} y={gy} s={1.5} coat={hero} pose={scored ? "cheer" : "stand"} f={f} seed="hero" hair="tuft" mood={scored ? "happy" : "worried"} />
        {scored ? <Air W={W} H={H} f={f} kind="confetti" n={70} seed="a12" /> : <Air W={W} H={H} f={f} kind="dust" n={30} seed="a12d" />}
      </>);
    } },
    // 13: close on the hero, ball in hand: would you dare?
    { at: ask - 6, zoom: [1.18, 1.32], focus: [W * 0.48, gy - 450], hand: 0.25, render: () => (<>
      {stadium({ cheer: 0.6 })}
      <Figure x={W * 0.42} y={gy} s={1.75} coat={hero} pose="hold" f={f} seed="hero" hair="tuft" mood="sly" lookX={-0.3} holding={ball(0, 0, 0.4)} />
      <g opacity={pop(f, dare)}>
        <Bubble x={W * 0.77} y={gy - 880} s={0.9 * pop(f, dare)} tail={-1}><Symbol kind="question" s={1.1} /></Bubble>
      </g>
      <Air W={W} H={H} f={f} kind="confetti" n={25} seed="a13" />
    </>) },
  ];
  return <Shots f={f} shots={shots} W={W} H={H} />;
}