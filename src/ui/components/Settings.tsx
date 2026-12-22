import { useStore } from '../store.ts';
import { isSpaceMap } from '../../world-model/world-settings.ts';
import { DialogFrame } from '../shell/DialogFrame.tsx';
import { useHelp, setHelpTexts } from '../help.ts';
import { PRESETS, presetOf, type PresetName, type ViewSettings } from '../view-settings.ts';
import { HelpNote } from './Help.tsx';
import { useUiSize, setUiSize, offeredSizes, canSize, SIZES } from '../ui-size.ts';
import { keyWords } from '../keys.ts';
import { useTouchpad, setTouchpad } from '../gestures.ts';
import { projectOpensOn, setProjectOpensOn, type OpensOn } from '../home/left.ts';

/** One setting: its name, a line saying what it trades, and its choices. */
function Choice<T extends string | number>({ label, about, value, options, onChange, testId }: { label: string; about: string; value: T; options: Array<{ value: T; name: string }>; onChange: (v: T) => void; testId: string }) {
  return (
    <div className="setting">
      <div className="setting-text"><div>{label}</div><div className="muted small-text">{about}</div></div>
      <select value={String(value)} onChange={(e) => onChange(options.find((o) => String(o.value) === e.target.value)!.value)} data-testid={testId}>
        {options.map((o) => <option key={String(o.value)} value={String(o.value)}>{o.name}</option>)}
      </select>
    </div>
  );
}

/**
 * Settings for the working view: how the map is drawn on this computer while editing and
 * previewing. Nothing here is stored in the project or changes an export.
 */
