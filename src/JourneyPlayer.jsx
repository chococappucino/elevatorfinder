import { useEffect, useId, useRef } from "react";
import { useLanguage } from "./i18n/LanguageProvider.jsx";
import { stationLabel } from "./stationGuides.js";
import { lineLabel } from "./routeModel.js";
import { WalkCue } from "./RoomWalk.jsx";
import { useJourneyPlayback } from "./useJourneyPlayback.js";
import JourneyScene from "./JourneyScene.jsx";
import TravelerPicker, { useTraveler } from "./TravelerPicker.jsx";

function compact(name,language,t) {
  if (language==="en" && name==="동대문역사문화공원") return "DDP";
  const label=stationLabel(name,language,t);
  return language==="en" && name!=="서울" ? label.replace(/ Station$/,"") : label;
}

function titleOf(s,language,t) {
  const line=n=>lineLabel(n,language);
  if (s.kind==="ride") return [s.line ? line(s.line) : s.service || t("journey.ride"),
    compact(s.to,language,t)].join(" → ");
  const label=compact(s.station,language,t);
  if (s.kind==="transfer" && s.line && s.toLine) return label+" · "+line(s.line)+" → "+line(s.toLine);
  return t("journey."+s.kind)+" · "+label;
}

function RideCue({player,next}) {
  const {language,t}=useLanguage();
  const {section,step,index}=player;
  const station=name=>stationLabel(name,language,t).replace(/ Station$/,"");
  const line=section.line ? lineLabel(section.line,language) : section.service || t("journey.ride");
  const alighting=step.type==="alight";
  const nearEnd=index>=section.stops.length-2;
  const sign=next.alightSign;
  const title=alighting ? t("journey.leave",{station:station(section.to)}) :
    !section.complete ? t("journey.to",{line,station:station(section.to)}) :
    index ? t("journey.nextStop",{station:station(step.to)}) :
    t("journey.board",{line,station:station(step.to)});
  const hint=alighting ? next.issue ? t(next.issue==="journey.outage" ? "journey.blocked" : "journey.gap") :
    next.kind==="transfer" ? t("journey.change",{line:lineLabel(next.toLine,language)}) :
    next.streetNotice ? t(next.streetNotice) :
    t("journey.exitAt",{exit:next.exit==="street" ? t("arrival.street") : t("guide.exit",next)}) :
    nearEnd && sign ? t("journey.alightDoor",{station:station(section.to),door:t("guide.boardAt",sign)}) :
    !section.complete ? t("journey.unknownStops") :
    nearEnd && index ? t("journey.leaveHere") : t("journey.leave",{station:station(section.to)});
  return <div role="status"><strong>{title}</strong><small>{hint}</small></div>;
}

function GapCue({section,choose}) {
  const {t}=useLanguage();
  const outage=section.issue==="journey.outage";
  const alternatives=section.options?.filter(o=>!o.blocked && o.exit!==section.exit);
  return <div className="journey-gap-cue" role="alert">
    <strong>{t(outage ? "journey.blocked" : "journey.gap")}</strong>
    <p>{t(section.issue)}</p>
    {alternatives?.length ? <>
      <small>{t("journey.other")}</small>
      <div>{alternatives.map(o=><button type="button" key={o.exit}
        onClick={()=>choose(section.kind,o.exit)}>{t("guide.exit",o)}</button>)}</div>
    </> : <small>{t("journey.check")}</small>}
  </div>;
}

function Playback({player}) {
  const {t}=useLanguage();
  const {part,index,playing,end,move,toggle,jump,section,speed,setSpeed}=player;
  const gap=!!section.issue;
  const action=end ? "guide.replay" : gap ? "journey.continue" : playing ? "guide.pause" : "guide.play";
  return <div className="journey-transport">
    <button type="button" aria-label={t("journey.restart")} title={t("journey.restart")} onClick={()=>jump(0,0,true)}>
      <svg width="19" height="19" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M2 2v6h6M2 8a8 8 0 1 1 1 6"/>
      </svg>
    </button>
    <button type="button" aria-label={t("guide.previous")} title={t("guide.previous")}
      disabled={!part && !index} onClick={()=>move(-1)}>
      <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true"><path d="M2 3h2v12H2zM16 3v12L6 9z"/></svg>
    </button>
    <button className={"journey-play"+(gap ? " journey-skip" : "")} type="button" onClick={toggle}>
      {!gap && <svg width="17" height="17" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true">
        <path d={playing && !end ? "M4 2h3.5v14H4zM10.5 2H14v14h-3.5z" : "M4 2v14L16 9z"}/>
      </svg>}
      {t(action)}
    </button>
    {!gap && <button type="button" aria-label={t("guide.next")} title={t("guide.next")}
      disabled={end} onClick={()=>move(1)}>
      <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true"><path d="M14 3h2v12h-2zM2 3v12l10-6z"/></svg>
    </button>}
    {!gap && <select aria-label={t("journey.speed")} value={speed} onChange={event=>setSpeed(Number(event.target.value))}>
      {[.5,1,2,4].map(n=><option value={n} key={n}>{n}×</option>)}
    </select>}
  </div>;
}

