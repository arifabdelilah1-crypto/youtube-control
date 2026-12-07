function Film({ f }) {
  const ground = H * 0.7;
  const S = 1.55;
  const hero = T.cast[0];
  const cow = T.cast[1];
  const mgr = T.cast[2];

  const cOne = cue("one second");
  const cSnap = cue("snap");
  const cCow = cue("coworker");
  const cCredit = cue("took credit");
  const cAgain = cue("Again");
  const cSmile = cue("smiling");
  const cWatch = cue("watching");
  const cJaw = cue("jaw tightens");
  const cSqueeze = cue("squeezes");
  const cCup = cue("coffee cup");
  const cTwist = cue("twist");
  const cExplode = cue("explode");
  const cLose = cue("loses their temper");
  const cProb = cue("the problem");
  const cOpp = cue("opposite");
  const cBreathe = cue("breathe out");
  const cSlow = cue("slow");
  const cCupDown = cue("cup down");
  const cSmileBack = cue("smile back");
  const cLaptop = cue("open the laptop");
  const cName = cue("Your name");
  const cDate = cue("Your date");
  const cQuiet = cue("goes quiet");
  const cLook = cue("looking at him");
  const cTest = cue("tests you");
  const cReact = cue("react");
  const cRespond = cue("respond");

  const room = (extra, lampX = W * 0.86, power = 0.45, clockT = 540) => (
    <>
      <Room W={W} H={H} horizon={ground} />
      <Window x={W * 0.22} y={H * 0.28} w={300} hgt={360} night={false} glow={0.35} />
      <Clock x={W * 0.76} y={H * 0.19} s={0.85} t={clockT} />
      <Lamp x={lampX} y={ground} s={1.25} on />
      <Spot x={lampX} top={ground - 760} bottom={ground + 40} w={760} color={T.light} power={power} />
      {extra}
      <Air W={W} H={H} f={f} kind="dust" n={28} seed="rm" />
    </>
  );

  const board = (x, y, s, creditK = 0) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <line x1={-90} y1={0} x2={-60} y2={-220} stroke={T.metal} strokeWidth={10} />
      <line x1={90} y1={0} x2={60} y2={-220} stroke={T.metal} strokeWidth={10} />
      <rect x={-150} y={-460} width={300} height={240} rx={8} fill={T.paper} stroke={T.ink} strokeWidth={T.line} />
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={-110 + i * 58} y={-270 - (i + 1) * 32} width={36} height={(i + 1) * 32} fill={creditK > 0.5 ? cow : hero} stroke={T.ink} strokeWidth={3} />
      ))}
      <g transform={`translate(${lerp(90, 0, creditK)} ${lerp(-430, -405, creditK)}) scale(${0.7 + 0.3 * creditK})`} opacity={creditK}>
        <rect x={-70} y={-24} width={140} height={48} rx={6} fill={cow} stroke={T.ink} strokeWidth={T.line} />
        <text x={0} y={9} textAnchor="middle" fontSize={24} fontWeight="bold" fill={T.paper} fontFamily="sans-serif">HIS WORK</text>
      </g>
    </g>
  );

  const cupProp = (x, y, s, squeeze = 0, crack = 0) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M 55 -65 C 95 -65 95 -15 55 -15" fill="none" stroke={T.ink} strokeWidth={T.line * 1.4} />
      <rect x={-55} y={-90} width={110} height={90} rx={12} fill={T.paper} stroke={T.ink} strokeWidth={T.line} />
      <ellipse cx={0} cy={-90} rx={55} ry={14} fill={T.wood} stroke={T.ink} strokeWidth={T.line} />
      {crack > 0.1 && (
        <path d="M -12 -85 L 4 -60 L -8 -35 L 8 -12" fill="none" stroke={T.danger} strokeWidth={4 * crack} />
      )}
      {squeeze > 0.05 && (
        <ellipse cx={0} cy={-90} rx={48 * squeeze} ry={10 * squeeze} fill="none" stroke={T.danger} strokeWidth={3} opacity={0.7} />
      )}
    </g>
  );

  const shots = [
    // 0: Hook — 1 second before you snap
    {
      at: 0,
      zoom: [1.14, 1.28],
      focus: [W * 0.48, ground - 480],
      shake: [cSnap, 12],
      render: () => {
        const snapK = ramp(f, cSnap, cSnap + 6);
        const pulse = ramp(f, cOne, cSnap);
        const jib = f >= cOne ? wave(f, 0.9, 5 * (0.4 + 0.6 * pulse)) : 0;
        return room(
          <>
            <Glow x={W * 0.46} y={ground - 540} r={420} color={T.danger} power={0.15 + 0.45 * pulse + 0.25 * snapK} />
            <Table x={W * 0.56} y={ground} s={1.15} w={520} />
            <Figure
              x={W * 0.44}
              y={ground}
              s={S}
              coat={hero}
              hair="long"
              f={f}
              seed="hero"
              pose={f >= cSnap ? "point" : "hold"}
              mood={f >= cSnap ? "angry" : "worried"}
              lookX={0.6}
              holding={f < cSnap ? <Cup s={0.55} steam f={f} /> : null}
            />
            {f >= cSnap && cupProp(W * 0.62 + jib, ground - 140, 0.75, pulse, snapK)}
            <Impact x={W * 0.44} y={ground - 660} f={f} at={cSnap} r={140} />
            {f >= cOne && f < cSnap + 12 && (
              <g opacity={1 - ramp(f, cSnap + 4, cSnap + 12)} transform={`translate(${W * 0.62} ${ground - 760})`}>
                {[-35, 0, 35].map((ang, i) => (
                  <line key={i} x1={Math.sin(ang * 0.03) * 18} y1={-16} x2={Math.sin(ang * 0.03) * (46 + 18 * pulse)} y2={-48 - 20 * pulse} stroke={T.danger} strokeWidth={6} strokeLinecap="round" />
                ))}
              </g>
            )}
          </>,
          W * 0.85,
          0.4,
          540 + f * 0.5
        );
      },
    },

    // 1: Coworker took credit for your work. Again.
    {
      at: cCow - 6,
      zoom: [1.0, 1.08],
      focus: [W * 0.5, ground - 360],
      render: () => {
        const credK = eout(ramp(f, cCredit, cCredit + 10));
        return room(
          <>
            {board(W * 0.6, ground, 1.15, credK)}
            <Table x={W * 0.5} y={ground} s={1.0} w={560} />
            <Figure
              x={W * 0.2}
              y={ground}
              s={S * 0.95}
              coat={hero}
              hair="long"
              f={f}
              seed="hero"
              pose={f >= cAgain ? "sad" : "stand"}
              mood={f >= cAgain ? "angry" : "worried"}
              lookX={0.8}
            />
            <Figure
              x={W * 0.52}
              y={ground}
              s={S * 0.95}
              facing={1}
              coat={cow}
              hair="tuft"
              tie
              f={f}
              seed="cow"
              pose={f >= cCredit ? "cheer" : "reach"}
              mood="happy"
              lookX={0.3}
            />
            <Figure
              x={W * 0.84}
              y={ground}
              s={S * 0.95}
              facing={-1}
              coat={mgr}
              hair="bun"
              f={f}
              seed="mgr"
              pose="stand"
              mood={f >= cCredit ? "happy" : "neutral"}
              lookX={-0.6}
            />
          </>,
          W * 0.88,
          0.45,
          550
        );
      },
    },

    // 2: He's smiling. The whole meeting is watching your face.
    {
      at: cSmile - 4,
      zoom: [1.18, 1.32],
      focus: [W * 0.48, ground - 500],
      hand: 0.3,
      render: () => {
        const watchK = ramp(f, cWatch, cWatch + 8);
        return room(
          <>
            <Spot x={W * 0.48} top={ground - 900} bottom={ground + 20} w={lerp(720, 420, watchK)} color={T.light} power={0.55} />
            <Figure
              x={W * 0.18}
              y={ground}
              s={S}
              coat={cow}
              hair="tuft"
              tie
              f={f}
              seed="cow"
              pose="stand"
              mood="sly"
              lookX={lerp(0.4, 1, watchK)}
            />
            <Figure
              x={W * 0.48}
              y={ground}
              s={S * 1.05}
              coat={hero}
              hair="long"
              f={f}
              seed="hero"
              pose="stand"
              mood={watchK > 0.5 ? "worried" : "angry"}
              lookX={wave(f, 0.14, 0.4)}
            />
            <Figure
              x={W * 0.82}
              y={ground}
              s={S}
              facing={-1}
              coat={mgr}
              hair="bun"
              f={f}
              seed="mgr"
              pose="think"
              mood="neutral"
              lookX={lerp(-0.3, -1, watchK)}
            />
          </>,
          W * 0.14,
          0.35,
          555
        );
      },
    },

    // 3: Insert — Your jaw tightens. Your hand squeezes the coffee cup.
    {
      at: cJaw - 4,
      zoom: [1.15, 1.32],
      focus: [W * 0.5, H * 0.5],
      hand: 0.5,
      shake: [cSqueeze, 8],
      render: () => {
        const grip = eio(ramp(f, cSqueeze - 6, cSqueeze + 6));
        const crack = ramp(f, cCup, cCup + 10);
        const vib = f >= cSqueeze ? wave(f, 1.1, 6 * grip) : 0;
        const leftHandX = lerp(W * 0.22, W * 0.42, grip);
        const rightHandX = lerp(W * 0.78, W * 0.58, grip);
        return (
          <>
            <rect x={0} y={0} width={W} height={H} fill={T.floor2} />
            <Glow x={W / 2} y={H * 0.48} r={540} color={f >= cSqueeze ? T.danger : T.light} power={0.45 + 0.25 * grip} />
            <g transform={`translate(${vib} ${-vib * 0.4})`}>
              {cupProp(W / 2, H * 0.56, 2.3, grip, crack)}
              <Cup x={W / 2} y={H * 0.56} s={0.01} steam f={f} />
            </g>
            {/* Left and right gripping hands */}
            <g transform={`translate(${leftHandX + vib} ${H * 0.46})`}>
              <rect x={-90} y={-35} width={110} height={70} rx={28} fill={T.head} stroke={T.ink} strokeWidth={T.line} />
            </g>
            <g transform={`translate(${rightHandX + vib} ${H * 0.46})`}>
              <rect x={-20} y={-35} width={110} height={70} rx={28} fill={T.head} stroke={T.ink} strokeWidth={T.line} />
            </g>
            <Air W={W} H={H} f={f} kind="dust" n={20} seed="cup" />
          </>
        );
      },
    },

    // 4: Twist — he wants you to explode (Stage metaphor)
    {
      at: cTwist - 6,
      dip: true,
      zoom: [1.04, 1.14],
      focus: [W * 0.5, ground - 360],
      shake: [cExplode, 16],
      render: () => {
        const expK = ramp(f, cExplode, cExplode + 10);
        return (
          <>
            <Stage W={W} H={H} horizon={ground} x={W * 0.65} />
            <Glow x={W * 0.65} y={ground - 460} r={520} color={T.danger} power={0.15 + 0.7 * expK} />
            <Figure
              x={W * 0.28}
              y={ground}
              s={S}
              coat={cow}
              hair="tuft"
              tie
              f={f}
              seed="cow"
              pose={f >= cExplode ? "point" : "stand"}
              mood="sly"
              lookX={0.8}
            />
            <Figure
              x={W * 0.66}
              y={ground}
              s={S}
              facing={-1}
              coat={hero}
              hair="long"
              f={f}
              seed="hero"
              pose={f >= cExplode ? "scared" : "angry"}
              mood="angry"
              lookX={-0.6}
            />
            {f < cExplode + 4 && (
              <g opacity={1 - ramp(f, cExplode, cExplode + 4)}>
                <Emoji x={W * 0.5} y={ground - 520} s={0.9} name="bomb" />
              </g>
            )}
            <Impact x={W * 0.66} y={ground - 460} f={f} at={cExplode} r={220} />
            {f >= cExplode && <Air W={W} H={H} f={f} kind="sparks" n={45} seed="exp" />}
          </>
        );
      },
    },

    // 5: Whoever loses their temper looks like the problem
    {
      at: cLose - 4,
      zoom: [1.02, 1.1],
      focus: [W * 0.5, ground - 360],
      render: () => {
        const probK = pop(f, cProb, 10);
        return room(
          <>
            <Glow x={W * 0.26} y={ground - 460} r={440} color={T.danger} power={0.5} />
            <Table x={W * 0.54} y={ground} s={1.0} w={520} />
            <Figure
              x={W * 0.26}
              y={ground}
              s={S}
              coat={hero}
              hair="long"
              f={f}
              seed="hero"
              pose="point"
              mood="angry"
              lookX={0.8}
            />
            <Figure
              x={W * 0.62}
              y={ground}
              s={S * 0.95}
              facing={-1}
              coat={cow}
              hair="tuft"
              tie
              f={f}
              seed="cow"
              pose="point"
              mood="sly"
              lookX={-0.8}
            />
            <Figure
              x={W * 0.85}
              y={ground}
              s={S * 0.95}
              facing={-1}
              coat={mgr}
              hair="bun"
              f={f}
              seed="mgr"
              pose="scared"
              mood="worried"
              lookX={-0.9}
            />
            <g opacity={probK}>
              <Bubble x={W * 0.26} y={ground - 430 * S - 60} s={0.75} tail={-1}>
                <Symbol kind="cross" color={T.danger} s={1.1} />
              </Bubble>
            </g>
          </>,
          W * 0.88,
          0.3,
          560
        );
      },
    },

    // 6: So you do the opposite. You breathe out. Long and slow.
    {
      at: cOpp - 4,
      zoom: [1.18, 1.32],
      focus: [W * 0.45, ground - 520],
      hand: 0.2,
      render: () => {
        const calmK = eio(ramp(f, cBreathe, cSlow + 12));
        const exhale = ramp(f, cBreathe, cSlow + 16);
        return room(
          <>
            <Glow x={W * 0.45} y={ground - 520} r={460} color={T.danger} power={0.35 * (1 - calmK)} />
            <Glow x={W * 0.45} y={ground - 520} r={520} color={T.good} power={0.45 * calmK} />
            <Figure
              x={W * 0.45}
              y={ground}
              s={S * 1.08}
              coat={hero}
              hair="long"
              f={f}
              seed="hero"
              pose="stand"
              mood={calmK > 0.5 ? "happy" : "neutral"}
              tilt={lerp(-6, 0, calmK)}
              lookX={0.3}
            />
            {exhale > 0 && exhale < 1 && (
              <g opacity={Math.sin(Math.PI * exhale) * 0.75}>
                {[0, 1, 2].map((i) => (
                  <ellipse
                    key={i}
                    cx={W * 0.48 + (exhale * 260 + i * 38)}
                    cy={ground - 430 * S * 0.88 + Math.sin(exhale * 6 + i) * 14}
                    rx={24 + i * 12}
                    ry={14 + i * 6}
                    fill={alpha(T.paper, 0.55)}
                    stroke={T.ink}
                    strokeWidth={2}
                  />
                ))}
              </g>
            )}
          </>,
          W * 0.16,
          0.5,
          565
        );
      },
    },

    // 7: You set the cup down... and you smile back.
    {
      at: cCupDown - 4,
      zoom: [1.05, 1.15],
      focus: [W * 0.5, ground - 360],
      render: () => {
        const downK = eout(ramp(f, cCupDown - 2, cCupDown + 8));
        const smiled = f >= cSmileBack;
        return room(
          <>
            <Table x={W * 0.48} y={ground} s={1.1} w={560} />
            {cupProp(W * 0.4, lerp(ground - 280, ground - 154, downK), 0.78, 0, 0)}
            <Figure
              x={W * 0.28}
              y={ground}
              s={S}
              coat={hero}
              hair="long"
              f={f}
              seed="hero"
              pose={smiled ? "stand" : "hold"}
              mood={smiled ? "happy" : "neutral"}
              lookX={0.8}
            />
            <Figure
              x={W * 0.72}
              y={ground}
              s={S}
              facing={-1}
              coat={cow}
              hair="tuft"
              tie
              f={f}
              seed="cow"
              pose="stand"
              mood={smiled ? "surprised" : "sly"}
              lookX={-0.8}
            />
          </>,
          W * 0.14,
          0.5,
          570
        );
      },
    },

    // 8: Insert — Calmly, you open the laptop. Your name. Your date.
    {
      at: cLaptop - 4,
      zoom: [1.15, 1.28],
      focus: [W * 0.5, H * 0.48],
      hand: 0.25,
      render: () => {
        const openK = eout(ramp(f, cLaptop, cLaptop + 10));
        const nameK = ramp(f, cName, cName + 6);
        const dateK = ramp(f, cDate, cDate + 6);
        return (
          <>
            <rect x={0} y={0} width={W} height={H} fill={T.floor2} />
            <Table x={W / 2} y={H * 0.72} s={1.5} w={680} />
            <Glow x={W / 2} y={H * 0.44} r={520} color={T.screen} power={0.75 * openK} />
            <Laptop x={W / 2} y={H * 0.55} s={2.1} on={openK > 0.3} />
            {openK > 0.4 && (
              <g transform={`translate(${W / 2} ${H * 0.4})`} opacity={openK}>
                <rect x={-190} y={-110} width={380} height={190} rx={10} fill={T.paper} stroke={T.ink} strokeWidth={T.line} />
                <g opacity={nameK}>
                  <rect x={-165} y={-85} width={330} height={54} rx={6} fill={alpha(T.good, 0.25)} stroke={T.good} strokeWidth={3} />
                  <text x={-16} y={-50} textAnchor="middle" fontSize={30} fontWeight="bold" fill={T.ink} fontFamily="sans-serif">AUTHOR: YOU</text>
                  <path d="M 110 -58 L 122 -46 L 144 -70" fill="none" stroke={T.good} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
                </g>
                <g opacity={dateK}>
                  <rect x={-165} y={-15} width={330} height={54} rx={6} fill={alpha(T.good, 0.25)} stroke={T.good} strokeWidth={3} />
                  <text x={-16} y={20} textAnchor="middle" fontSize={28} fontWeight="bold" fill={T.ink} fontFamily="sans-serif">DATE: MON 09:00</text>
                  <path d="M 110 12 L 122 24 L 144 0" fill="none" stroke={T.good} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
                </g>
              </g>
            )}
            <Air W={W} H={H} f={f} kind="dust" n={22} seed="lap" />
          </>
        );
      },
    },

    // 9: The room goes quiet. Now everyone is looking at him.
    {
      at: cQuiet - 4,
      zoom: [1.0, 1.08],
      focus: [W * 0.52, ground - 360],
      render: () => {
        const lookK = ramp(f, cLook, cLook + 8);
        return room(
          <>
            <Spot x={lerp(W * 0.3, W * 0.62, lookK)} top={ground - 820} bottom={ground + 40} w={520} color={T.light} power={0.65} />
            {board(W * 0.62, ground, 1.1, 0)}
            <Table x={W * 0.44} y={ground} s={1.0} w={520} />
            <Laptop x={W * 0.32} y={ground - 135} s={0.9} on />
            <Figure
              x={W * 0.2}
              y={ground}
              s={S * 0.95}
              coat={hero}
              hair="long"
              f={f}
              seed="hero"
              pose="point"
              mood="happy"
              lookX={0.9}
            />
            <Figure
              x={W * 0.62}
              y={ground}
              s={S * 0.95}
              facing={-1}
              coat={cow}
              hair="tuft"
              tie
              f={f}
              seed="cow"
              pose={lookK > 0.5 ? "scared" : "stand"}
              mood={lookK > 0.5 ? "scared" : "worried"}
              lookX={wave(f, 0.2, 0.5)}
            />
            <Figure
              x={W * 0.85}
              y={ground}
              s={S * 0.95}
              facing={-1}
              coat={mgr}
              hair="bun"
              f={f}
              seed="mgr"
              pose="stand"
              mood={lookK > 0.5 ? "angry" : "surprised"}
              lookX={-1}
            />
          </>,
          W * 0.14,
          0.35,
          575
        );
      },
    },

    // 10: Next time someone tests you... will you react, or respond?
    {
      at: cTest - 6,
      zoom: [1.18, 1.3],
      focus: [W * 0.46, ground - 520],
      hand: 0.22,
      render: () => {
        const reactK = pop(f, cReact, 10);
        const respK = pop(f, cRespond, 10);
        return room(
          <>
            <Glow x={W * 0.46} y={ground - 520} r={540} color={T.light} power={0.55 + wave(f, 0.06, 0.05)} />
            <Figure
              x={W * 0.46}
              y={ground}
              s={S * 1.08}
              coat={hero}
              hair="long"
              f={f}
              seed="hero"
              pose="stand"
              mood="happy"
              lookX={-0.15}
            />
            <Glow x={W * 0.24} y={ground - 520} r={280} color={T.danger} power={0.35 * reactK * (1 - respK)} />
            <g opacity={respK}>
              <Bubble x={W * 0.72} y={ground - 430 * S - 70} s={0.75} tail={-1}>
                <Symbol kind="question" color={T.ink} s={1.1} />
              </Bubble>
            </g>
          </>,
          W * 0.84,
          0.5,
          580
        );
      },
    },
  ];

  return <Shots f={f} shots={shots} W={W} H={H} />;
}