function Film({ f }) {
  const ground = H * 0.7;
  const S = 1.5;
  const BIG = 1.8;
  const hero = T.cast[0], cw = T.cast[1], boss = T.cast[2];

  // key words
  const snap = cue("snap");
  const cowork = cue("Your coworker");
  const again = cue("Again");
  const smiling = cue("He's smiling");
  const meeting = cue("whole meeting");
  const jaw = cue("Your jaw");
  const squeeze = cue("squeezes");
  const twist = cue("Here's the twist");
  const explode = cue("explode");
  const because = cue("Because whoever");
  const problem = cue("the problem");
  const opposite = cue("So you do");
  const breathe = cue("You breathe out");
  const setcup = cue("You set the cup");
  const smileBack = cue("smile back");
  const calmly = cue("Calmly");
  const yourName = cue("Your name");
  const quiet = cue("The room goes");
  const looking = cue("looking at him");
  const next = cue("Next time");
  const react = cue("react");

  // a whiteboard chart on the wall (the stolen work)
  const board = (x, y, s, tap) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x={-170} y={-130} width={340} height={260} rx={10} fill={T.paper} stroke={T.ink} strokeWidth={T.line} />
      {[0, 1, 2, 3].map((i) => {
        const h = (50 + i * 40) * (0.9 + 0.1 * tap);
        return <rect key={i} x={-120 + i * 65} y={100 - h} width={42} height={h} fill={i === 3 ? hero : alpha(T.ink, 0.35)} stroke={T.ink} strokeWidth={T.line * 0.7} />;
      })}
    </g>
  );

  // the room: set and back props, then the characters, then the light on top
  const room = (extra, spotX = W * 0.5, power = 0.75) => (
    <>
      <Room W={W} H={H} horizon={ground - 160} />
      <Window x={W * 0.2} y={ground - 860} w={280} hgt={360} glow={0.25} />
      {extra}
      <Spot x={spotX} top={ground - 1150} bottom={ground + 40} w={760} power={power} />
      <Air W={W} H={H} f={f} kind="dust" n={30} seed="office" />
    </>
  );

  const puffs = (x, y, from) =>
    [0, 1, 2, 3, 4].map((i) => {
      const t0 = from + i * 7;
      const k = ramp(f, t0, t0 + 40);
      return (
        <circle key={i} cx={x + 220 * k} cy={y - 30 * k + wave(f, 0.1, 6, i)} r={14 + 40 * k}
          fill={alpha(T.paper, 0.5 * (1 - k) * (k > 0 ? 1 : 0))} />
      );
    });

  const shots = [
    // 0: hook, close on the hero, the wall clock ticking, the snap about to happen
    { at: 0, zoom: [1.2, 1.32], focus: [W * 0.5, ground - 520], hand: 0.4, shake: [snap, 10], render: () => room(<>
      <Clock x={W * 0.78} y={ground - 900} s={1.1} t={600 + f * 0.6} />
      <Figure x={W * 0.45} y={ground} s={BIG} coat={hero} hair="bun" pose="stand" f={f} seed="hero"
        mood={f < snap ? "worried" : "angry"} lookX={0.6} />
    </>, W * 0.45) },

    // 1: wide meeting: the coworker points at YOUR chart, the boss applauds
    { at: cowork - 4, zoom: [1.0, 1.07], focus: [W * 0.5, ground - 380], render: () => room(<>
      {board(W * 0.72, ground - 760, 1.1, pop(f, again, 8))}
      <Table x={W * 0.42} y={ground} s={1.1} w={420} />
      <Chair x={W * 0.17} y={ground} s={1.2} facing={1} />
      <Figure x={W * 0.17} y={ground} s={S} coat={hero} hair="bun" pose="sit" f={f} seed="hero" mood={f < again ? "surprised" : "angry"} lookX={1} />
      <Figure x={W * 0.48} y={ground - 30} s={S * 0.85} coat={boss} tie pose={f > again ? "cheer" : "stand"} f={f} seed="boss" mood="happy" lookX={1} />
      <Figure x={W * 0.84} y={ground} s={S} coat={cw} hair="tuft" tie facing={-1} pose="point" armR={f > again ? 150 : 120} f={f} seed="cw" mood="happy" />
    </>, W * 0.6) },

    // 2: close on the coworker's smug smile
    { at: smiling - 4, zoom: [1.22, 1.34], focus: [W * 0.55, ground - 560], hand: 0.3, render: () => room(<>
      {board(W * 0.2, ground - 800, 1, 1)}
      <Figure x={W * 0.58} y={ground} s={BIG} coat={cw} hair="tuft" tie facing={-1} pose="idle" f={f} seed="cw" mood="sly" lookX={-0.8} />
    </>, W * 0.58) },

    // 3: everyone turns to look at the hero
    { at: meeting - 4, zoom: [1.05, 1.14], focus: [W * 0.6, ground - 420], render: () => room(<>
      <Table x={W * 0.5} y={ground} s={1.1} w={420} />
      <Figure x={W * 0.5} y={ground - 20} s={S * 0.9} coat={boss} tie facing={-1} pose="think" f={f} seed="boss" mood="neutral" lookX={-1} />
      <Figure x={W * 0.82} y={ground} s={S} coat={cw} hair="tuft" tie facing={-1} pose="idle" f={f} seed="cw" mood="sly" lookX={-1} />
      <Chair x={W * 0.08} y={ground} s={1.2} facing={1} />
    </>, W * 0.6) },

    // 4: close on the hero, jaw tight, rage rising
    { at: jaw - 4, zoom: [1.22, 1.36], focus: [W * 0.45, ground - 540], hand: 0.5, render: () => room(<>
      <Figure x={W * 0.45} y={ground} s={BIG} coat={hero} hair="bun" pose="stand" f={f} seed="hero" mood="angry" lookX={1} breath={1} />
      <g opacity={pop(f, jaw + 10)}><Emoji name="rage" x={W * 0.72} y={ground - 860} s={0.6 + 0.1 * pop(f, jaw + 10)} /></g>
    </>, W * 0.45) },

    // 5: insert: the hand squeezes the coffee cup, shaking
    { at: squeeze - 3, zoom: [1.15, 1.3], focus: [W * 0.5, H * 0.48], hand: 0.6, render: () => {
      const k = ramp(f, squeeze, squeeze + 15);
      const [dx, dy] = shake(f, squeeze + 4, 6 * k + 2, 40);
      return (<>
        <rect x={0} y={0} width={W} height={H} fill={T.wall2} />
        <rect x={0} y={H * 0.58} width={W} height={H * 0.42} fill={T.wood} />
        <Glow x={W * 0.5} y={H * 0.45} r={560} color={T.light} power={0.6} />
        <g transform={`translate(${dx} ${dy})`}>
          <Cup x={W * 0.5} y={H * 0.6} s={3.2} steam f={f} />
          <ellipse cx={W * 0.5 - 190} cy={H * 0.52} rx={70 - 10 * k} ry={95} fill={T.head} stroke={T.ink} strokeWidth={T.line} />
          <ellipse cx={W * 0.5 + 190} cy={H * 0.52} rx={70 - 10 * k} ry={95} fill={T.head} stroke={T.ink} strokeWidth={T.line} />
        </g>
      </>);
    } },

    // 6: the twist: the coworker is hoping for an explosion
    { at: twist - 4, zoom: [1.12, 1.24], focus: [W * 0.55, ground - 520], render: () => room(<>
      <Figure x={W * 0.62} y={ground} s={BIG} coat={cw} hair="tuft" tie facing={-1} pose="think" f={f} seed="cw" mood="sly" lookX={-0.6} />
      <Bubble x={W * 0.3} y={ground - 900} s={0.95} think tail={1} w={300} hgt={240}>
        <g opacity={pop(f, explode)} transform={`scale(${0.6 + 0.6 * pop(f, explode)})`}><Symbol kind="bolt" color={T.danger} s={1.2} /></g>
      </Bubble>
      <Impact x={W * 0.3} y={ground - 900} f={f} at={explode} r={160} />
    </>, W * 0.62) },

    // 7: acted out: the one who explodes becomes the problem
    { at: because - 4, zoom: [1.0, 1.08], focus: [W * 0.5, ground - 400], shake: [because + 6, 12], render: () => room(<>
      <rect x={0} y={0} width={W} height={H} fill={alpha(T.danger, 0.1 + wave(f, 0.5, 0.05))} />
      <Figure x={W * 0.25} y={ground} s={S} coat={hero} hair="bun" pose="point" armR={130 + wave(f, 0.6, 15)} f={f} seed="hero" mood="angry" lookX={1} />
      <Figure x={W * 0.55} y={ground - 20} s={S * 0.9} coat={boss} tie facing={-1} pose={f > problem ? "facepalm" : "scared"} f={f} seed="boss" mood="worried" />
      <Figure x={W * 0.82} y={ground} s={S} coat={cw} hair="tuft" tie facing={-1} pose="shrug" f={f} seed="cw" mood="sly" />
      <Impact x={W * 0.25} y={ground - 700} f={f} at={because + 4} r={140} />
    </>, W * 0.25, 0.9) },

    // 8: the opposite: eyes closed, a long slow exhale
    { at: opposite - 4, zoom: [1.2, 1.33], focus: [W * 0.45, ground - 540], render: () => room(<>
      <Figure x={W * 0.42} y={ground} s={BIG} coat={hero} hair="bun" pose="idle" f={f} seed="hero"
        mood={f < breathe ? "angry" : f < breathe + 60 ? "sleepy" : "neutral"} lookX={0.4} />
      {puffs(W * 0.42 + 70, ground - 400 * BIG * 0.98, breathe)}
    </>, W * 0.42, 0.6) },

    // 9: the cup goes down, the hero smiles back, the coworker is thrown
    { at: setcup - 4, zoom: [1.05, 1.13], focus: [W * 0.5, ground - 420], render: () => {
      const down = f > setcup + 10;
      return room(<>
        <Table x={W * 0.5} y={ground} s={1.1} w={380} />
        {down && <Cup x={W * 0.42} y={ground - 175 + 30 * (1 - eout(ramp(f, setcup + 10, setcup + 18)))} s={0.9} steam f={f} />}
        <Figure x={W * 0.2} y={ground} s={S} coat={hero} hair="bun" pose={down ? "stand" : "hold"} f={f} seed="hero"
          holding={down ? null : <Cup s={0.5} />} mood={f > smileBack ? "happy" : "neutral"} lookX={1} />
        <Figure x={W * 0.82} y={ground} s={S} coat={cw} hair="tuft" tie facing={-1} pose="idle" f={f} seed="cw"
          mood={f > smileBack + 8 ? "surprised" : "sly"} lookX={-1} />
      </>, W * 0.35);
    } },

    // 10: insert: the laptop opens, the proof: your name on the file
    { at: calmly - 4, zoom: [1.12, 1.26], focus: [W * 0.5, H * 0.46], render: () => {
      const o = eout(ramp(f, calmly, calmly + 16));
      const scr = 360;
      return (<>
        <rect x={0} y={0} width={W} height={H} fill={T.wall2} />
        <rect x={0} y={H * 0.56} width={W} height={H * 0.44} fill={T.wood} />
        <Glow x={W * 0.5} y={H * 0.45} r={600} color={T.screen} power={0.3 + 0.5 * o} />
        <g transform={`translate(${W * 0.5} ${H * 0.58})`}>
          <g transform={`scale(1 ${Math.max(0.05, o)})`}>
            <rect x={-300} y={-scr} width={600} height={scr} rx={16} fill={T.metal} stroke={T.ink} strokeWidth={T.line} />
            <rect x={-270} y={-scr + 26} width={540} height={scr - 52} rx={8} fill={mix(T.screen, T.ink, 0.15 * (1 - o))} />
          </g>
          <path d="M -340 0 L 340 0 L 380 40 L -380 40 Z" fill={T.metal} stroke={T.ink} strokeWidth={T.line} />
          <g opacity={ramp(f, yourName, yourName + 6)}>
            <Sign x={0} y={-scr / 2} text="BY: YOU" size={64} rot={0} />
          </g>
        </g>
      </>);
    } },

    // 11: payoff wide: the light, and every face, turn to the coworker
    { at: quiet - 4, zoom: [1.0, 1.08], focus: [W * 0.55, ground - 400], dip: true, render: () => room(<>
      <Table x={W * 0.45} y={ground} s={1.1} w={380} />
      <Laptop x={W * 0.4} y={ground - 175} s={0.9} on />
      <Figure x={W * 0.17} y={ground} s={S} coat={hero} hair="bun" pose="idle" f={f} seed="hero" mood="happy" lookX={1} />
      <Figure x={W * 0.52} y={ground - 20} s={S * 0.9} coat={boss} tie facing={f > looking - 6 ? 1 : -1} pose="stand" f={f} seed="boss" mood="neutral" lookX={1} />
      <Figure x={W * 0.84} y={ground} s={S} coat={cw} hair="tuft" tie facing={-1} pose="scared" f={f} seed="cw" mood="scared" />
      <g opacity={pop(f, looking)}><Emoji name="eyes" x={W * 0.52} y={ground - 720} s={0.5} /></g>
    </>, keys(f, [[quiet, W * 0.3], [looking, W * 0.82]]), 0.85) },

    // 12: hold on the hero, calm, the question
    { at: next - 6, zoom: [1.18, 1.3], focus: [W * 0.45, ground - 540], hand: 0.25, render: () => room(<>
      <Figure x={W * 0.42} y={ground} s={BIG} coat={hero} hair="bun" pose="idle" f={f} seed="hero" mood="sly" lookX={-0.2} />
      <g opacity={pop(f, react)}>
        <Bubble x={W * 0.75} y={ground - 900} s={0.85} tail={-1}><Symbol kind="question" s={1.1} /></Bubble>
      </g>
    </>, W * 0.42, 0.7) },
  ];
  return <Shots f={f} shots={shots} W={W} H={H} />;
}