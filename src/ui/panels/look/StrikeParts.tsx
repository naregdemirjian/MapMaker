// The parts of a nuclear strike's look (D7007), as a border change's (ChangeParts.tsx): on top of each the ready-made
// looks as pictures and one's own; under them only the settings of the part that is open. The stage shows every one as
// it is dragged. The settings, their ranges and their words are the disasters' own (disaster-looks.ts, D13003).
import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react';
import { useStore } from '../../store.ts';
import { APPEARANCES, ARRIVE_SECONDS, ARRIVE_SECONDS_RANGE, CLOUD_COLOUR, EXTRAS, FAINT_LEAST, FIRE_COLOUR, GLOW_MOST, LARGER_MOST, PART_MOST, PLAY_SECONDS, PLAY_SECONDS_RANGE, RINGS, RING_SECONDS, RING_SECONDS_MOST, RING_TINT_MOST, RING_WIDTH, RING_WIDTH_RANGE, SIGN_ARRIVES, SIGN_COLOUR, SIGN_SIZE, SIGN_SIZES, STAYS, STRIKE_SIGNS, WAVES, WAVES_MOST, WAVE_REACH, WAVE_REACH_RANGE, type LookStyle, type RealPart, type StrikeSign } from '../../../domain/disaster-looks.ts';
import { drawSignPicture } from '../../../render-engine/disaster-draw.ts';
import { assetUrl } from '../../../render-engine/assets.ts';
import { STRIKE_LOOK, strikeOf, strikeWearer, type StrikeLook } from '../../../domain/strike-look-commands.ts';
import { wearLook } from '../../../domain/looks-store.ts';
import { strikeCount, strikesOn } from '../../../domain/disaster-things.ts';
import { changeStrike, giveFirstLook, giveNamedStrike, giveReadyStrike, giveToMap, newStrikeLook, strikeAsFirst, strikeKind, strikeLookToThis, strikeLookedAt, strikeShown, strikeSubject, strikesAll, strikesChosen, wornByStrikes, type StrikeSubject } from '../../strike-stage.ts';
import { stageClock } from '../../stage-clock.ts';
import { editAll } from '../../look-edit.ts';
import { Api } from '../../api.ts';
import { AlikeFoot, ManyEvents } from '../../components/Many.tsx';
import { Check, Colour, Head, Line, Num, Percent, Row } from '../../components/LookFields.tsx';
import { LookPicture } from '../../components/DisasterLooks.tsx';
import { partTabs } from '../../looks-parts.ts';
import { startEffectDrag } from '../../effect-drag.ts';
import { ownStrikeItem, strikeItem, type EffectItem } from '../../../render-engine/effects-catalogue.ts';
import type { Read } from '../../look-carry.ts';
import type { PathStep } from '../../../presentation/shot-looks.ts';
import { LookCards, LookFoot } from './LookCards.tsx';

/** A look as a small picture of itself. */
export const StrikePicture = ({ look, row = false }: { look: StrikeLook; /** In a row of a list: smaller. */ row?: boolean }) => <LookPicture look={look.appearance} kt={1000} style={look.style} width={row ? 40 : 72} height={row ? 24 : 40} />;

function Cards({ sub, on, worn, now }: { sub: StrikeSubject; on: string | null; worn: string | null; now: StrikeLook }) {
  const s = useStore();
  const look = (l: StrikeLook | null) => { strikeLookedAt.look = l; if (l && strikeSubject(s) && stageClock.playing) stageClock.restart(); if (s.changeOnMap) s.notifyLive(); };
  const card = (l: StrikeLook, item: EffectItem) => ({ picture: <StrikePicture look={l} />, point: () => look(l), drag: (e: PointerEvent<HTMLElement>) => startEffectDrag(item, e) });
  return <LookCards kind={STRIKE_LOOK} five={false} prefix="strike" thing={sub.strike ?? ''} own={!sub.look} worn={worn} on={APPEARANCES.find((a) => a.id === on)?.name ?? null} leave={() => look(null)} make={(name) => newStrikeLook(sub, name)} give={(id) => giveNamedStrike(sub, id)}
    ready={APPEARANCES.map((a) => ({ id: a.id, name: a.name, title: `${a.name}: ${a.about}`, on: on === a.id, testId: `strike-look-${a.id}`, give: () => giveReadyStrike(sub, a.id), ...card({ ...now, appearance: a.id }, strikeItem(a.id)) }))}
    card={(l) => card(l.value, ownStrikeItem(l))} wornBy={(l) => { const { n, every } = wornByStrikes(s.world!, l.id); return `${n.toLocaleString('en')}${every ? ' and every new one' : ''}`; }} />;
}

