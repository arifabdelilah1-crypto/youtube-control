// Example film by our best writer: "Trauma Bonding (German)" (look "noir", 9:16). Study how each shot is built: the set, the props drawn in SVG,
// big characters, light, air, close-ups on the emotional beats, every action on its word with cue().
// Narration (one line per scene):
//   0 Du packst zum dritten Mal deinen Koffer. Und bleibst wieder.
//   1 Er schreit dich an. Dann tagelang eisiges Schweigen.
//   2 Und plötzlich... Blumen. Ein Lächeln. Er ist wieder der Mensch, den du liebst.
//   3 Du denkst: Jetzt wird alles gut. Aber genau dieser Wechsel ist die Falle.
//   4 Psychologen nennen es intermittierende Verstärkung.
//   5 Tiere mit seltenem Futter drücken den Hebel am längsten.
//   6 Genau so fesseln Spielautomaten ihre Spieler.
//   7 Dein Gehirn wartet auf den nächsten guten Tag... wie auf einen Jackpot.
//   8 Je schlimmer der Absturz, desto süßer die Versöhnung.
//   9 Du nimmst den Koffer. Du öffnest die Tür. Und diesmal gehst du.
//   10 Auf welchen guten Tag wartest du noch?

function Film({ f }) {
  const ground = H * 0.7;
  const heroX = W * 0.32;
  const S = 1.55;
  const hero = T.cast[0];
  const partner = T.cast[1];
  const doc = T.cast[2];

  const stay = cue("bleibst");
  const yell = cue("schreit");
  const silent = cue("Schweigen");
  const flowersAt = cue("Blumen");
  const smile = cue("Lächeln");
  const love = cue("liebst");
  const think = cue("Jetzt wird");
  const trap = cue("Falle");
  const psy = cue("Psychologen");
  const animals = cue("Tiere");
  const lever = cue("Hebel");
  const slots = cue("Spielautomaten");
  const brain = cue("Dein Gehirn");
  const jack = cue("Jackpot");
  const crash = cue("Absturz");
  const sweet = cue("Versöhnung");
  const take = cue("nimmst");
  const doorAt = cue("Tür");
  const go = cue("diesmal");
  const ask = cue("Auf welchen");

  const room = (extra, power = 0.55) => (
    <>
      <Room W={W} H={H} horizon={ground} />
      <Window x={W * 0.8} y={ground - 640} w={240} hgt={320} night glow={0.25} />
      <Lamp x={W * 0.9} y={ground} s={1.2} on />
      <Glow x={W * 0.9} y={ground - 430} r={520} color={T.light} power={power + wave(f, 0.3, 0.04)} />
      {extra}
      <Air W={W} H={H} f={f} kind="dust" n={30} seed="rm" />
    </>
  );

  const suitcase = (x, y, s, o = 0) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x={-100} y={-120} width={200} height={120} rx={14} fill={T.wood} stroke={T.ink} strokeWidth={T.line} />
      <rect x={-80} y={-118} width={160} height={10} fill={alpha(hero, 0.8 * o)} />
      <g transform={`translate(-100 -120) rotate(${-o * 100})`}>
        <rect x={0} y={-14} width={200} height={16} rx={6} fill={mix(T.wood, T.paper, 0.2)} stroke={T.ink} strokeWidth={T.line} />
      </g>
      <path d="M -30 -120 Q 0 -150 30 -120" fill="none" stroke={T.ink} strokeWidth={T.line * 1.5} />
    </g>
  );

  const bouquet = (x, y, s) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {[-30, -10, 10, 30].map((a, i) => (
        <g key={i}>
          <path d={`M 0 40 L ${a} -40`} stroke={T.plant} strokeWidth={6} />
          <circle cx={a} cy={-48} r={18} fill={partner} stroke={T.ink} strokeWidth={T.line} />
          <circle cx={a} cy={-48} r={6} fill={T.light} />
        </g>
      ))}
      <path d="M -24 10 L 24 10 L 10 50 L -10 50 Z" fill={T.paper} stroke={T.ink} strokeWidth={T.line} />
    </g>
  );

  const leverBox = (cx, cy, s) => {
    const period = f >= lever ? 8 : 14;
    const t = Math.max(0, f - animals);
    const phase = t % period;
    const k = Math.sin(Math.PI * clamp01(phase / period));
    const n = Math.floor(t / period);
    const reward = rnd(n * 7.3 + 1) > 0.72;
    const py = lerp(-150, 70, eio(clamp01(phase / period)));
    return (
      <g transform={`translate(${cx} ${cy}) scale(${s})`}>
        <rect x={-260} y={-260} width={520} height={360} rx={10} fill={alpha(T.glass, 0.25)} stroke={T.ink} strokeWidth={T.line} />
        <rect x={-270} y={100} width={540} height={30} fill={T.metal} stroke={T.ink} strokeWidth={T.line} />
        <rect x={150} y={-260} width={30} height={220} fill={T.metal} stroke={T.ink} strokeWidth={T.line} />
        <rect x={130} y={60} width={70} height={40} fill={T.metal} stroke={T.ink} strokeWidth={T.line} />
        {reward && t > 0 && <circle cx={165} cy={py} r={10} fill={T.wood} stroke={T.ink} strokeWidth={2} />}
        <g transform={`translate(110 0) rotate(${-25 + 35 * k})`}>
          <rect x={-8} y={-70} width={16} height={70} fill={T.metal} stroke={T.ink} strokeWidth={T.line} />
          <circle cx={0} cy={-70} r={14} fill={T.danger} stroke={T.ink} strokeWidth={T.line} />
        </g>
        <g transform={`translate(${-20 + 30 * k} 70)`}>
          <path d="M -90 10 Q -140 0 -150 -30" fill="none" stroke={T.ink} strokeWidth={4} />
          <ellipse cx={-30} cy={0} rx={70} ry={36} fill={T.metal} stroke={T.ink} strokeWidth={T.line} />
          <circle cx={40} cy={-20} r={28} fill={T.metal} stroke={T.ink} strokeWidth={T.line} />
          <circle cx={30} cy={-50} r={14} fill={T.head} stroke={T.ink} strokeWidth={T.line} />
          <circle cx={52} cy={-24} r={4} fill={T.ink} />
        </g>
      </g>
    );
  };

  const kinds = ["heart", "cross", "star", "bolt"];
  const slotMachine = (x, y, s) => {
    const pull = keys(f, [[slots, 0], [slots + 6, 1], [slots + 16, 0]]);
    return (
      <g transform={`translate(${x} ${y}) scale(${s})`}>
        <rect x={-170} y={-560} width={340} height={560} rx={24} fill={T.wall2} stroke={T.ink} strokeWidth={T.line} />
        <rect x={-140} y={-440} width={280} height={120} rx={10} fill={T.paper} stroke={T.ink} strokeWidth={T.line} />
        {[0, 1, 2].map((i) => {
          const stop = slots + 26 + i * 9;
          const kind = f < stop ? kinds[Math.floor(f / 3 + i * 2) % 4] : (i < 2 ? "heart" : "cross");
          return <Symbol key={i} x={-92 + i * 92} y={-380} s={0.7} kind={kind} color={kind === "heart" ? T.danger : T.ink} />;
        })}
        <rect x={-120} y={-200} width={240} height={40} rx={8} fill={T.ink} />
        <g transform={`translate(170 -380) rotate(${pull * 70})`}>
          <rect x={0} y={-6} width={20} height={12} fill={T.metal} />
          <rect x={14} y={-160} width={12} height={160} fill={T.metal} stroke={T.ink} strokeWidth={3} />
          <circle cx={20} cy={-170} r={22} fill={T.danger} stroke={T.ink} strokeWidth={T.line} />
        </g>
      </g>
    );
  };

  const shots = [
    // 0: packing the suitcase... then staying
    { at: 0, zoom: [1, 1.07], focus: [W * 0.45, ground - 300], render: () => room(<>
      {suitcase(W * 0.6, ground, 1.3, f < stay ? 1 : 1 - ramp(f, stay, stay + 10))}
      <Figure x={heroX} y={ground} s={S} coat={hero} hair="long" f={f} seed="hero"
        pose={f < stay ? "hold" : "sad"} mood={f < stay ? "worried" : "sad"} lookX={f < stay ? 0.6 : 0.2}
        holding={f < stay ? <rect x={-50} y={-20} width={100} height={40} rx={6} fill={hero} stroke={T.ink} strokeWidth={T.line} /> : null} />
    </>) },
    // 1: he yells
    { at: yell - 4, zoom: [1.05, 1.15], focus: [W * 0.5, ground - 380], shake: [yell, 16], render: () => room(<>
      <Glow x={W * 0.7} y={ground - 500} r={420} color={T.danger} power={0.35 * ramp(f, yell, yell + 6)} />
      <Figure x={W * 0.72} y={ground} s={S} facing={-1} coat={partner} f={f} seed="him" pose="point" mood="angry" />
      <Impact x={W * 0.56} y={ground - 560} f={f} at={yell + 2} r={110} />
      <Figure x={heroX - 30} y={ground} s={S} coat={hero} hair="long" f={f} seed="hero" pose="scared" mood="scared" lookX={0.6} />
    </>) },
    // 2: days of silence, the clock races
    { at: silent - 4, zoom: [1.02, 1.1], focus: [W * 0.5, ground - 320], render: (lf) => room(<>
      <Clock x={W * 0.5} y={ground - 820} s={1.2} t={lf * 12} />
      <Chair x={heroX} y={ground} s={1.3} facing={1} />
      <Figure x={heroX} y={ground} s={S} coat={hero} hair="long" f={f} seed="hero" pose="sit" mood="sad" lookX={0.4} />
      <Figure x={W * 0.76} y={ground} s={S} facing={1} coat={partner} f={f} seed="him" pose="idle" mood="angry" />
    </>, 0.35) },
    // 3: suddenly flowers, a smile
    { at: flowersAt - 6, zoom: [1.08, 1.18], focus: [W * 0.5, ground - 380], render: () => room(<>
      <Figure x={keys(f, [[flowersAt - 6, W * 1.05], [flowersAt + 14, W * 0.68]])} y={ground} s={S} facing={-1} coat={partner} f={f} seed="him"
        pose={f < flowersAt + 14 ? "walk" : "hold"} mood={f >= smile ? "happy" : "neutral"} holding={bouquet(0, 0, 0.9)} />
      <Figure x={heroX} y={ground} s={S} coat={hero} hair="long" f={f} seed="hero" pose="stand" mood={f >= love ? "happy" : "surprised"} lookX={0.7} />
      <g opacity={pop(f, love)}><Symbol x={heroX + 40} y={ground - 820} s={0.9 * pop(f, love)} kind="heart" color={T.danger} /></g>
    </>, 0.7) },
    // 4: close-up, she hopes
    { at: think - 4, zoom: [1.2, 1.32], focus: [heroX + 140, ground - 560], hand: 0.3, render: () => room(<>
      <Figure x={heroX + 80} y={ground} s={S * 1.15} coat={hero} hair="long" f={f} seed="hero" pose="think" mood="happy" lookX={0.3} />
      <g opacity={pop(f, think + 4)}>
        <Bubble x={heroX + 440} y={ground - 900} s={0.85} think tail={-1}><Symbol kind="heart" color={T.danger} s={1.1} /></Bubble>
      </g>
    </>, 0.65) },
    // 5: the trap: bars fall around her
    { at: trap - 8, dip: true, zoom: [1.05, 1.14], focus: [heroX + 100, ground - 380], shake: [trap + 10, 12], render: () => (<>
      <Room W={W} H={H} horizon={ground} />
      <rect x={0} y={0} width={W} height={H} fill={alpha(T.bg, 0.5)} />
      <Spot x={heroX + 100} top={ground - 1100} bottom={ground + 20} w={620} color={T.light} />
      <Figure x={heroX + 100} y={ground} s={S} coat={hero} hair="long" f={f} seed="hero" pose={f < trap + 10 ? "stand" : "scared"} mood={f < trap + 10 ? "happy" : "scared"} lookX={wave(f, 0.1, 0.8)} />
      <g transform={`translate(0 ${-1000 * (1 - eout(ramp(f, trap, trap + 10)))})`}>
        <rect x={heroX - 200} y={ground - 860} width={600} height={24} fill={T.metal} stroke={T.ink} strokeWidth={T.line} />
        {Array.from({ length: 7 }, (_, i) => (
          <rect key={i} x={heroX - 190 + i * 95} y={ground - 850} width={16} height={850} fill={T.metal} stroke={T.ink} strokeWidth={3} />
        ))}
      </g>
      <Impact x={heroX + 100} y={ground} f={f} at={trap + 10} r={160} />
      <Air W={W} H={H} f={f} kind="dust" n={40} seed="tr" />
    </>) },
    // 6: the psychologist points at the experiment
    { at: psy - 4, zoom: [1.02, 1.1], focus: [W * 0.5, ground - 360], render: () => (<>
      <Stage W={W} H={H} horizon={ground} x={W * 0.62} />
      <Table x={W * 0.65} y={ground} s={1.3} w={360} />
      {leverBox(W * 0.65, ground - 270, 0.5)}
      <Figure x={W * 0.24} y={ground} s={S} coat={doc} hair="tuft" tie f={f} seed="doc" pose="point" mood="neutral" lookX={0.5} />
      <Air W={W} H={H} f={f} kind="dust" n={30} seed="st" />
    </>) },
    // 7: insert: the animal presses the lever, food only sometimes
    { at: animals - 4, zoom: [1.15, 1.28], focus: [W * 0.5, H * 0.45], hand: 0.4, render: () => (<>
      <rect x={0} y={0} width={W} height={H} fill={T.floor2} />
      <Glow x={W / 2} y={H * 0.3} r={650} color={T.light} power={0.55 + wave(f, 0.5, 0.06)} />
      <circle cx={W / 2} cy={H * 0.18} r={22} fill={T.light} />
      {leverBox(W / 2, H * 0.5, 1.4)}
    </>) },
    // 8: the slot machine: almost, always almost
    { at: slots - 4, zoom: [1.04, 1.14], focus: [W * 0.5, ground - 400], render: () => (<>
      <Room W={W} H={H} horizon={ground} />
      <rect x={0} y={0} width={W} height={H} fill={alpha(T.bg, 0.45)} />
      <Glow x={W * 0.64} y={ground - 500} r={520} color={T.glow} power={0.5 + 0.2 * Math.abs(wave(f, 0.6, 1))} />
      {slotMachine(W * 0.64, ground, 1.2)}
      <Figure x={heroX - 20} y={ground} s={S} coat={hero} hair="long" f={f} seed="hero" pose="reach" mood={f > slots + 44 ? "sad" : "surprised"} lookX={0.8} />
      <Air W={W} H={H} f={f} kind="dust" n={25} seed="sl" />
    </>) },
    // 9: waiting on the phone like a jackpot
    { at: brain - 4, zoom: [1.2, 1.34], focus: [W * 0.48, ground - 520], hand: 0.3, render: () => (<>
      <Room W={W} H={H} horizon={ground} />
      <rect x={0} y={0} width={W} height={H} fill={alpha(T.bg, 0.6)} />
      <Glow x={W * 0.55} y={ground - 500} r={500} color={T.screen} power={f >= jack ? 0.8 : 0.15} />
      <Figure x={W * 0.45} y={ground} s={S * 1.1} coat={hero} hair="long" f={f} seed="hero" pose="phone" mood={f >= jack ? "happy" : "worried"} lookX={0.3}
        holding={<Phone s={0.4} on={f >= jack} buzz={jack} screen={<Symbol kind="heart" color={T.danger} />} />} />
      {Array.from({ length: 6 }, (_, i) => {
        const t = pop(f, jack + i * 2, 14);
        return <g key={i} opacity={t}><Coin x={W * 0.55 + Math.cos(i * 1.05) * 300 * t} y={ground - 620 + Math.sin(i * 1.05) * 260 * t} s={0.8} spin={f * 0.2 + i} /></g>;
      })}
    </>) },
    // 10: crash, then sweet reconciliation
    { at: crash - 4, zoom: [1.03, 1.12], focus: [W * 0.5, ground - 360], shake: [crash, 10], render: () => room(<>
      <Glow x={W * 0.6} y={ground - 450} r={520} color={T.danger} power={0.4 * (1 - ramp(f, sweet - 4, sweet + 8))} />
      <Glow x={W * 0.5} y={ground - 450} r={520} color={T.light} power={0.6 * ramp(f, sweet - 4, sweet + 8)} />
      <Figure x={keys(f, [[sweet - 4, W * 0.74], [sweet + 10, W * 0.56]])} y={ground} s={S} facing={-1} coat={partner} f={f} seed="him"
        pose={f < sweet ? "point" : "reach"} mood={f < sweet ? "angry" : "happy"} />
      <Figure x={heroX} y={ground} s={S} coat={hero} hair="long" f={f} seed="hero" pose={f < sweet ? "sad" : "reach"} mood={f < sweet ? "sad" : "happy"} lookX={0.6} />
    </>, 0.3) },
    // 11: she takes the suitcase and leaves
    { at: take - 4, zoom: [1.02, 1.1], focus: [W * 0.55, ground - 360], render: () => {
      const x = keys(f, [[take + 6, heroX], [doorAt - 2, W * 0.62], [go, W * 0.62], [go + 30, W * 0.84]]);
      const moving = (f > take + 6 && f < doorAt - 2) || f > go;
      return room(<>
        <Door x={W * 0.8} y={ground} s={1.5} open={ramp(f, doorAt, doorAt + 14)} glow={ramp(f, doorAt, doorAt + 14)} />
        <Glow x={W * 0.8} y={ground - 300} r={420} color={T.light} power={0.7 * ramp(f, doorAt, doorAt + 14)} />
        <g opacity={1 - ramp(f, go + 24, go + 40)}>
          <Figure x={x} y={ground} s={S} coat={hero} hair="long" f={f} seed="hero" pose={moving ? "walk" : "hold"} mood="neutral" lookX={0.6}
            holding={suitcase(0, 60, 0.45, 0)} />
        </g>
      </>, 0.35);
    } },
    // 12: close on her in the doorway light: the question
    { at: ask - 6, zoom: [1.18, 1.3], focus: [W * 0.5, ground - 520], hand: 0.25, render: () => (<>
      <Outside W={W} H={H} horizon={ground} time="dusk" f={f} seed="out" city />
      <Glow x={W * 0.5} y={ground - 500} r={650} color={T.light} power={0.55 + wave(f, 0.05, 0.05)} />
      <Figure x={W * 0.42} y={ground} s={S * 1.1} facing={-1} coat={hero} hair="long" f={f} seed="hero" pose="hold" mood="neutral" lookX={-0.4}
        holding={suitcase(0, 60, 0.45, 0)} />
      <g opacity={pop(f, ask + 6)}>
        <Bubble x={W * 0.72} y={ground - 920} s={0.85} tail={-1}><Symbol kind="question" s={1.1} /></Bubble>
      </g>
      <Air W={W} H={H} f={f} kind="dust" n={35} seed="end" />
    </>) },
  ];
  return <Shots f={f} shots={shots} W={W} H={H} />;
}
