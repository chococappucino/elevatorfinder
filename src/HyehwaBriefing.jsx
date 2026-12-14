import { useEffect, useId, useRef, useState } from "react";
import { useLanguage } from "./i18n/LanguageProvider.jsx";
import { guideSteps, landmarks, liftStatus, locate, sides, startGuide } from "./hyehwaGuide.js";
import "./stationGuide.css";

const base = import.meta.env.BASE_URL;
const icons = {
  cube: "M12 2 3 7v10l9 5 9-5V7L12 2Zm0 20V12m-9-5 9 5 9-5",
  close: "M6 6l12 12M6 18 18 6",
  locate: "M12 2v3m0 14v3M2 12h3m14 0h3M12 5a7 7 0 1 0 .01 0M12 10a2 2 0 1 0 .01 0",
  reset: "M3 11a9 9 0 1 1 2 7M3 4v7h7",
  previous: "M15 5l-7 7 7 7", next: "M9 5l7 7-7 7",
  play: "M6 4l13 8-13 8Z", pause: "M8 5v14M16 5v14",
  plus: "M5 12h14M12 5v14", minus: "M5 12h14",
};
function Icon({ name }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[name]} /></svg>;
}

export default function HyehwaBriefing({ approach = "search", facilities }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const id = useId();
  const side = startGuide(approach).side;
  const full = side === "dongdaemun";
  const outage = liftStatus(facilities, side) === "outage";
  return <section className="station-briefing" aria-labelledby={id}>
    <div className="briefing-guide">
      <div className="briefing-direction">
        <span>{t("line.title", { line: 4 })}</span> {t("guide." + side)}
      </div>
      <h3 id={id}>{t(full ? "briefing.title" : "briefing.liftTitle")}</h3>
      {outage ? <p className="guide-status outage">{t("guide.outage")}</p> : <ol className="briefing-steps">
        {(full ? ["board","arrive","ride"] : ["arrive","ride"]).map((key,i) =>
          <li key={key}><span aria-hidden="true">{i+1}</span>{t("briefing."+key)}</li>)}
      </ol>}
      <button type="button" className="briefing-toggle" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Icon name="cube" />{t("guide.open")}
      </button>
    </div>
    <div className="briefing-scene">
      <img src={base+"briefings/hyehwa-line4"+(full ? "" : "-lift")+".webp"} width="632" height="394" alt="" />
    </div>
    {open && <Viewer approach={approach} facilities={facilities} close={() => setOpen(false)} />}
  </section>;
}