function SignPicture({ sign, colour, disc }: { sign: StrikeSign; colour: string; disc: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const c = ref.current, ctx = c?.getContext('2d'); if (c && ctx) { c.width = c.height = 64; drawSignPicture(ctx, 64, sign, colour, disc); } }, [sign, colour, disc]);
  return <canvas ref={ref} className="strike-sign" aria-hidden="true" />;
}

/** A part of the detonation: there or not, and how strong. */
function Strength({ sub, part, label, l, d, onlyOne }: { sub: StrikeSubject; part: RealPart; label: string; l: StrikeLook; d: StrikeLook; onlyOne?: ReactNode }) {
  const v = l.style.parts?.[part] ?? 1, to = (n: number | undefined) => changeStrike(sub, { style: { parts: { [part]: n } } });
  return <><Line label={label} set={['style', 'parts', part]}>
    <label className="check" title={`${label}: there or not`}><input type="checkbox" checked={v > 0} onChange={(e) => to(e.target.checked ? undefined : 0)} aria-label={`${label}: there or not`} data-testid={`strike-part-${part}`} /></label>
    {v > 0 ? <Percent value={v} max={PART_MOST} def={d.style.parts?.[part] ?? 1} onCommit={to} testId={`strike-strength-${part}`} /> : <span className="muted">Left out</span>}
  </Line>{v > 0 && onlyOne}</>;
}