function Status({section,busy,refresh,reports,online}) {
  const {t}=useLanguage();
  const statusId=useId();
  const {maps,station,kind,issue}=section;
  if (kind==="ride") return <small>{t("journey.schematic")}</small>;
  const status=busy ? "journey.checking" : reports[station]?.unavailable ? "journey.checkFailed" :
    issue==="journey.outage" ? "journey.blocked" : section.confirmed ? "journey.working" : "journey.unknown";
  return <>
    {section.notes?.map(note=><small className="journey-caution" key={note}>{t(note)}</small>)}
    <div className="journey-meta">
      {online && (!issue || issue==="journey.outage") && <button type="button" className="journey-refresh"
        aria-label={t("journey.refresh")} aria-describedby={statusId} title={t("journey.refresh")} disabled={busy} onClick={refresh}>
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M2 2v6h6M18 18v-6h-6M2 8a8 8 0 0 1 14-3M18 12a8 8 0 0 1-14 3"/>
        </svg>
        <span id={statusId} role="status">{t(status)}</span>
      </button>}
      {maps.map((url,i)=><a key={url} target="_blank" rel="noreferrer" href={import.meta.env.BASE_URL+url}>
        {maps.length>1 ? t("boarding.sheet",{line:i ? section.toLine : section.line}) : t("plan.source")}
      </a>)}
    </div>
  </>;
}

export default function JourneyPlayer({sections,close,choose,busy,refresh,reports,online}) {
  const dialog=useRef(null);
  const {language,t}=useLanguage();
  const traveler=useTraveler();
  const player=useJourneyPlayback(sections,traveler);
  const {part,index,section,step,end,jump}=player;
  const next=sections[part+1];
  const alighting=sections[part+2];
  const alightDoor=section.route?.board && alighting?.alightSign && t("journey.alightDoor",{
    station:compact(alighting.station,language,t),door:t("guide.boardAt",alighting.alightSign),
  });
  const trip=compact(sections[0].station,language,t)+" → "+compact(sections.at(-1).station,language,t);
  const sectionLabels=sections.map(s=>titleOf(s,language,t)+(s.issue ?
    " · "+t(s.issue==="journey.outage" ? "journey.blocked" : "journey.gap") : ""));
  const upcoming=sections.slice(part+1).find(s=>s.issue==="journey.outage");
  useEffect(()=>{
    const element=dialog.current;
    element.showModal();
    return ()=>element.close();
  },[]);
  useEffect(()=>{
    dialog.current.querySelector(".journey-details").scrollTop=0;
  },[player.key]);
  function dismiss(event) {
    event.preventDefault();
    // Remove modal inertness before returning focus to the launcher.
    dialog.current.close();
    close();
  }
  return <dialog ref={dialog} className="station-viewer plan-viewer journey-viewer" onCancel={dismiss}
    aria-label={t("journey.title")+" · "+trip}>
    <header>
      <strong>{trip}</strong>
      <TravelerPicker compact onOpen={player.pause}/>
      <button type="button" aria-label={t("guide.close")} onClick={dismiss}>×</button>
    </header>
    <div className="journey-navigation">
      <span role="progressbar" aria-label={t("journey.title")} aria-valuemin={1} aria-valuemax={sections.length}
        aria-valuenow={part+1} aria-valuetext={t("journey.progress",{n:part+1,total:sections.length})}>
        {part+1} / {sections.length}
      </span>
      <label className="journey-section">
        <span aria-hidden="true">{sectionLabels[part]}</span>
        <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="m3 6 5 5 5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
        <select aria-label={t("journey.choose")} value={part} onChange={event=>jump(Number(event.target.value))}>
          {sectionLabels.map((label,i)=><option key={i} value={i}>{label}</option>)}
        </select>
      </label>
      <div className="journey-progress" aria-hidden="true">
        {sections.map((s,i)=><span key={i} className={s.issue ? "issue" : i<part ? "past" : ""}>
          {i===part && !s.issue && <i key={player.key} ref={player.progress}/>}
        </span>)}
      </div>
    </div>
    <JourneyScene player={player} key={player.key}/>
    <div className="journey-details">
      <div className="journey-cue">
        {step && <div className="journey-step">{end ? t("journey.final") :
          t("journey.step",{n:index+1,total:section.timeline.steps.length})}
          {section.kind!=="ride" && " · "+t("journey."+section.kind)}</div>}
        {section.issue ? <GapCue section={section} choose={choose}/> :
          section.kind==="ride" ? <RideCue player={player} next={next}/> :
            <WalkCue walk={{route:section.route,step,end:step.type==="arrived"}} place={section.place}
              alightDoor={alightDoor} hideSkip/>}
      </div>
      <Playback player={player}/>
      {!online && <small role="alert" className="journey-caution">{t("journey.offline")}</small>}
      {upcoming && (section.issue || upcoming!==next) && <small role="alert" className="journey-caution">
        {t("journey.outageAt",{station:stationLabel(upcoming.station,language,t)})}
      </small>}
      {next && !section.issue && <small className="journey-next">
        {t("journey.upNext",{section:titleOf(next,language,t)})}
        {next.issue && " · "+t(next.issue==="journey.outage" ? "journey.blocked" : "journey.gap")}
      </small>}
      <Status section={section} busy={busy} refresh={refresh} reports={reports} online={online}/>
    </div>
  </dialog>;
}