function Viewer({ approach, facilities, close }) {
  const { t } = useLanguage();
  const dialog = useRef(null), picker = useRef(null), canvas = useRef(null);
  const label = useRef(null), pin = useRef(null), scene = useRef(null), progress = useRef(null);
  const phase = useRef(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [reduced] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [guide, setGuide] = useState(() => startGuide(approach));
  const [playing, setPlaying] = useState(!reduced);
  const [finished, setFinished] = useState(false);
  const [choice, setChoice] = useState(null);
  const [view, setView] = useState(0);
  const { side, step, position, floor, overview } = guide;
  const steps = guideSteps(approach, side);
  const index = steps.indexOf(step);
  const next = steps[index+1];
  const status = liftStatus(facilities, side);
  const outage = status === "outage";
  const active = playing && !failed && !outage;
  const focus = step === "arrive" ? "door" : step === "ride" ? "upper" : "lower";

  useEffect(() => {
    const modal = dialog.current;
    modal.showModal();
    let cancelled = false;
    const pause = () => setPlaying(false);
    const fail = () => { if (!cancelled) { setFailed(true); pause(); } };
    import("./stationScene.js").then(({ createStationScene }) => {
      if (cancelled) return;
      scene.current = createStationScene(canvas.current, label.current, pin.current, pause, fail, pick);
      setReady(true);
    }).catch(fail);
    document.addEventListener("visibilitychange", pause);
    return () => {
      cancelled = true;
      scene.current?.dispose();
      document.removeEventListener("visibilitychange", pause);
    };
  }, []);

  useEffect(() => {
    if (!ready || failed) return;
    let frame, last;
    function draw(now) {
      if (last != null) phase.current = Math.min(1, phase.current + (now-last)/5500);
      last = now;
      const p = phase.current;
      progress.current.style.transform = "scaleX("+p+")";
      scene.current.update({ ...guide, view, outage, phase: reduced ? (step === "ride" ? 1 : .6) : p });
      if (!active) return;
      if (p < 1) frame = requestAnimationFrame(draw);
      else if (next) {
        phase.current = 0;
        setGuide(g => ({ ...g, step: next }));
        setView(v => v+1);
      } else { setPlaying(false); setFinished(true); }
    }
    draw(performance.now());
    return () => cancelAnimationFrame(frame);
  }, [ready, failed, guide, step, view, active, next, outage, reduced]);

  function show(state, play = false, time = 0) {
    phase.current = time;
    setGuide(state);
    setPlaying(play);
    setFinished(false);
    setView(v => v+1);
  }
  function jump(key, play = false) {
    show({ ...guide, step: key, floor: null, overview: false }, play, play ? 0 : key === "ride" ? 1 : .55);
  }
  function toggle() {
    if (active) setPlaying(false);
    else if (finished || overview || floor || phase.current === 1) jump(finished || overview ? steps[0] : step, true);
    else setPlaying(true);
  }
  function pick(key = null) {
    setPlaying(false);
    setChoice(key);
    picker.current.showModal();
  }
  function confirm(key, direction) {
    const selected = locate(approach, direction, key);
    if (selected) show(selected, false, key === "upper" ? 1 : .55);
    picker.current.close();
  }
  function adjust(key) { scene.current?.adjust(key); }
  function onKey(e) {
    const action = { ArrowLeft:"left", ArrowRight:"right", "+":1.25, "=":1.25, "-":.8 }[e.key];
    if (action) { e.preventDefault(); adjust(action); }
  }
  const playKey = active ? "pause" : finished ? "replay" : "play";
  return <dialog ref={dialog} className="station-viewer" aria-label={t("guide.name")} onCancel={close}>
    <header>
      <div><strong>{t("guide.name")}</strong><small>{t("guide."+side)}</small></div>
      <button type="button" onClick={close} aria-label={t("guide.close")}><Icon name="close" /></button>
    </header>
    {failed ? <div className="guide-fallback">
      <p role="status">{t("guide.fallback")}</p>
      <a href={base+"station-maps/hyehwa-line4.jpg"} target="_blank" rel="noreferrer">
        <img src={base+"station-maps/hyehwa-line4.jpg"} alt="" />
        {t("guide.map")}
      </a>
      {outage ? <p className="guide-status outage">{t("guide.outage")}</p> :
        <ol>{steps.map(key => <li key={key}>{t("guide."+key+"Text")}</li>)}</ol>}
      <p>{t("elevator."+status)} · {t("guide.note")}</p>
    </div> : <>
      <nav aria-label={t("guide.steps")}>{steps.map((key,i) =>
        <button type="button" key={key} aria-current={!overview && key === step ? "step" : undefined}
          onClick={() => jump(key)}>{i+1} · {t("guide."+key)}</button>)}</nav>
      <div className="guide-stage">
        <canvas ref={canvas} tabIndex="0" aria-label={t("guide.controls")} onKeyDown={onKey}
          onPointerDown={() => setPlaying(false)} />
        {!ready && <span className="guide-loading" role="status">{t("guide.loading")}</span>}
        <button type="button" className="guide-label" hidden ref={label} onClick={() => pick(focus)}>
          {focus === "door" ? "3-4" : t("guide.lift")}
        </button>
        <span hidden ref={pin} className="guide-pin" aria-hidden="true" />
        <div className="guide-floors">{["B2","B1"].map(level =>
          <button type="button" key={level} aria-pressed={level === floor} onClick={() => {
            if (level === floor) jump(step);
            else show({ ...guide, overview: false, floor: level, step: level === "B1" ? "ride" : "find" }, false, .6);
          }}>{level}</button>)}</div>
        <div className="guide-zoom">
          <button type="button" aria-label={t("guide.minus")} onClick={() => adjust(.8)}><Icon name="minus" /></button>
          <button type="button" aria-label={t("guide.plus")} onClick={() => adjust(1.25)}><Icon name="plus" /></button>
          <button type="button" aria-label={t("guide.reset")} onClick={() => { setPlaying(false); setView(v => v+1); }}><Icon name="reset" /></button>
        </div>
        <small>{t("guide.drag")}</small>
        <div className="guide-progress" ref={progress} />
      </div>
      <div className="guide-panel">
        <div role="status">
          <strong className={"guide-status "+status}>{t("guide.lift")} · {t("elevator."+status)}</strong>
          <p>{t(outage ? "guide.outage" : overview ? "guide.overviewText" : "guide."+step+"Text")}</p>
        </div>
        <div className="guide-playback">
          <button type="button" disabled={!index} aria-label={t("guide.previous")} onClick={() => jump(steps[index-1])}><Icon name="previous" /></button>
          <button type="button" disabled={!ready || outage} onClick={toggle}>
            <Icon name={finished ? "reset" : playKey} />{t("guide."+playKey)}
          </button>
          <button type="button" disabled={!next} aria-label={t("guide.next")} onClick={() => jump(next)}><Icon name="next" /></button>
        </div>
        {position && <div className="guide-position" role="status">
          <span>{t("guide.here")} · {t("guide."+position)}<small>{t("guide.manual")}</small></span>
          <button type="button" onClick={() => setGuide({ ...guide, position:null })}>{t("guide.clear")}</button>
        </div>}
        <button type="button" className="guide-locate" onClick={() => pick()}><Icon name="locate" />
          {t(position ? "guide.change" : "guide.locate")}</button>
        <small>{t("guide.note")}</small>
      </div>
      <dialog ref={picker} className="guide-picker" aria-label={t("guide.locate")} onCancel={e => e.stopPropagation()}>
        <header><strong>{t(choice ? "guide.confirm" : "guide.see")}</strong>
          <button type="button" onClick={() => picker.current.close()} aria-label={t("guide.close")}><Icon name="close" /></button>
        </header>
        {choice ? <>
          <p>{t("guide."+choice)} · {t("guide.direction")}</p>
          {Object.keys(sides).filter(direction => locate(approach,direction,choice)).map(direction =>
            <button type="button" key={direction} onClick={() => confirm(choice,direction)}>{t("guide."+direction)}<Icon name="next" /></button>)}
          <button type="button" onClick={() => setChoice(null)}>{t("guide.back")}</button>
        </> : <>
          {Object.keys(landmarks).filter(k => steps.includes(landmarks[k].step)).map(k =>
            <button type="button" key={k} onClick={() => setChoice(k)}>{t("guide."+k)}<Icon name="next" /></button>)}
        </>}
        <button type="button" onClick={() => { show({ ...guide, overview:true, floor:null }); picker.current.close(); }}>
          {t("guide.overview")}</button>
        <small>{t("guide.manual")}</small>
      </dialog>
    </>}
  </dialog>;
}