function Settings({ sub, part, l, d }: { sub: StrikeSubject; part: string; l: StrikeLook; d: StrikeLook }) {
  const s = useStore(), st = l.style, ds = d.style, set = (style: { [K in keyof LookStyle]?: LookStyle[K] | undefined }) => changeStrike(sub, { style }), thing = sub.strike ? strikeOf(s.world!, sub.strike) : null;
  const pick = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file || !s.projectId) return;
    if (!file.type.startsWith('image/')) { s.toast(`${file.name} is not a picture.`, 'error'); return; }
    try { const up = await Api.uploadAsset(s.projectId, file); set({ image: up.file }); } catch (e) { s.toast((e as Error).message, 'error'); }
  };
  const own = (key: 'fireColour' | 'cloudColour', first: string, testId: string) => <Colour set={['style', key]} label="Colour" value={st[key]} follows="The usual" first={first} onChange={(c) => set({ [key]: c })} testId={testId} />;
  switch (part) {
    case 'sign': return <>
      <Line label="Sign" set={['style', 'sign']}><span className="strike-signs">
        {STRIKE_SIGNS.map((g) => { const on = !st.image && (st.sign ?? 'trefoil') === g.id; return <button key={g.id} type="button" className={on ? 'on' : ''} aria-pressed={on} onClick={() => set({ sign: g.id, image: undefined })} title={g.name} aria-label={g.name} data-testid={`strike-sign-${g.id}`}><SignPicture sign={g.id} colour={st.colour ?? SIGN_COLOUR} disc={st.disc !== false} /></button>; })}
      </span></Line>
      <Line label="Own picture" title="A picture of your own as the sign" set={['style', 'image']}>
        {st.image && <img className="strike-own" src={assetUrl(st.image)} alt="" />}
        <label className="file-button small">{st.image ? 'Another…' : 'Choose…'}<input type="file" accept="image/*" onChange={(e) => { void pick(e.target.files); e.target.value = ''; }} data-testid="strike-image" /></label>
        {st.image && <button type="button" className="small" onClick={() => set({ image: undefined })} data-testid="strike-image-off">Remove</button>}
      </Line>
      <Row label="Size" title="Its width on the screen for a megaton; the same however far the map is zoomed" set={['style', 'size']}><Num value={st.size ?? SIGN_SIZE} min={SIGN_SIZES[0]} max={SIGN_SIZES[1]} step={1} def={ds.size ?? SIGN_SIZE} onCommit={(n) => set({ size: n })} testId="strike-size" /></Row>
      <Check set={['style', 'byYield']} label="By its yield" words="Larger for a larger yield" on={st.byYield !== false} onChange={(on) => set({ byYield: on ? undefined : false })} testId="strike-by-yield" />
      {!st.image && <Row label="Colour" set={['style', 'colour']}><input type="color" value={st.colour ?? SIGN_COLOUR} onChange={(e) => set({ colour: e.target.value })} data-testid="strike-colour" /></Row>}
      <Check set={['style', 'disc']} label="Disc" words="A dark disc behind it" on={st.disc !== false} onChange={(on) => set({ disc: on ? undefined : false })} testId="strike-disc" />
      <Check set={['style', 'yieldText']} label="Yield" words="Written under it" on={st.yieldText !== false} onChange={(on) => set({ yieldText: on ? undefined : false })} testId="strike-yield" />
    </>;
    case 'come': return l.appearance === 'rings' ? <Row label="Run out in" title="Seconds; 0: there at once" set={['style', 'ringSeconds']}><Num value={st.ringSeconds ?? RING_SECONDS} min={0} max={RING_SECONDS_MOST} top={5} step={0.1} def={ds.ringSeconds ?? RING_SECONDS} onCommit={(n) => set({ ringSeconds: n })} testId="strike-ring-seconds" /></Row> : <>
      <Row label="Comes" set={['style', 'arrive']}><select value={st.arrive ?? 'grow'} onChange={(e) => set({ arrive: e.target.value === 'grow' ? undefined : e.target.value as LookStyle['arrive'] })} data-testid="strike-arrive">{SIGN_ARRIVES.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Row>
      {st.arrive !== 'once' && <Row label="Seconds" set={['style', 'arriveSeconds']}><Num value={st.arriveSeconds ?? ARRIVE_SECONDS} min={ARRIVE_SECONDS_RANGE[0]} max={ARRIVE_SECONDS_RANGE[1]} top={3} step={0.1} def={ds.arriveSeconds ?? ARRIVE_SECONDS} onCommit={(n) => set({ arriveSeconds: n })} testId="strike-arrive-seconds" /></Row>}
      <Row label="Shake" title="How hard it trembles as it comes" set={['style', 'shake']}><Percent value={st.shake ?? 0} def={ds.shake ?? 0} onCommit={(n) => set({ shake: n })} testId="strike-shake" /></Row>
      <Row label="Flash" title="A white flash as it comes" set={['style', 'flash']}><Percent value={st.flash ?? 0} def={ds.flash ?? 0} onCommit={(n) => set({ flash: n })} testId="strike-flash" /></Row>
    </>;
    case 'waves': return <>
      <Row label="How many" set={['style', 'waves']}><Num value={st.waves ?? WAVES} min={0} max={WAVES_MOST} step={1} def={ds.waves ?? WAVES} onCommit={(n) => set({ waves: n })} testId="strike-waves" /></Row>
      {(st.waves ?? WAVES) > 0 && <>
        <Row label="How far" title="In widths of the sign" set={['style', 'waveReach']}><Num value={st.waveReach ?? WAVE_REACH} min={WAVE_REACH_RANGE[0]} max={WAVE_REACH_RANGE[1]} step={0.1} def={ds.waveReach ?? WAVE_REACH} onCommit={(n) => set({ waveReach: n })} testId="strike-wave-reach" /></Row>
        <Colour set={['style', 'waveColour']} label="Colour" value={st.waveColour} follows="As the sign" first="#ffffff" onChange={(c) => set({ waveColour: c })} testId="strike-wave-colour" /></>}
    </>;
    case 'play': return <>
      <Row label="Seconds" title="How long all of it lasts: flash, fireball, shock wave and cloud" set={['style', 'playSeconds']}><Num value={st.playSeconds ?? PLAY_SECONDS} min={PLAY_SECONDS_RANGE[0]} max={PLAY_SECONDS_RANGE[1]} top={40} step={0.5} def={ds.playSeconds ?? PLAY_SECONDS} onCommit={(n) => set({ playSeconds: n })} testId="strike-play-seconds" /></Row>
      <Row label="Larger" title="So many times larger than life, to be seen from farther out" set={['style', 'larger']}><Num value={st.larger ?? 1} min={1} max={LARGER_MOST} step={0.5} def={ds.larger ?? 1} onCommit={(n) => set({ larger: n })} testId="strike-larger" /></Row>
      <Check set={['style', 'trueSize']} label="From far out" words="Never too small to be seen" on={!st.trueSize} onChange={(on) => set({ trueSize: on ? undefined : true })} testId="strike-far" />
    </>;
    case 'ball': return <><Strength sub={sub} part="flash" label="Flash" l={l} d={d} /><Strength sub={sub} part="fireball" label="Fireball" l={l} d={d} onlyOne={own('fireColour', FIRE_COLOUR, 'strike-fire-colour')} /></>;
    case 'shock': return <Strength sub={sub} part="shock" label="Shock wave" l={l} d={d} />;
    case 'cloud': return <Strength sub={sub} part="cloud" label="Cloud" l={l} d={d} onlyOne={own('cloudColour', CLOUD_COLOUR, 'strike-cloud-colour')} />;
    case 'ground': return <><Strength sub={sub} part="ground" label="Burnt ground" l={l} d={d} /><Strength sub={sub} part="fires" label="Fires" l={l} d={d} /></>;
    case 'rings': return <>
      {RINGS.map((r) => { const on = st.ringsShown?.[r.id] !== false; return (
        <Line key={r.id} label={r.name} set={['style', 'ringsShown', r.id]} also={['style', 'ringColours', r.id]}>
          <label className="check"><input type="checkbox" checked={on} onChange={(e) => changeStrike(sub, { style: { ringsShown: { [r.id]: e.target.checked ? undefined : false } } })} aria-label={`${r.name}: shown`} data-testid={`strike-ring-${r.id}`} /></label>
          {on ? <input type="color" value={st.ringColours?.[r.id] ?? r.colour} onChange={(e) => changeStrike(sub, { style: { ringColours: { [r.id]: e.target.value } } })} aria-label={`${r.name}: its colour`} data-testid={`strike-ring-colour-${r.id}`} /> : <span className="muted">Left out</span>}
        </Line>); })}
      <Check set={['style', 'ringNames']} label="Names" words="Written on each ring" on={st.ringNames !== false} onChange={(on) => set({ ringNames: on ? undefined : false })} testId="strike-ring-names" />
    </>;
    case 'line': return <>
      <Row label="Line" title="Its width" set={['style', 'ringWidth']}><Num value={st.ringWidth ?? RING_WIDTH} min={RING_WIDTH_RANGE[0]} max={RING_WIDTH_RANGE[1]} step={0.1} def={ds.ringWidth ?? RING_WIDTH} onCommit={(n) => set({ ringWidth: n })} testId="strike-ring-width" /></Row>
      <Row label="Tint" title="How strongly the land within is coloured" set={['style', 'ringTint']}><Percent value={st.ringTint ?? 1} max={RING_TINT_MOST} def={ds.ringTint ?? 1} onCommit={(n) => set({ ringTint: n })} testId="strike-ring-tint" /></Row>
      <Check set={['style', 'trueSize']} label="From far out" words="Never too small to be seen" on={!st.trueSize} onChange={(on) => set({ trueSize: on ? undefined : true })} testId="strike-far" />
    </>;
    default: return <>
      <Row label="Stays" title="How long it is on the map after it strikes" set={['style', 'stays']}><select value={String(st.stays ?? '')} onChange={(e) => set({ stays: e.target.value ? Number(e.target.value) : undefined })} data-testid="strike-stays">
        {STAYS.map(([days, name]) => <option key={name} value={days ?? ''}>{name[0].toUpperCase() + name.slice(1)}</option>)}{st.stays && !STAYS.some(([x]) => x === st.stays) && <option value={st.stays}>{Math.round(st.stays)} days</option>}</select></Row>
      {l.appearance === 'symbol' && <>
        <Row label="Glow" title="Round the sign" set={['style', 'glow']}><Percent value={st.glow ?? 1} max={GLOW_MOST} def={ds.glow ?? 1} onCommit={(n) => set({ glow: n })} testId="strike-glow" /></Row>
        <Row label="Fainter" title="How much of it goes once it has come" set={['style', 'faint']}><Percent value={1 - (st.faint ?? 1)} max={1 - FAINT_LEAST} def={1 - (ds.faint ?? 1)} onCommit={(n) => set({ faint: 1 - n })} testId="strike-faint" /></Row></>}
      <Head>Shown with it</Head>
      {EXTRAS.filter((x) => !(thing?.set && x.id === 'name')).map((x) => <Check key={x.id} set={['style', x.id]} label={{ smoke: 'Smoke', fallout: 'Fallout', zone: 'Danger zone', name: 'Name and date' }[x.id]} title={x.about} words={{ smoke: 'For a day or two', fallout: 'On the ground, for weeks', zone: 'A dashed line round it', name: 'Written under it' }[x.id]} on={!!l.extras[x.id]} onChange={(on) => changeStrike(sub, { extras: { [x.id]: on } })} testId={`strike-extra-${x.id}`} />)}
    </>;
  }
}

