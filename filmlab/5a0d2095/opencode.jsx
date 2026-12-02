// Film: "Two Friends, Two $100 Bills, Two Different Futures" (look: paper, 9:16).
// Narration (one line per scene):
//   0 You and your friend each find a hundred dollar bill.
//   1 Same street. Same day. Two very different choices.
//   2 Your friend buys shiny new sneakers before lunch.
//   3 You fold yours up and drop it in a jar.
//   4 A month later, the sneakers are scuffed and forgotten.
//   5 Your jar still holds the full hundred dollars.
//   6 But here's the twist... it was never about the money.
//   7 Every payday, you drop a little more in the jar.
//   8 Every payday, your friend buys the next shiny thing.
//   9 Years later, your jar is full. Their closet is too.
//  10 So... what will your next hundred dollars become?

function Film({ f }) {
  const ground = H * 0.7;
  const S = 1.55;
  const hero = T.cast[0];
  const friend = T.cast[1];
  const heroX = W * 0.32;
  const friendX = W * 0.68;

  // key moments, on the exact words
  const find = cue("find");
  const hundred = cue("hundred dollar");
  const sameStreet = cue("Same street");
  const choices = cue("different choices");
  const sneakers = cue("sneakers");
  const lunch = cue("before lunch");
  const fold = cue("fold");
  const drop = cue("drop it");
  const inJar = cue("in a jar");
  const month = cue("month later");
  const scuffed = cue("scuffed");
  const forgotten = cue("forgotten");
  const stillHolds = cue("still holds");
  const twist = cue("twist");
  const never = cue("never about");
  const dropLittle = cue("drop a little");
  const more = cue("more");
  const buysNext = cue("buys the next");
  const jarFull = cue("jar is full");
  const closetCue = cue("closet");
  const nextHundred = cue("next hundred");

  // ---------- story props (drawn in SVG) ----------
  const bill = (x, y, s, foldK = 0, rot = 0) => {
    const fld = Math.max(0, Math.min(1, foldK));
    return (
      <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
        <rect x={-90} y={-45} width={180} height={90} rx={8} fill={T.money} stroke={T.ink} strokeWidth={T.line} />
        <circle cx={0} cy={0} r={24} fill="none" stroke={T.ink} strokeWidth={T.line * 0.6} />
        {fld < 0.5 ? <text x={0} y={7} textAnchor="middle" fontSize={24} fontWeight="900" fill={T.ink} fontFamily="sans-serif">$100</text> : null}
        <g transform={`rotate(${-180 * fld})`} opacity={fld > 0.02 ? 1 : 0}>
          <rect x={-90} y={-45} width={180} height={45} fill={mix(T.money, "#ffffff", 0.28)} stroke={T.ink} strokeWidth={T.line} />
          <text x={0} y={-5} textAnchor="middle" fontSize={22} fontWeight="900" fill={T.ink} fontFamily="sans-serif">$100</text>
        </g>
      </g>
    );
  };

  const jar = (x, y, s, level = 0, glowK = 0) => {
    const w = 132, h = 210;
    const lvl = Math.max(0, Math.min(1, level));
    const fillY = -h * lvl;
    return (
      <g transform={`translate(${x} ${y}) scale(${s})`}>
        <ellipse cx={0} cy={0} rx={52} ry={9} fill="#000" opacity={T.shadow * 0.5} />
        {glowK > 0 ? <Glow x={0} y={-h * 0.5} r={170} color={T.light} power={glowK} /> : null}
        <rect x={-w / 2 + 9} y={fillY} width={w - 18} height={-fillY} fill={T.money} opacity={0.95} />
        <rect x={-w / 2 + 9} y={fillY} width={w - 18} height={6} fill={mix(T.money, "#ffffff", 0.35)} />
        <rect x={-w / 2} y={-h} width={w} height={h} rx={16} fill={alpha(T.glass, 0.28)} stroke={T.ink} strokeWidth={T.line} />
        <rect x={-w / 2 - 7} y={-h - 20} width={w + 14} height={20} rx={6} fill={T.metal} stroke={T.ink} strokeWidth={T.line} />
      </g>
    );
  };

  const sneaker = (x, y, s, scuff = 0, shine = 0, facing = 1) => {
    const sk = Math.max(0, Math.min(1, scuff));
    return (
      <g transform={`translate(${x} ${y}) scale(${s * facing} 1)`}>
        <path d="M -105 -22 Q -118 -4 -108 16 L 112 16 Q 128 2 118 -30 L 34 -52 Q -60 -58 -105 -22 Z"
          fill={mix(T.cast[2], T.ink, sk * 0.55)} stroke={T.ink} strokeWidth={T.line} strokeLinejoin="round" />
        <path d="M 34 -52 Q 118 -30 118 -30 L 112 16 Q 70 -6 30 -34 Z"
          fill={mix(T.cast[2], "#ffffff", 0.15 - sk * 0.15)} stroke={T.ink} strokeWidth={T.line} strokeLinejoin="round" />
        <rect x={-118} y={12} width={240} height={16} rx={8} fill={mix(T.paper, T.ink, sk * 0.5)} stroke={T.ink} strokeWidth={T.line} />
        <path d="M -96 -6 L 96 -6" stroke={T.ink} strokeWidth={T.line * 0.7} opacity={0.5} />
        {[[-70, -18], [-40, -26], [-10, -30]].map(([lx, ly], i) => (
          <path key={i} d={`M ${lx - 10} ${ly + 4} L ${lx + 10} ${ly + 14}`} stroke={T.ink} strokeWidth={T.line * 0.7} />
        ))}
        {sk > 0 ? <>
          <ellipse cx={-60} cy={-8} rx={30} ry={12} fill={T.ink} opacity={0.35 * sk} />
          <ellipse cx={40} cy={2} rx={24} ry={9} fill={T.ink} opacity={0.3 * sk} />
          <ellipse cx={80} cy={-22} rx={16} ry={8} fill={T.ink} opacity={0.3 * sk} />
        </> : null}
        {shine > 0 ? <>
          {[-40, 10, 55].map((sx, i) => (
            <g key={i} transform={`translate(${sx} ${-70 - (i % 2) * 14}) scale(${shine * (0.6 + (i % 3) * 0.25)})`}>
              <path d="M 0 -16 L 0 16 M -16 0 L 16 0" stroke={T.glow} strokeWidth={4} strokeLinecap="round" />
            </g>
          ))}
        </> : null}
      </g>
    );
  };

  const closet = (x, y, s, open = 0) => {
    const op = Math.max(0, Math.min(1, open));
    return (
      <g transform={`translate(${x} ${y}) scale(${s})`}>
        <rect x={-150} y={-380} width={300} height={380} fill={T.wood} stroke={T.ink} strokeWidth={T.line} />
        <rect x={-140} y={-370} width={280} height={360} fill={mix(T.bg, T.ink, 0.5)} stroke={T.ink} strokeWidth={T.line} />
        <g opacity={op}>
          <g transform="translate(-50 -60)"><Box x={0} y={0} s={0.5} color={T.cast[4]} /></g>
          <g transform="translate(50 -40)"><Box x={0} y={0} s={0.5} color={T.cast[2]} /></g>
        </g>
        <g transform={`rotate(${-op * 100} ${-150} 0)`}>
          <rect x={-150} y={-380} width={150} height={380} fill={mix(T.wood, T.paper, 0.08)} stroke={T.ink} strokeWidth={T.line} />
          <circle cx={-70} cy={-190} r={7} fill={T.metal} />
        </g>
        <g transform={`rotate(${op * 100} ${150} 0)`}>
          <rect x={0} y={-380} width={150} height={380} fill={mix(T.wood, T.paper, 0.08)} stroke={T.ink} strokeWidth={T.line} />
          <circle cx={70} cy={-190} r={7} fill={T.metal} />
        </g>
      </g>
    );
  };

  const droplet = (x, y, s) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M 0 -12 Q 8 2 0 16 Q -8 2 0 -12 Z" fill={T.screen} stroke={T.ink} strokeWidth={T.line * 0.5} />
    </g>
  );

  const calendar = (x, y, s, rot = 0) => (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
      <rect x={-64} y={-74} width={128} height={140} rx={8} fill={T.paper} stroke={T.ink} strokeWidth={T.line} />
      <rect x={-64} y={-74} width={128} height={36} rx={8} fill={T.danger} />
      <text x={0} y={-48} textAnchor="middle" fontSize={22} fontWeight="900" fill={T.paper} fontFamily="sans-serif">PAYDAY</text>
      {[0, 1, 2, 3, 4, 5].map((i) => <line key={i} x1={-52} y1={-18 + i * 22} x2={52} y2={-18 + i * 22} stroke={T.ink} strokeWidth={T.line * 0.4} opacity={0.4} />)}
      {[0, 1, 2, 3, 4, 5, 6].map((i) => <line key={`v${i}`} x1={-44 + i * 14} y1={-30} x2={-44 + i * 14} y2={92} stroke={T.ink} strokeWidth={T.line * 0.35} opacity={0.25} />)}
      <circle cx={-16} cy={48} r={12} fill={T.good} stroke={T.ink} strokeWidth={T.line * 0.6} />
    </g>
  );

  // ---------- sets ----------
  const street = (extra) => (
    <>
      <Outside W={W} H={H} horizon={ground} time="day" city f={f} seed="city" />
      <Tree x={W * 0.06} y={ground} s={0.9} f={f} />
      <Air W={W} H={H} f={f} kind="dust" n={34} seed="st" />
      {extra}
    </>
  );

  const home = (extra) => (
    <>
      <Room W={W} H={H} horizon={ground} />
      <Window x={W * 0.22} y={ground - 560} w={260} hgt={340} night glow={0.3} />
      <Lamp x={W * 0.86} y={ground} s={1.2} on />
      <Spot x={W * 0.86} top={ground - 760} bottom={ground + 40} w={760} color={T.light} power={0.45} />
      {extra}
      <Air W={W} H={H} f={f} kind="dust" n={30} seed="hm" />
    </>
  );

  const shop = (extra) => (
    <>
      <Room W={W} H={H} horizon={ground} />
      <g transform={`translate(${W * 0.5} ${ground - 700})`}>
        <rect x={-260} y={-120} width={520} height={26} fill={T.wood} stroke={T.ink} strokeWidth={T.line} />
        <rect x={-260} y={-40} width={520} height={26} fill={T.wood} stroke={T.ink} strokeWidth={T.line} />
        {[-200, -80, 40, 160].map((bx, i) => (
          <Box key={i} x={bx} y={-120} s={0.42} color={i % 2 ? T.cast[3] : T.cast[4]} />
        ))}
      </g>
      <Lamp x={W * 0.85} y={ground} s={1.1} on />
      <Spot x={W * 0.6} top={ground - 900} bottom={ground + 20} w={720} color={T.light} power={0.5} />
      {extra}
      <Air W={W} H={H} f={f} kind="dust" n={26} seed="shp" />
    </>
  );

  const friendRoom = (extra) => (
    <>
      <Room W={W} H={H} horizon={ground} />
      <Window x={W * 0.2} y={ground - 560} w={240} hgt={320} night glow={0.3} />
      <Lamp x={W * 0.86} y={ground} s={1.2} on />
      <Spot x={W * 0.86} top={ground - 740} bottom={ground + 40} w={720} color={T.light} power={0.45} />
      {extra}
      <Air W={W} H={H} f={f} kind="dust" n={28} seed="fr" />
    </>
  );

  const fallBill = (bx, t0) => {
    const t = clamp01((f - t0) / 14);
    return [bx + Math.sin(t * Math.PI * 2) * 24, lerp(-240, ground - 8, eout(t)), f >= t0 ? 1 : 0];
  };

  const shots = [
    // 0: wide street, two bills flutter down, the friends walk in and reach
    { at: 0, zoom: [1, 1.06], focus: [W * 0.5, ground - 300], render: () => {
      const [ax, ay, ao] = fallBill(heroX, 4);
      const [bx, by, bo] = fallBill(friendX, 12);
      const hx = keys(f, [[0, -220], [find - 10, heroX]]);
      const fx = keys(f, [[8, W + 220], [find - 4, friendX]]);
      return street(<>
        <g opacity={bo}>{bill(bx, by, 0.8, 0, Math.sin((f - 12) * 0.1) * 6)}</g>
        <g opacity={ao}>{bill(ax, ay, 0.8, 0, Math.sin((f - 4) * 0.1) * 6)}</g>
        <Glow x={friendX} y={ground - 20} r={140} color={T.glow} power={0.55 * ramp(f, hundred, hundred + 8)} />
        <Glow x={heroX} y={ground - 20} r={140} color={T.glow} power={0.55 * ramp(f, hundred, hundred + 8)} />
        <Figure x={hx} y={ground} s={S} coat={hero} pose={f < find - 10 ? "walk" : "reach"} f={f} seed="hero" hair="long" mood={f < hundred ? "surprised" : "happy"} lookX={f >= find ? -0.4 : 0} />
        <Figure x={fx} y={ground} s={S} facing={-1} coat={friend} pose={f < find - 4 ? "walk" : "reach"} f={f} seed="fr" hair="tuft" mood={f < hundred ? "surprised" : "happy"} lookX={f >= find ? 0.4 : 0} />
      </>);
    } },
    // 1: medium, both lift their found bills on "Same street"
    { at: sameStreet - 6, zoom: [1.02, 1.1], focus: [W * 0.5, ground - 330], render: () => street(<>
      <Figure x={heroX} y={ground} s={S} coat={hero} pose="hold" f={f} seed="hero" hair="long" mood="happy" holding={<g opacity={pop(f, sameStreet, 12)}>{bill(0, -20, 0.5, 0, 0)}</g>} />
      <Figure x={friendX} y={ground} s={S} facing={-1} coat={friend} pose="hold" f={f} seed="fr" hair="tuft" mood="happy" holding={<g opacity={pop(f, sameStreet + 3, 12)}>{bill(0, -20, 0.5, 0, 0)}</g>} />
      <Glow x={heroX} y={ground - 500} r={180} color={T.glow} power={0.5 * pop(f, sameStreet, 14)} />
      <Glow x={friendX} y={ground - 500} r={180} color={T.glow} power={0.5 * pop(f, sameStreet + 3, 14)} />
    </>) },
    // 2: the road forks, they walk opposite ways (home vs SHOES)
    { at: choices - 6, zoom: [1.02, 1.1], focus: [W * 0.5, ground - 330], render: () => {
      const hx = keys(f, [[choices, W * 0.5], [choices + 22, W * 0.16]]);
      const fx = keys(f, [[choices, W * 0.5], [choices + 22, W * 0.84]]);
      return street(<>
        <g>
          <path d={`M ${W * 0.5} ${ground} L ${W * 0.12} ${ground} L ${W * 0.12} ${ground - 60} L ${W * 0.5} ${ground - 60} Z`} fill={mix(T.floor2, T.ink, 0.18)} stroke={T.ink} strokeWidth={T.line * 0.6} />
          <path d={`M ${W * 0.5} ${ground} L ${W * 0.88} ${ground} L ${W * 0.88} ${ground - 60} L ${W * 0.5} ${ground - 60} Z`} fill={mix(T.floor2, T.ink, 0.18)} stroke={T.ink} strokeWidth={T.line * 0.6} />
        </g>
        <Door x={W * 0.1} y={ground} s={1.05} open={0} />
        <Door x={W * 0.9} y={ground} s={1.05} open={0} sign={f >= choices + 14 ? "SHOES" : ""} />
        <Figure x={hx} y={ground} s={S} coat={hero} pose="walk" f={f} seed="hero" hair="long" mood="neutral" />
        <Figure x={fx} y={ground} s={S} facing={-1} coat={friend} pose="walk" f={f} seed="fr" hair="tuft" mood="sly" />
      </>);
    } },
    // 3: shoe shop, the sneaker pops over the counter, cash flies
    { at: sneakers - 6, zoom: [1.05, 1.15], focus: [W * 0.5, ground - 380], render: () => {
      const sneakerPop = pop(f, sneakers, 14);
      const toss = ramp(f, lunch, lunch + 10);
      const cashX = lerp(W * 0.36, W * 0.5, eout(toss));
      const cashY = lerp(ground - 500, ground - 430, eout(toss)) - 110 * Math.sin(Math.PI * toss);
      return shop(<>
        <Clock x={W * 0.8} y={H * 0.15} s={0.7} t={0} />
        <Figure x={W * 0.5} y={ground} s={1.4} coat={T.cast[3]} pose="idle" f={f} seed="cash" hair="bun" mood={f >= lunch ? "happy" : "neutral"} />
        <g>
          <rect x={W * 0.5 - 260} y={ground - 380} width={520} height={380} fill={T.wall2} stroke={T.ink} strokeWidth={T.line} />
          <rect x={W * 0.5 - 260} y={ground - 380} width={520} height={40} fill={T.wood} stroke={T.ink} strokeWidth={T.line} />
        </g>
        <g transform={`translate(${W * 0.44} ${ground - 395}) scale(${0.4 + 0.6 * sneakerPop})`} opacity={sneakerPop}>
          {sneaker(0, 0, 1.05, 0, sneakerPop, 1)}
        </g>
        <Glow x={W * 0.44} y={ground - 430} r={160} color={T.glow} power={0.6 * sneakerPop} />
        <g opacity={ramp(f, lunch - 2, lunch)}>{bill(cashX, cashY, 0.5, 0, toss * 50)}</g>
        <Figure x={W * 0.3} y={ground} s={1.5} coat={friend} pose={f >= lunch ? "point" : "hold"} f={f} seed="fr" hair="tuft" mood={f >= lunch ? "happy" : "surprised"} lookX={0.6} holding={f < lunch ? bill(0, 0, 0.5, 0, 0) : null} />
      </>);
    } },
    // 4: home, fold the bill, drop it in the jar
    { at: fold - 6, zoom: [1.05, 1.15], focus: [W * 0.5, ground - 330], render: () => {
      const foldK = ramp(f, fold, fold + 12);
      const dropT = clamp01((f - drop) / 16);
      const dropE = eout(dropT);
      const bx = lerp(heroX + 95, W * 0.7, dropE);
      const by = lerp(ground - 430 * S * 0.55, ground - 400, dropE) - 150 * Math.sin(Math.PI * dropT);
      const lvl = keys(f, [[drop + 14, 0.15], [drop + 26, 0.45]]);
      return home(<>
        <Table x={W * 0.7} y={ground} w={380} />
        {jar(W * 0.7, ground - 190, 1.0, lvl, ramp(f, inJar, inJar + 8) * 0.7)}
        <Glow x={W * 0.7} y={ground - 300} r={220} color={T.light} power={0.4 * ramp(f, inJar, inJar + 8)} />
        <g opacity={f >= drop && f < drop + 20 ? 1 : 0}>{bill(bx, by, 0.5, 1, dropT * 320)}</g>
        <Figure x={heroX} y={ground} s={S} coat={hero} pose={f < drop ? "hold" : "stand"} f={f} seed="hero" hair="long" mood={f < drop ? "neutral" : "happy"} lookX={0.6} holding={f < drop ? bill(0, 0, 0.5, foldK, 0) : null} />
      </>);
    } },
    // 5: insert, the clock races and day/night cycles: a month passes
    { at: month - 6, zoom: [1.05, 1.14], focus: [W * 0.5, ground - 330], render: (lf) => (<>
      <Room W={W} H={H} horizon={ground} />
      <Window x={W * 0.3} y={ground - 560} w={260} hgt={340} night={Math.sin(lf * 0.18) > 0} glow={0.4} />
      <Clock x={W * 0.72} y={H * 0.2} s={0.95} t={lf * 30} />
      <Lamp x={W * 0.86} y={ground} s={1.1} on />
      <Spot x={W * 0.5} top={ground - 900} bottom={ground + 20} w={760} color={T.light} power={0.4} />
      {sneaker(W * 0.42, ground, 1.15, 0, 0.7, 1)}
      <Glow x={W * 0.42} y={ground - 130} r={200} color={T.glow} power={0.5 + wave(f, 0.2, 0.15)} />
      <Air W={W} H={H} f={f} kind="dust" n={30} seed="mn" />
    </>) },
    // 6: the sneaker scuffs and dulls, the friend walks past and forgets it
    { at: scuffed - 6, zoom: [1.02, 1.1], focus: [W * 0.5, ground - 330], render: () => {
      const sk = ramp(f, scuffed, scuffed + 16);
      const fx = keys(f, [[forgotten, W * 0.15], [forgotten + 20, W * 1.0]]);
      return (<>
        <Room W={W} H={H} horizon={ground} />
        <Window x={W * 0.25} y={ground - 560} w={240} hgt={320} night glow={0.25} />
        <Lamp x={W * 0.85} y={ground} s={1.1} on />
        <Spot x={W * 0.85} top={ground - 720} bottom={ground + 30} w={700} color={T.light} power={0.4} />
        {sneaker(W * 0.5, ground, 1.25, sk, (1 - sk) * 0.7, 1)}
        <Glow x={W * 0.5} y={ground - 130} r={200} color={T.glow} power={0.5 * (1 - ramp(f, forgotten, forgotten + 12))} />
        <Figure x={fx} y={ground} s={1.5} coat={friend} pose="walk" f={f} seed="fr" hair="tuft" mood="sly" />
        <Air W={W} H={H} f={f} kind="dust" n={26} seed="sc" />
      </>);
    } },
    // 7: close on the jar that still holds the full hundred
    { at: stillHolds - 6, zoom: [1.2, 1.32], focus: [W * 0.56, ground - 330], hand: 0.3, render: () => home(<>
      <Table x={W * 0.66} y={ground} w={380} />
      {jar(W * 0.66, ground - 190, 1.0, 0.45, ramp(f, stillHolds, stillHolds + 10) * 0.8)}
      {bill(W * 0.66, ground - 190 - 90, 0.5, 1, 0)}
      <Figure x={keys(f, [[stillHolds - 8, W * 1.05], [stillHolds + 10, W * 0.4]])} y={ground} s={S * 1.05} coat={hero} pose="walk" f={f} seed="hero" hair="long" mood={f > stillHolds + 6 ? "happy" : "neutral"} lookX={f > stillHolds ? 0.5 : 0} />
    </>) },
    // 8: DIP, the twist: the money fades, the habit (droplets + payday) lights up
    { at: twist - 6, zoom: [1.15, 1.28], focus: [W * 0.5, H * 0.45], hand: 0.4, dip: true, render: () => (<>
      <rect x={0} y={0} width={W} height={H} fill={T.bg} />
      <rect x={0} y={ground} width={W} height={H - ground} fill={mix(T.floor2, T.bg, 0.5)} />
      <Spot x={W * 0.5} top={-40} bottom={ground + 20} w={W * 0.5} color={T.light} power={0.9} />
      {jar(W * 0.5, ground - 40, 1.4, 0.45, 0.5)}
      <g opacity={1 - ramp(f, never, never + 14)}>{bill(W * 0.5, ground - 40 - 150, 0.7, 1, 0)}</g>
      <g opacity={pop(f, twist + 4, 14)}>
        {[0, 1, 2].map((i) => <g key={i} transform={`translate(${W * 0.32 + i * 60} ${ground - 200 - 60 * i})`}>{droplet(0, 0, 1.1 + i * 0.2)}</g>)}
      </g>
      <g opacity={pop(f, twist + 10, 14)} transform={`translate(${W * 0.7} ${ground - 300})`}>{calendar(0, 0, 0.9)}</g>
      <Air W={W} H={H} f={f} kind="dust" n={24} seed="tw" />
    </>) },
    // 9a: payday loop, the hero drops a coin into the jar
    { at: dropLittle - 6, zoom: [1.02, 1.1], focus: [W * 0.5, ground - 330], render: () => {
      const t = ramp(f, dropLittle, dropLittle + 14);
      const cx = lerp(W * 0.34 + 70, W * 0.7 - 30, eout(t));
      const cy = lerp(ground - 430 * S, ground - 400, eout(t)) - 130 * Math.sin(Math.PI * t);
      const lvl = keys(f, [[dropLittle, 0.45], [dropLittle + 16, 0.55]]);
      return home(<>
        <Table x={W * 0.7} y={ground} w={380} />
        {jar(W * 0.7, ground - 190, 1.0, lvl, 0.4)}
        <g opacity={ramp(f, dropLittle - 1, dropLittle + 1)}><Coin x={cx} y={cy} s={0.55} spin={f * 0.3} /></g>
        <g transform={`translate(${W * 0.2} ${ground - 520})`}>{calendar(0, 0, 0.8)}</g>
        <Figure x={W * 0.34} y={ground} s={S} coat={hero} pose={f < dropLittle + 4 ? "reach" : "stand"} f={f} seed="hero" hair="long" mood="happy" lookX={0.6} armR={f < dropLittle ? -30 : 24} />
      </>);
    } },
    // 9b: close on the jar as more coins drop in and the level rises
    { at: more - 6, zoom: [1.2, 1.32], focus: [W * 0.7, ground - 330], hand: 0.3, render: () => {
      const lvl = keys(f, [[more, 0.55], [more + 24, 0.7], [more + 46, 0.82]]);
      return home(<>
        <Table x={W * 0.7} y={ground} w={380} />
        {jar(W * 0.7, ground - 190, 1.3, lvl, 0.5 + 0.3 * wave(f, 0.2, 1))}
        {[0, 1, 2].map((i) => {
          const a = more + 2 + i * 18;
          const t = ramp(f, a, a + 16);
          const y = lerp(ground - 520, ground - 400, eout(t));
          return <g key={i} opacity={ramp(f, a - 1, a + 1)}><Coin x={W * 0.7 - 20 + Math.sin(t * Math.PI) * 50} y={y} s={0.7} spin={f * 0.3 + i} /></g>;
        })}
      </>);
    } },
    // 10: friend's room, boxes pile up, the closet opens stuffed
    { at: buysNext - 6, zoom: [1.02, 1.1], focus: [W * 0.55, ground - 330], render: () => friendRoom(<>
      {closet(W * 0.74, ground, 1.0, ramp(f, buysNext + 8, buysNext + 18))}
      <Figure x={W * 0.3} y={ground} s={1.5} coat={friend} pose="reach" f={f} seed="fr" hair="tuft" mood="happy" lookX={0.7} />
      {[0, 1, 2].map((i) => { const a = buysNext + 2 + i * 7; return <g key={i} opacity={pop(f, a, 12)}><Box x={W * 0.56 + i * 26} y={ground - i * 80} s={0.62} color={i % 2 ? T.cast[3] : T.cast[4]} ribbon={i === 1} /></g>; })}
    </>) },
    // 11: the jar tops out, coins spill over
    { at: jarFull - 6, zoom: [1.03, 1.12], focus: [W * 0.5, ground - 330], render: () => home(<>
      <Table x={W * 0.7} y={ground} w={380} />
      {jar(W * 0.7, ground - 190, 1.0, 1, 0.7)}
      {[0, 1, 2, 3, 4].map((i) => { const a = jarFull + 4 + i * 4; return <g key={i} opacity={ramp(f, a, a + 3)}><Coin x={W * 0.7 + (i - 2) * 26} y={ground - 196 + Math.abs(i - 2) * 10} s={0.5} spin={f * 0.3 + i} /></g>; })}
      <Figure x={W * 0.32} y={ground} s={S} coat={hero} pose={f > jarFull + 12 ? "cheer" : "stand"} f={f} seed="hero" hair="long" mood="happy" />
    </>) },
    // 12: the friend's closet bursts open, junk tumbles out
    { at: closetCue - 6, zoom: [1.02, 1.1], focus: [W * 0.5, ground - 330], render: () => {
      const open = ramp(f, closetCue, closetCue + 12);
      return friendRoom(<>
        {closet(W * 0.6, ground, 1.05, open)}
        <Figure x={W * 0.26} y={ground} s={1.5} coat={friend} pose={f > closetCue + 16 ? "facepalm" : "stand"} f={f} seed="fr" hair="tuft" mood={f > closetCue + 16 ? "worried" : "surprised"} lookX={f > closetCue ? 0.6 : 0} />
        {[0, 1, 2].map((i) => { const a = closetCue + 6 + i * 6; const t = eout(ramp(f, a, a + 14)); return <g key={i} opacity={ramp(f, a, a + 2)} transform={`translate(${W * 0.58 + (i - 1) * 44} ${ground - (1 - t) * 110}) rotate(${(i - 1) * 20})`}><Box x={0} y={0} s={0.5} color={T.cast[1 + i]} /></g>; })}
        <g transform={`translate(${W * 0.74} ${ground - (1 - eout(ramp(f, closetCue + 12, closetCue + 26))) * 90})`}>{sneaker(0, 0, 0.6, 0.6, 0, 1)}</g>
      </>);
    } },
    // 13: close on the hero holding a fresh bill, the question
    { at: nextHundred - 6, zoom: [1.22, 1.34], focus: [W * 0.44, ground - 330 * S], hand: 0.25, render: () => home(<>
      <Figure x={W * 0.42} y={ground} s={S * 1.08} coat={hero} pose="hold" f={f} seed="hero" hair="long" mood="happy" lookX={-0.25} holding={bill(0, 0, 0.55, 0, 0)} />
      <g opacity={pop(f, nextHundred + 4, 12)}><Bubble x={W * 0.72} y={ground - 430 * S - 60} s={0.62} tail={-1}><Symbol kind="question" color={T.ink} /></Bubble></g>
    </>) },
  ];

  return <Shots f={f} shots={shots} W={W} H={H} />;
}