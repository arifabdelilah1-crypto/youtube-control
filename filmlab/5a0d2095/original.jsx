function Film({ f }) {
  const ground = H * 0.7;
  const S = 1.55;
  const hero = T.cast[0];
  const pal = T.cast[1];

  const cBill = cue("hundred dollar bill");
  const cSame = cue("Same street");
  const cChoices = cue("different choices");
  const cSneak = cue("sneakers");
  const cLunch = cue("before lunch");
  const cFold = cue("fold yours");
  const cDrop = cue("drop it");
  const cMonth = cue("month later");
  const cScuff = cue("scuffed");
  const cStill = cue("still holds");
  const cTwist = cue("twist");
  const cNever = cue("never about");
  const cPay1 = cue("Every payday");
  const cPay2 = cue("Every payday", 2);
  const cShiny = cue("next shiny thing");
  const cYears = cue("Years later");
  const cCloset = cue("closet");
  const cAsk = cue("what will");

  const bill = (x, y, s, rot = 0, label = false) => (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
      <rect x={-80} y={-36} width={160} height={72} rx={6} fill={T.money} stroke={T.ink} strokeWidth={T.line} />
      <rect x={-66} y={-24} width={132} height={48} rx={4} fill="none" stroke={alpha(T.ink, 0.35)} strokeWidth={2} />
      <circle r={20} fill={alpha(T.paper, 0.6)} stroke={T.ink} strokeWidth={T.line * 0.6} />
      {label ? <text x={0} y={9} textAnchor="middle" fontSize={24} fontWeight={700} fill={T.ink}>100</text> : null}
    </g>
  );

  const jar = (x, y, s, fillK) => {
    const h = 200 * clamp01(fillK);
    const n = Math.max(0, Math.floor(h / 16));
    return (
      <g transform={`translate(${x} ${y}) scale(${s})`}>
        <rect x={-90} y={-240} width={180} height={240} rx={30} fill={alpha(T.glass, 0.3)} stroke={T.ink} strokeWidth={T.line} />
        {h > 1 ? <rect x={-76} y={-12 - h} width={152} height={h} rx={6} fill={T.money} stroke={alpha(T.ink, 0.6)} strokeWidth={2} /> : null}
        {Array.from({ length: n }, (_, i) => (
          <line key={i} x1={-70} x2={70} y1={-12 - (i + 1) * 16} y2={-12 - (i + 1) * 16 + (i % 2 ? 4 : -4)} stroke={alpha(T.ink, 0.35)} strokeWidth={2} />
        ))}
        <rect x={-62} y={-215} width={18} height={160} rx={9} fill={alpha(T.paper, 0.5)} />
        <rect x={-100} y={-272} width={200} height={36} rx={8} fill={T.metal} stroke={T.ink} strokeWidth={T.line} />
      </g>
    );
  };

  const sneaker = (x, y, s, scuff = 0, rot = 0) => (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
      <path d="M-74 0 L74 0 Q86 -12 72 -26 L24 -36 L-6 -64 L-62 -64 Q-80 -30 -74 0 Z" fill={T.cast[2]} stroke={T.ink} strokeWidth={T.line} />
      <rect x={-78} y={-6} width={160} height={14} rx={6} fill={T.paper} stroke={T.ink} strokeWidth={T.line} />
      <path d="M-40 -30 L10 -20" stroke={T.paper} strokeWidth={8} strokeLinecap="round" />
      <g opacity={clamp01(scuff)}>
        <path d="M30 -24 l14 6 l-6 6 l16 4" stroke={T.ink} strokeWidth={4} fill="none" />
        <path d="M-50 -46 l10 10 l-12 4" stroke={T.ink} strokeWidth={4} fill="none" />
        <circle cx={-20} cy={-14} r={6} fill={alpha(T.ink, 0.5)} />
      </g>
    </g>
  );

  const closet = (x, y, s, openK, bulge = 0) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x={-150} y={-520} width={300} height={520} rx={8} fill={T.wood} stroke={T.ink} strokeWidth={T.line} />
      <rect x={-130} y={-500} width={260} height={480} fill={mix(T.wood, T.ink, 0.5)} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <rect key={i} x={-120 + (i % 3) * 82} y={-120 - Math.floor(i / 3) * 110} width={76} height={100} rx={4} fill={T.cast[2 + (i % 4)]} stroke={T.ink} strokeWidth={T.line} />
      ))}
      <g transform={`translate(-130 0) scale(${1 - 0.85 * openK} 1) translate(${bulge * 6} 0)`}>
        <rect x={0} y={-500} width={130} height={480} fill={mix(T.wood, T.paper, 0.15)} stroke={T.ink} strokeWidth={T.line} />
        <circle cx={112} cy={-260} r={8} fill={T.metal} />
      </g>
      <g transform={`translate(130 0) scale(${-(1 - 0.85 * openK)} 1) translate(${bulge * 6} 0)`}>
        <rect x={0} y={-500} width={130} height={480} fill={mix(T.wood, T.paper, 0.15)} stroke={T.ink} strokeWidth={T.line} />
        <circle cx={112} cy={-260} r={8} fill={T.metal} />
      </g>
    </g>
  );

  const street = (time, extra) => (
    <>
      <Outside W={W} H={H} horizon={ground} time={time} city f={f} seed="st" />
      {extra}
      <Air W={W} H={H} f={f} kind="dust" n={30} seed="d1" />
    </>
  );

  const room = (lampX, extra) => (
    <>
      <Room W={W} H={H} horizon={ground} />
      <Window x={W * 0.75} y={ground - 700} w={260} hgt={300} night glow={0.2} />
      <Lamp x={lampX} y={ground - 330} s={1.2} on />
      <Spot x={lampX} top={ground - 600} bottom={ground + 40} w={700} color={T.light} power={0.6} />
      {extra}
      <Air W={W} H={H} f={f} kind="dust" n={25} seed="d2" />
    </>
  );

  const shots = [
    // 0 wide street: two friends walk in, two bills on the pavement
    { at: 0, zoom: [1, 1.07], focus: [W * 0.5, ground - 260], render: () => street("day", <>
      <Glow x={W * 0.5} y={ground - 20} r={200} color={T.glow} power={0.5 + wave(f, 0.15, 0.25)} />
      {bill(W * 0.42, ground - 14 - 6 * wave(f, 0.2, 1), 0.7, -10)}
      {bill(W * 0.58, ground - 14 - 6 * wave(f, 0.2, 1, 2), 0.7, 12)}
      <Figure x={keys(f, [[0, -150], [Math.max(cBill - 10, 20), W * 0.24]])} y={ground} s={1.4} coat={hero} pose={f < cBill - 10 ? "walk" : "point"} f={f} seed="hero" hat="cap" mood={f < cBill - 4 ? "neutral" : "surprised"} lookX={0.6} />
      <Figure x={keys(f, [[0, W + 150], [Math.max(cBill - 10, 20), W * 0.76]])} y={ground} s={1.4} facing={-1} coat={pal} pose={f < cBill - 10 ? "walk" : "point"} f={f} seed="pal" hair="bun" mood={f < cBill - 4 ? "neutral" : "surprised"} lookX={0.6} />
    </>) },
    // 1 insert: the two bills lifted into the light
    { at: cBill - 4, zoom: [1.2, 1.32], focus: [W / 2, H * 0.42], hand: 0.5, render: () => (<>
      <rect x={0} y={0} width={W} height={H} fill={T.floor2} />
      <Glow x={W / 2} y={H * 0.42} r={560} color={T.light} power={0.7} />
      {bill(W * 0.36, H * 0.42 - 120 * eout(ramp(f, cBill, cBill + 14)) + 8 * wave(f, 0.12, 1), 2.1, -8 + 4 * wave(f, 0.1, 1), true)}
      {bill(W * 0.64, H * 0.46 - 120 * eout(ramp(f, cBill + 4, cBill + 18)) + 8 * wave(f, 0.12, 1, 1.5), 2.1, 10 + 4 * wave(f, 0.1, 1, 1))}
      <Air W={W} H={H} f={f} kind="dust" n={40} seed="d3" />
    </>) },
    // 2 back to back, then they walk apart
    { at: cSame - 4, zoom: [1.04, 1.14], focus: [W * 0.5, ground - 320], render: () => street("dusk", <>
      <Spot x={W * 0.5} top={ground - 950} bottom={ground + 20} w={760} color={T.light} power={0.55} />
      <Figure x={keys(f, [[cChoices, W * 0.4], [cChoices + 40, W * 0.12]])} y={ground} s={S} facing={-1} coat={hero} pose={f > cChoices ? "walk" : "hold"} f={f} seed="hero" hat="cap" mood="neutral" holding={bill(0, 0, 0.35)} />
      <Figure x={keys(f, [[cChoices, W * 0.6], [cChoices + 40, W * 0.88]])} y={ground} s={S} facing={1} coat={pal} pose={f > cChoices ? "walk" : "hold"} f={f} seed="pal" hair="bun" mood="happy" holding={bill(0, 0, 0.35)} />
    </>) },
    // 3 the shop: bill out, sneakers in, before noon
    { at: cSneak - 6, zoom: [1.05, 1.15], focus: [W * 0.5, ground - 320], render: () => room(W * 0.55, <>
      <Clock x={W * 0.22} y={ground - 760} s={1.1} t={lerp(660, 715, ramp(f, cSneak - 6, cLunch + 20))} />
      <Table x={W * 0.66} y={ground} w={380} />
      {bill(lerp(W * 0.42, W * 0.7, eio(ramp(f, cSneak, cSneak + 14))), ground - 300 - 80 * Math.sin(Math.PI * ramp(f, cSneak, cSneak + 14)), 0.6, 15)}
      <Figure x={W * 0.32} y={ground} s={S} coat={pal} pose={f > cLunch ? "cheer" : "hold"} f={f} seed="pal" hair="bun" mood="happy" holding={f > cLunch ? null : sneaker(0, 0, 0.5 * pop(f, cSneak + 6))} />
      {f > cLunch ? sneaker(W * 0.32, ground - 700 - 10 * wave(f, 0.2, 1), 0.8 * pop(f, cLunch), -10) : null}
    </>) },
    // 4 home: fold the bill, drop it in the jar
    { at: cFold - 4, zoom: [1.06, 1.16], focus: [W * 0.55, ground - 320], render: () => room(W * 0.7, <>
      <Table x={W * 0.7} y={ground} w={340} />
      {jar(W * 0.7, ground - 250, 0.9, f > cDrop + 14 ? 0.08 : 0)}
      {f < cDrop + 14 ? bill(lerp(W * 0.46, W * 0.7, eio(ramp(f, cDrop, cDrop + 14))), lerp(ground - 380, ground - 330, ramp(f, cDrop, cDrop + 14)) - 120 * Math.sin(Math.PI * ramp(f, cDrop, cDrop + 14)), lerp(0.6, 0.3, ramp(f, cFold, cDrop)), 30 * ramp(f, cDrop, cDrop + 14)) : null}
      <Figure x={W * 0.3} y={ground} s={S} coat={hero} pose={f > cDrop ? "point" : "hold"} f={f} seed="hero" hat="cap" mood={f > cDrop + 10 ? "happy" : "neutral"} lookX={0.8} />
    </>) },
    // 5 insert: sneakers kicked under the bed, scuffed
    { at: cMonth - 4, zoom: [1.15, 1.28], focus: [W * 0.5, ground - 120], hand: 0.3, render: () => (<>
      <Room W={W} H={H} horizon={ground - 300} />
      <Window x={W * 0.3} y={ground - 700} w={240} hgt={280} night={false} glow={0.6} />
      <Spot x={W * 0.3} top={ground - 700} bottom={ground + 40} w={600} color={T.light} power={0.5} />
      <Bed x={W * 0.62} y={ground} s={1.3} />
      {sneaker(lerp(W * 0.3, W * 0.48, eio(ramp(f, cMonth, cMonth + 30))), ground + 20, 1.4, ramp(f, cScuff, cScuff + 20), -6)}
      {sneaker(lerp(W * 0.18, W * 0.38, eio(ramp(f, cMonth + 6, cMonth + 36))), ground + 60, 1.4, ramp(f, cScuff + 5, cScuff + 25), 18)}
      <Air W={W} H={H} f={f} kind="dust" n={60} seed="d4" />
    </>) },
    // 6 close on the jar, still a hundred
    { at: cStill - 4, zoom: [1.18, 1.3], focus: [W * 0.55, ground - 380], render: () => room(W * 0.62, <>
      <Table x={W * 0.64} y={ground} w={360} />
      <Glow x={W * 0.64} y={ground - 380} r={260} color={T.glow} power={0.5 + wave(f, 0.1, 0.2)} />
      {jar(W * 0.64, ground - 250, 1.1, 0.08)}
      <Figure x={W * 0.28} y={ground} s={S} coat={hero} pose="idle" f={f} seed="hero" hat="cap" mood="happy" lookX={0.7} />
    </>) },
    // 7 the twist: same bills, they fall away
    { at: cTwist - 6, dip: true, zoom: [1.02, 1.1], focus: [W * 0.5, ground - 320], render: () => (<>
      <Stage W={W} H={H} horizon={ground} x={W / 2} />
      {f < cNever ? null : <>
        {bill(W * 0.36, lerp(ground - 330, ground - 12, ein(ramp(f, cNever, cNever + 16))), 0.55, lerp(0, 70, ramp(f, cNever, cNever + 16)))}
        {bill(W * 0.64, lerp(ground - 330, ground - 12, ein(ramp(f, cNever + 3, cNever + 19))), 0.55, lerp(0, -60, ramp(f, cNever + 3, cNever + 19)))}
      </>}
      <Figure x={W * 0.28} y={ground} s={S} coat={hero} pose={f < cNever ? "hold" : "shrug"} f={f} seed="hero" hat="cap" mood={f < cNever ? "neutral" : "surprised"} lookX={1} holding={f < cNever ? bill(0, 0, 0.35) : null} />
      <Figure x={W * 0.72} y={ground} s={S} facing={-1} coat={pal} pose={f < cNever ? "hold" : "shrug"} f={f} seed="pal" hair="bun" mood={f < cNever ? "happy" : "surprised"} lookX={1} holding={f < cNever ? bill(0, 0, 0.35) : null} />
      <Air W={W} H={H} f={f} kind="dust" n={40} seed="d5" />
    </>) },
    // 8 every payday: bills drop in, the jar rises
    { at: cPay1 - 4, zoom: [1.05, 1.15], focus: [W * 0.55, ground - 340], render: (lf) => {
      const per = 16;
      const k = Math.floor(Math.max(0, f - cPay1) / per);
      const ph = (Math.max(0, f - cPay1) % per) / per;
      return room(W * 0.7, <>
        <Clock x={W * 0.22} y={ground - 780} s={1.1} t={lf * 30} />
        <Table x={W * 0.68} y={ground} w={340} />
        {jar(W * 0.68, ground - 250, 0.95, 0.08 + Math.min(0.5, k * 0.07 + ph * 0.07))}
        {f > cPay1 ? bill(W * 0.68, lerp(ground - 760, ground - 420, ein(ph)), 0.35, ph * 90) : null}
        <Figure x={W * 0.3} y={ground} s={S} coat={hero} pose={k % 2 ? "point" : "hold"} f={f} seed="hero" hat="cap" mood="happy" lookX={0.8} />
      </>);
    } },
    // 9 every payday: boxes stack up beside the friend
    { at: cPay2 - 4, zoom: [1.05, 1.15], focus: [W * 0.5, ground - 340], render: () => {
      const per = 14;
      return room(W * 0.45, <>
        {Array.from({ length: 6 }, (_, i) => {
          const t0 = cPay2 + i * per;
          const p = pop(f, t0, 10);
          return p > 0 ? <Box key={i} x={W * 0.7 + (i % 2) * 60 - 30} y={ground - Math.floor(i / 2) * 120 - 140 * (1 - eout(ramp(f, t0, t0 + 10)))} s={0.9 * p} ribbon /> : null;
        })}
        <Figure x={W * 0.32} y={ground} s={S} coat={pal} pose={f > cShiny ? "cheer" : "hold"} f={f} seed="pal" hair="bun" mood="happy" lookX={0.6} holding={f > cShiny ? null : sneaker(0, 0, 0.45)} />
      </>);
    } },
    // 10 years later: side by side, the full jar and the full closet
    { at: cYears - 4, zoom: [1, 1.08], focus: [W * 0.5, ground - 320], render: () => room(W * 0.5, <>
      <line x1={W / 2} y1={ground - 900} x2={W / 2} y2={ground} stroke={alpha(T.ink, 0.25)} strokeWidth={4} strokeDasharray="12 12" />
      {jar(W * 0.3, ground, 1.15, lerp(0.5, 0.95, eio(ramp(f, cYears, cYears + 40))))}
      <Figure x={W * 0.12} y={ground} s={1.3} coat={hero} pose="idle" f={f} seed="hero" hat="cap" mood="happy" lookX={1} />
      {closet(W * 0.72, ground, 1.05, 0, wave(f, 0.3, 1) * ramp(f, cYears, cYears + 30))}
      <Figure x={W * 0.9} y={ground} s={1.3} facing={-1} coat={pal} pose="think" f={f} seed="pal" hair="bun" mood="worried" lookX={1} />
    </>) },
    // 11 the closet bursts
    { at: cCloset - 2, zoom: [1.1, 1.22], focus: [W * 0.55, ground - 340], shake: [cCloset + 4, 18], render: () => room(W * 0.55, <>
      {closet(W * 0.62, ground, 1.25, eback(ramp(f, cCloset + 2, cCloset + 12)))}
      {Array.from({ length: 5 }, (_, i) => {
        const t = ramp(f, cCloset + 4 + i * 2, cCloset + 22 + i * 2);
        return t > 0 ? <Box key={i} x={W * 0.62 + (i - 2) * 90 + (i - 2) * 60 * t} y={lerp(ground - 400, ground, eout(t)) - 160 * Math.sin(Math.PI * t)} s={0.8} /> : null;
      })}
      <Impact x={W * 0.62} y={ground - 360} f={f} at={cCloset + 4} r={200} />
      <Figure x={W * 0.2} y={ground} s={S} coat={pal} pose="facepalm" f={f} seed="pal" hair="bun" mood="sad" />
    </>) },
    // 12 close on the hero with a new bill: the question
    { at: cAsk - 6, zoom: [1.18, 1.32], focus: [W * 0.42, ground - 360 * S], hand: 0.25, render: () => room(W * 0.62, <>
      <Table x={W * 0.75} y={ground} w={300} />
      {jar(W * 0.75, ground - 250, 0.8, 0.95)}
      <Figure x={W * 0.38} y={ground} s={S * 1.1} coat={hero} pose="hold" f={f} seed="hero" hat="cap" mood="think" lookX={-0.3} holding={bill(0, 0, 0.4, -8)} />
      <g opacity={pop(f, cAsk + 4)}>
        <Bubble x={W * 0.7} y={ground - 640 * S} s={0.9} think tail={-1}><Symbol kind="question" s={1.1} color={T.ink} /></Bubble>
      </g>
    </>) },
  ];
  return <Shots f={f} shots={shots} W={W} H={H} />;
}