/** What each part holds, for making several strikes alike in it. */
const PATHS: Record<string, string[]> = {
  sign: ['sign', 'image', 'size', 'byYield', 'colour', 'disc', 'yieldText'], come: ['arrive', 'arriveSeconds', 'shake', 'flash', 'ringSeconds'], waves: ['waves', 'waveReach', 'waveColour'], play: ['playSeconds', 'larger', 'trueSize'], ball: ['parts.flash', 'parts.fireball', 'fireColour'], shock: ['parts.shock'],
  cloud: ['parts.cloud', 'cloudColour'], ground: ['parts.ground', 'parts.fires'], rings: [...RINGS.flatMap((r) => [`ringsShown.${r.id}`, `ringColours.${r.id}`]), 'ringNames'], line: ['ringWidth', 'ringTint', 'trueSize'], stays: ['stays', 'glow', 'faint', 'smoke', 'fallout', 'zone', 'name'],
};

/** One part of the look of nuclear strikes: a strike's, what new ones get, or a look's with a name. */
export function StrikePart({ sub, part }: { sub: StrikeSubject; part: string }) {
  const s = useStore(), w = s.world!, { look: has, before, worn, changed } = strikeShown(w, sub), all = strikesAll(w, sub), l = all && worn ? worn.value : has, alone = !!worn && !all;
  const things = sub.strike ? strikesChosen(sub.strike) : [], many = things.length > 1, here = strikesOn(w, s.spaceId), old = here.filter((th) => !th.look?.appearance), n = worn ? wornByStrikes(w, worn.id).n : 0;
  const first: StrikeLook = { appearance: l.appearance, extras: {}, style: {} }, byHand = !before && (Object.keys(l.style).length > 0 || Object.keys(l.extras).length > 0), name = APPEARANCES.find((a) => a.id === l.appearance)!.name;
  const rows: Read[] = many ? things.filter((th) => th.look?.appearance).map((th) => ({ id: th.id, color: '', style: {}, shown: { ...th.look!.extras, ...th.look!.style } as unknown as Record<string, unknown> })) : [];
  const alike = (paths: PathStep[][]) => {
    const style: Record<string, unknown> = {}, extras: Record<string, boolean> = {}, mine = l.style as Record<string, unknown>;
    for (const [, k, k2] of paths as string[][]) { if (EXTRAS.some((x) => x.id === k)) extras[k] = !!l.extras[k as 'smoke']; else if (k2) style[k] = { ...(style[k] as object | undefined), [k2]: (mine[k] as Record<string, unknown> | undefined)?.[k2] }; else style[k] = mine[k]; }
    changeStrike(sub, { style, extras });
  };
  const total = strikeCount(here), count = total.toLocaleString('en');
  return (
    <div className="lk-fields">
      <Cards sub={sub} on={before || alone ? null : l.appearance} worn={worn?.id ?? null} now={l} />
      {before ? <div className="lk-note" data-testid="strike-before"><p className="muted">This strike is from before the looks, drawn as its conditions in colour. It stays so until a look is given.</p>
        <div className="lk-foot"><button type="button" className="small" onClick={() => giveFirstLook(things.filter((th) => !th.look?.appearance).map((th) => th.id))} title={`It becomes ${name === 'Rings' ? 'Rings' : 'a Symbol'}, as the stage shows`} data-testid="strike-give-first">Give it a look</button>
          {old.length > 1 && <button type="button" className="small" onClick={() => giveFirstLook(old.map((th) => th.id))} data-testid="strike-give-first-all">Give all {strikeCount(old).toLocaleString('en')} from before one</button>}</div></div>
        : <ManyEvents rows={rows} name="the one shown" alike={alike}>
          <Settings sub={sub} part={part} l={l} d={alone ? worn!.value : first} />
          <AlikeFoot paths={(PATHS[part] ?? []).map((p) => ['style', ...p.split('.')])} name={partTabs(strikeKind(l)).find((x) => x.id === part)?.name ?? 'Look'} />
        </ManyEvents>}
      {alone ? changed && <LookFoot name={worn!.name} own more={n} again={() => (many ? giveNamedStrike(sub, worn!.id) : editAll((x) => wearLook(x, worn!.id, [strikeWearer(sub.strike)])))} toThis={many ? undefined : () => strikeLookToThis(sub)} back={() => undefined} />
        : byHand && <LookFoot name={name} own={false} again={() => undefined} back={() => strikeAsFirst(sub, l.appearance)} />}
      {!sub.strike && !sub.look && total > 0 && <div className="lk-foot lk-apart"><button type="button" className="small" onClick={giveToMap} title="Those that are there look as new ones do" data-testid="strike-give-map">{total === 1 ? 'Give it to the one on this map' : `Give it to all ${count} on this map`}</button></div>}
    </div>
  );
}