export function SettingsDialog() {
  const s = useStore();
  const v = s.viewSettings;
  // (space-116, D546) On a map of space only the sharpness does anything: the other choices are for maps of land.
  const land = !isSpaceMap(s.world?.get('map_space', s.spaceId));
  const set = (patch: Partial<ViewSettings>) => s.setViewSettings({ ...v, ...patch });
  const preset = presetOf(v);
  const help = useHelp();
  const size = useUiSize();
  const room = offeredSizes();
  const touchpad = useTouchpad();
  return (
    <DialogFrame title={'Settings'} testId="settings-dialog" wide onClose={() => s.set({ dialog: null })}>
        {/* (D503, comfort-1, comfort-9) The whole window larger or smaller, kept on this computer; only the sizes the screen has room for. */}
        <h4>Interface size</h4>
        <div className="setting">
          <div className="setting-text"><div>Size of everything: words, buttons, panels and the words drawn on the Timeline and the maps</div>
            <div className="muted small-text">{canSize()
              ? `${keyWords('Ctrl+Plus, Ctrl+Minus and Ctrl+0')} do the same anywhere. Larger sizes this screen has no room for are not offered.`
              : 'In a web browser, use the browser\'s own zoom (Ctrl+Plus, Ctrl+Minus, Ctrl+0).'}</div></div>
          <select value={String(size)} disabled={!canSize()} onChange={(e) => setUiSize(Number(e.target.value))} data-testid="setting-ui-size">
            {SIZES.filter((f) => room.includes(f) || f === size).map((f) => <option key={f} value={String(f)}>{Math.round(f * 100)} %</option>)}
          </select>
        </div>
        {/* (D504, input-7) A touchpad's swipe moves the views; with a mouse the wheel zooms. */}
        <h4>Mouse and touchpad</h4>
        <label className="check setting-check" title="On: a two-finger swipe moves the map, the Timeline, the story line and the strip of changes, up, down and sideways, and only a pinch zooms. Off: the wheel zooms, as with a mouse.">
          <input type="checkbox" checked={touchpad} onChange={(e) => setTouchpad(e.target.checked)} data-testid="setting-touchpad" /> I use a touchpad (swipe moves, pinch zooms)
        </label>
        <h4>Opening a project</h4>
        <Choice<OpensOn> label="A project opens on" testId="setting-opens-on" value={projectOpensOn()} onChange={(to) => { setProjectOpensOn(to); s.set({}); }}
          about="Its home shows where you left off, its chapters and its diary (Alt+0 at any time)"
          options={[{ value: 'home', name: 'Its home' }, { value: 'left', name: 'Where I left off' }]} />
        <h4 data-testid="settings-speed">Drawing speed</h4>
        <HelpNote id="settings-speed"><p className="muted">
          How the map is drawn on this computer while you work. These settings never change what you can make, and never
          change an export: every exported frame is drawn afresh at the finest quality, whatever is chosen here.
        </p></HelpNote>
        <div className="preset-row">
          {(Object.keys(PRESETS) as PresetName[]).map((name) => (
            <button key={name} className={`preset ${preset === name ? 'on' : ''}`} onClick={() => set(PRESETS[name].settings)} data-testid={`preset-${name}`}>
              <strong>{PRESETS[name].name}</strong>
              <span className="muted small-text">{PRESETS[name].about}</span>
            </button>
          ))}
        </div>
        {/* (dialogs-83, D555) Said only when one's own choices are used: the outlined card says which is in use. */}
        <p className="muted small-text" hidden={!!preset} data-testid="preset-current">{preset ? `Using: ${PRESETS[preset].name}.` : 'Using your own choices below.'}</p>
        {/* (dialogs-60) The five detailed choices under Fine-tune (open while one's own choices are used). */}
        <details className="more-fold" open={!preset} data-testid="settings-fine"><summary>Fine-tune</summary>
        {land && <Choice label="While the map moves" testId="setting-moving" value={v.whileMoving} onChange={(whileMoving) => set({ whileMoving })}
          about="Faster on large projects"
          options={[{ value: 'carry', name: 'Move picture, sharpen after' }, { value: 'redraw', name: 'Draw everything again each time' }]} />}
        {land && <Choice label="Names while moving" testId="setting-names" value={v.names} onChange={(names) => set({ names })}
          about="Placing names takes time"
          options={[{ value: 'hold', name: 'Stay put' }, { value: 'place', name: 'Placed again for every movement' }, { value: 'hide', name: 'Hidden until the map stops' }]} />}
        <Choice label="Screen pixels drawn" testId="setting-resolution" value={v.resolution} onChange={(resolution) => set({ resolution })}
          about="Fewer: faster on very sharp screens"
          options={[{ value: 1, name: 'Full' }, { value: 0.75, name: 'Three quarters' }, { value: 0.5, name: 'Half' }]} />
        {land && <Choice label="Outlines" testId="setting-detail" value={v.detail} onChange={(detail) => set({ detail })}
          about="How closely lines follow their shape"
          options={[{ value: 'fine', name: 'Finest' }, { value: 'normal', name: 'Normal' }, { value: 'coarse', name: 'Simpler' }]} />}
        {land && <Choice label="Coastlines close up" testId="setting-coast" value={v.coast} onChange={(coast) => set({ coast })}
          about="Detailed ones are slower close in"
          options={[{ value: 'full', name: 'Most detailed' }, { value: 'medium', name: 'Medium at every zoom' }]} />}
        </details>
        <label className="check setting-check" title="How long the map takes to draw, and the frames a second the screen gets, in a corner of the map"><input type="checkbox" checked={v.showSpeed} onChange={(e) => set({ showSpeed: e.target.checked })} data-testid="setting-speed" /> Show drawing speed on the map</label>
        {/* (D500, shell-42) The help texts: in full, or each one line with its ?, and the status line naming the tool only. */}
        <h4>Help texts</h4>
        <label className="check setting-check" title="Off: every long explanation of the panels and windows is one line with a ? (all of it on hover), and the status line names the tool in hand only. On again: every help is shown in full again, also those folded by hand.">
          <input type="checkbox" checked={help.on} onChange={(e) => setHelpTexts(e.target.checked)} data-testid="setting-help-texts" /> Show help texts in full
        </label>
        <div className="modal-actions close-only"><button onClick={() => s.set({ dialog: null })} data-testid="settings-close">Done</button></div>
    </DialogFrame>
  );
}
