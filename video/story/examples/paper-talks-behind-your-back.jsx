// Example film by our best writer: "When Someone Talks Behind Your Back, Do This" (look "paper", 9:16). Study how each shot is built: the set, the props drawn in SVG,
// big characters, light, air, close-ups on the emotional beats, every action on its word with cue().
// Narration (one line per scene):
//   0 You walk into the break room... and the whispering stops.
//   1 Your name was in that sentence. You just know it.
//   2 Your first instinct? Storm over there. Defend yourself. Fight back.
//   3 But here's the twist... gossip sticks to the person speaking.
//   4 Psychologists even have a name for it: spontaneous trait transference.
//   5 When someone calls you lazy, listeners start seeing them as lazy.
//   6 So you don't argue. You don't explain yourself.
//   7 You smile, pour your coffee, and do excellent work.
//   8 Week after week, your results do the talking for you.
//   9 And their words? They quietly land back on the person who said them.
//   10 So... who will you let write your story?

function Film({ f }) {
  const ground = H * 0.7;
  const S = 1.55;
  const hero = T.cast[0];
  const goss = T.cast[1];
  const lis = T.cast[2];

  const c0 = cue("break room");
  const c0b = cue("whispering");
  const c1 = cue("Your name");
  const c1b = cue("just know");
  const c2 = cue("first instinct");
  const c2b = cue("Defend yourself");
  const c2c = cue("Fight back");
  const c3 = cue("twist");
  const c3b = cue("sticks");
  const c4 = cue("Psychologists");
  const c4b = cue("spontaneous");
  const c5 = cue("calls you");
  const lz = cue("lazy");
  const c5b = cue("seeing them");
  const c6 = cue("don't argue");
  const c6b = cue("explain");
  const c7 = cue("You smile");
  const c7b = cue("excellent work");
  const c8 = cue("Week after week");
  const c8b = cue("results");
  const c9 = cue("their words");
  const c9b = cue("land back");
  const c10 = cue("who will you");

  const room = (extra, lampX = W * 0.84, night = true) => (
    <>
      <Room W={W} H={H} horizon={ground} />
      <Window x={W * 0.5} y={H * 0.3} w={300} hgt={360} night={night} glow={0.3} />
      <Lamp x={lampX} y={ground} s={1.3} on />
      <Spot x={lampX} top={ground - 760} bottom={ground + 40} w={780} color={T.light} power={0.45} />
      {extra}
      <Air W={W} H={H} f={f} kind="dust" n={30} seed="rm" />
    </>
  );

  const note = (x, y, s, rot, txt) => (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
      <rect x={-55} y={-45} width={110} height={90} fill={T.paper} stroke={T.ink} strokeWidth={T.line} />
      <rect x={-55} y={-45} width={110} height={18} fill={alpha(T.danger, 0.55)} />
      {txt ? <text x={0} y={22} textAnchor="middle" fontSize={34} fontWeight="bold" fill={T.danger} fontFamily="sans-serif">{txt}</text> : null}
    </g>
  );

  // a note that leaves the mouth, loops out, and comes back to stick on the speaker's chest
  const boomerang = (t, gx, dir, s, reach) => {
    const mouthY = ground - 430 * s * 0.86;
    const chestY = ground - 430 * s * 0.55;
    const k = eio(clamp01(t));
    const x = gx + dir * 40 + dir * Math.sin(Math.PI * k) * reach - dir * 30 * k;
    const y = lerp(mouthY, chestY, k) - 170 * Math.sin(Math.PI * k);
    return [x, y];
  };

  const shots = [
    // 0: wide break room, hero walks in, the whispering stops
    { at: 0, zoom: [1, 1.06], focus: [W * 0.5, ground - 320], render: () => room(<>
      <Door x={W * 0.14} y={ground} s={1.3} open={keys(f, [[0, 0], [12, 1], [c0 + 20, 1], [c0 + 34, 0]])} sign={f >= c0 - 3 ? "BREAK ROOM" : ""} glow={0.2} />
      <Figure x={W * 0.62} y={ground} s={1.4} facing={f > c0b + 6 ? -1 : 1} coat={goss} pose={f > c0b + 6 ? "stand" : "idle"} f={f} seed="goss" hair="tuft" tilt={f > c0b + 6 ? 0 : 10} mood={f > c0b + 6 ? "surprised" : "sly"} />
      <Figure x={W * 0.85} y={ground} s={1.4} facing={-1} coat={lis} pose="idle" f={f} seed="lis" hair="bun" mood={f > c0b + 6 ? "surprised" : "happy"} tilt={f > c0b + 6 ? 0 : -8} lookX={f > c0b + 6 ? -1 : 0} />
      <Figure x={keys(f, [[0, W * 0.12], [c0 + 12, W * 0.32]])} y={ground} s={S} coat={hero} pose={f < c0 + 12 ? "walk" : "stand"} f={f} seed="hero" hair="long" mood={f > c0b + 8 ? "worried" : "neutral"} lookX={f > c0b ? 1 : 0} />
    </>) },
    // 1: close on the hero, eyes sliding to them
    { at: c1 - 4, zoom: [1.25, 1.38], focus: [W * 0.42, ground - 330 * S], hand: 0.4, render: () => room(<>
      <Figure x={W * 0.85} y={ground - 60} s={1.1} facing={-1} coat={goss} pose="idle" f={f} seed="goss" hair="tuft" mood="sly" opacity={0.5} />
      <Figure x={W * 0.42} y={ground} s={S} coat={hero} pose="stand" f={f} seed="hero" hair="long" mood={f > c1b ? "sad" : "worried"} lookX={keys(f, [[c1, 0], [c1 + 12, 1]])} />
      <g opacity={pop(f, c1b)}><Bubble x={W * 0.62} y={ground - 430 * S - 40} s={0.6} tail={-1}><Symbol kind="exclaim" color={T.danger} /></Bubble></g>
    </>, W * 0.2) },
    // 2: first instinct, storm over, point, fight
    { at: c2 - 4, zoom: [1.02, 1.12], focus: [W * 0.5, ground - 330], shake: [c2c, 14], render: () => room(<>
      <Figure x={W * 0.62} y={ground} s={1.4} facing={-1} coat={goss} pose={f > c2c ? "scared" : "stand"} f={f} seed="goss" hair="tuft" mood={f > c2b ? "scared" : "neutral"} />
      <Figure x={W * 0.85} y={ground} s={1.4} facing={-1} coat={lis} pose={f > c2c ? "scared" : "stand"} f={f} seed="lis" hair="bun" mood="surprised" />
      <Figure x={keys(f, [[c2, W * 0.12], [c2b, W * 0.34]])} y={ground} s={S} coat={hero} pose={f < c2b ? "walk" : f < c2c ? "point" : "reach"} f={f} seed="hero" hair="long" mood="angry" />
      <Impact x={W * 0.5} y={ground - 420} f={f} at={c2c} r={160} />
    </>) },
    // 3: the twist, the gossip flies out and sticks back on the speaker
    { at: c3 - 6, zoom: [1.05, 1.16], focus: [W * 0.5, ground - 330], dip: true, render: () => {
      const gx = W * 0.4;
      const t = ramp(f, c3 + 4, c3b + 10);
      const [nx, ny] = boomerang(t, gx, 1, 1.5, 420);
      const stuck = t >= 1;
      return (<>
        <Stage W={W} H={H} horizon={ground} x={gx} />
        <Figure x={gx} y={ground} s={1.5} coat={goss} pose={stuck ? "shrug" : "point"} f={f} seed="goss" hair="tuft" mood={stuck ? "surprised" : "sly"} lookX={stuck ? -0.3 : 1} />
        <g opacity={ramp(f, c3 + 2, c3 + 6)}>{note(nx, ny + (stuck ? wave(f, 0.3, 3) : 0), 0.9, stuck ? -8 : t * 360, "")}</g>
        <Air W={W} H={H} f={f} kind="dust" n={30} seed="st" />
      </>);
    } },
    // 4: what the listener sees, the gossip on the gossiper
    { at: c4 - 4, zoom: [1.2, 1.32], focus: [W * 0.55, ground - 380 * 1.5], hand: 0.3, render: () => room(<>
      <Figure x={W * 0.32} y={ground} s={1.5} coat={lis} pose="think" f={f} seed="lis" hair="bun" mood="sly" lookX={0.4} />
      <g opacity={pop(f, c4b - 4, 12)}>
        <Bubble x={W * 0.68} y={ground - 430 * 1.5 - 60} s={0.9} think tail={-1}>
          <Figure x={0} y={70} s={0.32} coat={goss} pose="stand" f={f} seed="goss" hair="tuft" mood="worried" />
          {note(4, 70 - 430 * 0.32 * 0.55, 0.28, -8, "")}
        </Bubble>
      </g>
    </>, W * 0.14) },
    // 5: "lazy" leaves the gossiper's mouth and lands on him
    { at: c5 - 4, zoom: [1.03, 1.12], focus: [W * 0.55, ground - 330], render: () => {
      const gx = W * 0.36;
      const t = ramp(f, lz, c5b + 12);
      const [nx, ny] = boomerang(t, gx, 1, 1.45, 460);
      const stuck = t >= 1;
      return room(<>
        <Figure x={keys(f, [[c5b, W * 0.76], [c5b + 16, W * 0.84]])} y={ground} s={1.45} facing={-1} coat={lis} pose={f > c5b ? "think" : "idle"} f={f} seed="lis" hair="bun" mood={f > c5b ? "sly" : "neutral"} lookX={-1} />
        <Figure x={gx} y={ground} s={1.45} coat={goss} pose={stuck ? "shrug" : "point"} f={f} seed="goss" hair="tuft" mood={stuck ? "worried" : "sly"} />
        <g opacity={ramp(f, lz - 2, lz + 4)}>{note(nx, ny + (stuck ? wave(f, 0.3, 3) : 0), 1, stuck ? -6 : Math.sin(t * 6) * 20, "LAZY")}</g>
      </>, W * 0.6);
    } },
    // 6: the hero shakes her head, no argument
    { at: c6 - 4, zoom: [1.15, 1.27], focus: [W * 0.4, ground - 330 * S], render: () => room(<>
      <Figure x={W * 0.8} y={ground - 70} s={1.0} facing={-1} coat={goss} pose="point" f={f} seed="goss" hair="tuft" mood="angry" opacity={0.45} />
      <Figure x={W * 0.4} y={ground} s={S} coat={hero} pose={f > c6b ? "shrug" : "stand"} f={f} seed="hero" hair="long" mood="neutral" tilt={wave(f, 0.3, 6) * (1 - ramp(f, c6b, c6b + 15))} />
    </>, W * 0.16) },
    // 7: smile, coffee, then the laptop lights up: work
    { at: c7 - 4, zoom: [1.05, 1.15], focus: [W * 0.5, ground - 330], render: () => room(<>
      <Table x={W * 0.68} y={ground} w={380} />
      <Laptop x={W * 0.68} y={ground - 150} s={1.1} on={f >= c7b} />
      <Glow x={W * 0.68} y={ground - 220} r={260} color={T.screen} power={0.7 * ramp(f, c7b, c7b + 8)} />
      <Figure x={W * 0.34} y={ground} s={S} coat={hero} pose={f < c7b ? "hold" : "point"} f={f} seed="hero" hair="long" mood="happy" lookX={f >= c7b ? 1 : 0} holding={f < c7b ? <Cup s={0.5} steam f={f} /> : null} />
    </>, W * 0.14) },
    // 8: weeks fly by, the chart on the wall climbs
    { at: c8 - 4, zoom: [1.02, 1.1], focus: [W * 0.5, ground - 360], render: () => {
      const night = Math.sin((f - c8) * 0.25) > 0;
      return (<>
        <Room W={W} H={H} horizon={ground} />
        <Window x={W * 0.25} y={H * 0.3} w={260} hgt={320} night={night} glow={night ? 0.2 : 0.6} />
        <Clock x={W * 0.25} y={H * 0.15} s={0.8} t={(f - c8) * 25} />
        <g transform={`translate(${W * 0.68} ${H * 0.3})`}>
          <rect x={-170} y={-170} width={340} height={300} fill={T.paper} stroke={T.ink} strokeWidth={T.line} />
          {[0, 1, 2, 3].map((i) => {
            const h = (40 + i * 55) * eout(ramp(f, c8b + i * 5, c8b + i * 5 + 12));
            return <rect key={i} x={-130 + i * 70} y={100 - h} width={45} height={h} fill={T.good} stroke={T.ink} strokeWidth={T.line} />;
          })}
        </g>
        <Lamp x={W * 0.9} y={ground} s={1.2} on />
        <Glow x={W * 0.9} y={ground - 500} r={300} color={T.light} power={0.5} />
        <Figure x={W * 0.42} y={ground} s={S} coat={hero} pose={f > c8b + 20 ? "cheer" : "phone"} f={f} seed="hero" hair="long" mood={f > c8b + 20 ? "happy" : "neutral"} />
        <Air W={W} H={H} f={f} kind="dust" n={30} seed="wk" />
      </>);
    } },
    // 9: the words come back, the listener walks away
    { at: c9 - 4, zoom: [1.05, 1.16], focus: [W * 0.5, ground - 330], render: () => {
      const gx = W * 0.45;
      return room(<>
        <Figure x={keys(f, [[c9b, W * 0.78], [c9b + 40, W * 1.25]])} y={ground} s={1.4} facing={f > c9b ? 1 : -1} coat={lis} pose={f > c9b ? "walk" : "stand"} f={f} seed="lis" hair="bun" mood="sly" />
        <Figure x={gx} y={ground} s={1.5} coat={goss} pose={f > c9b + 20 ? "sad" : "point"} f={f} seed="goss" hair="tuft" mood={f > c9b + 10 ? "sad" : "sly"} />
        {[0, 1, 2, 3, 4].map((i) => {
          const a = c9 + 4 + i * 8;
          const t = ramp(f, a, Math.max(a + 10, c9b + 6 + i * 4));
          const [nx, ny] = boomerang(t, gx, i % 2 ? -1 : 1, 1.5, 300 + i * 30);
          const off = [[0, 0], [-40, -60], [45, -40], [-30, 50], [40, 40]][i];
          const stuck = t >= 1;
          return <g key={i} opacity={ramp(f, a, a + 4)}>{note(nx + (stuck ? off[0] : 0), ny + (stuck ? off[1] : 0), 0.6, stuck ? -15 + i * 8 : t * 300, "")}</g>;
        })}
      </>, W * 0.16);
    } },
    // 10: hold on the hero, calm, the question
    { at: c10 - 6, zoom: [1.22, 1.34], focus: [W * 0.45, ground - 330 * S], hand: 0.25, render: () => room(<>
      <Figure x={W * 0.45} y={ground} s={S * 1.05} coat={hero} pose="stand" f={f} seed="hero" hair="long" mood="happy" lookX={-0.2} />
      <g opacity={pop(f, c10 + 6, 12)}><Bubble x={W * 0.7} y={ground - 430 * S - 60} s={0.65} tail={-1}><Symbol kind="question" color={T.ink} /></Bubble></g>
    </>, W * 0.18) },
  ];
  return <Shots f={f} shots={shots} W={W} H={H} />;
}
