import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useLanguage } from "./i18n/LanguageProvider.jsx";
import TravelerPicker, { useTraveler } from "./TravelerPicker.jsx";
import { roomDescription } from "./nursingRooms.js";
import { stationElevators, stationLabel } from "./stationGuides.js";
import { planImage } from "./stationPlans.js";
import { exitFloors, lineColors, roomLandmark, roomReference, waypointsFor, waypointTitle } from "./stationWaypoints.js";
import { arrivalExits, arrivalLifts, roomFrame } from "./roomRoutes.js";
import { departureStart, transferChoices, transferGap, transferLines } from "./boardingRoutes.js";
import { usePlanReports, useRoomWalk, WalkControls, WalkCue, WalkDirection } from "./RoomWalk.jsx";
import "./stationPlan.css";

export function WaypointIcon() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.65" />
  </svg>;
}

function PlanMarker({place,restricted}) {
  if (place.type==="street") return "↕";
  if (place.type==="room") return <svg width="20" height="20" viewBox="0 0 24 24"
    fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2" aria-hidden="true">
    <circle cx="12" cy="13" r="9"/><path d="M12 4a2 2 0 1 1 2-2M8 12h.3M16 12h-.3M9.5 16Q12 18 14.5 16"/>
  </svg>;
  if (place.type==="platform") return place.line;
  return <>{place.exit || place.door}{restricted ? "!" : place.lift && <svg width="13" height="15" viewBox="0 0 14 16" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" fill="none" aria-hidden="true"><path d="M4 13V3M1 6l3-3 3 3M10 3v10m-3-3 3 3 3-3"/></svg>}</>;
}

// A dense interchange cannot display every pin without overlapping. Keep
// the numbers in sign order and scroll the chosen one into the visible row.
function ExitRail({places,current,choose,outage,pointName,liftExitsOnly}) {
  const {t}=useLanguage();
  const row=useRef(null);
  const exits=places.filter(p=>p.type==="exit" && (!liftExitsOnly || p.lift && !p.closureOnMap && !outage(p)));
  useLayoutEffect(()=>{
    const el=row.current;
    if (!el) return;
    const selected=el.querySelector('[aria-pressed="true"]');
    el.scrollLeft=selected ? selected.offsetLeft+(selected.offsetWidth-el.clientWidth)/2 : 0;
  },[current]);
  if (!exits.length) return null;
  return <div className="exit-rail" role="group" aria-label={t("plan.exits")}>
    <strong aria-hidden="true">{t("plan.exits")}</strong>
    <div ref={row}>
      {exits.map(p=>{
        const restricted=p.closureOnMap || outage(p);
        const name=pointName(p);
        return <button type="button" key={p.id} aria-pressed={p===current} title={name}
          aria-label={t("plan.viewExit",{name})} onClick={()=>choose(p.id)}
          className={restricted ? "restricted" : p.lift ? "with-lift" : undefined}>
          <span><PlanMarker place={p} restricted={restricted}/></span>
        </button>;
      })}
    </div>
  </div>;
}

function WaypointDetails({place,plan,places,line,toLine,floor,outage,gap}) {
  const {t,language}=useLanguage();
  if (place?.type==="street") return <strong>{t("arrival.street")}</strong>;
  if (plan.exitApproachOnly && place?.exit) return <strong>{t("guide.exit",place)} · 1F</strong>;
  if (place?.room) {
    const room=place.room;
    return <>
      <strong>{roomDescription(room,language)}</strong>
      <small>{room.mapOnly ? t("rooms.mapOnly") : [t(room.inside?"metro.inside":"metro.outside"),
        room.viaOffice && !room.location.includes("내부") && t("metro.office"),t("metro.tables",room)].filter(Boolean).join(" · ")}</small>
    </>;
  }
  if (place?.type==="exit" || place?.type==="between") return <>
    <strong>{t(place.type==="exit" ? "guide.exit" : place.near ? "diagram.nearPair" : "diagram.between",place)}</strong>
    {place.closureOnMap ? <p className="guide-status outage">{t("plan.closure")}</p> :
      <p>{place.passage==="direction" ? t("plan.direction") :
        place.lift ? t("plan.exitLift",place.lift) : place.nearby ? waypointTitle(place.nearby,t) :
        place.viaLine ? t("plan.otherConcourseExit",place) :
        place.drawnLift ? t("plan.unlisted") : place.passage ? t("plan."+place.passage+"Exit") :
        t(place.escalator ? "plan.escalatorExit" : "plan.noLift")}</p>}
  </>;
  if (place?.type==="boarding") return <>
    <strong>{t("plan.platform",place)}</strong>
    <p>{t("guide.lift")} · {place.lift.levels}</p>
  </>;
  if (place?.type==="platform") return <>
    <strong>{waypointTitle(place,t)}</strong>
    <p>{t("plan.otherLevels")}</p>
  </>;
  if (floor) return <>
    <strong>{floor} · {plan.platforms.filter(p=>p.floor===floor).map(p=>t("line.title",p)).join(" · ") || t("plan.floorView")}</strong>
    <p>{t("plan.choose")}</p>
  </>;
  const source=plan.platforms.find(p=>p.line===line);
  const destination=plan.platforms.find(p=>p.line===toLine);
  const exits=places.filter(p=>p.exit && p.lift && !p.closureOnMap && !outage(p)).map(p=>p.exit);
  const between=places.find(p=>p.type==="between" && !outage(p));
  return <>
    <strong>{[source,destination].filter(Boolean).map(p=>t("plan.platform",p)).join(" → ") || t("plan.overview")}</strong>
    <p>{source && destination ? t(gap || "plan.transfer") : exits.length ? t("plan.exitList",{numbers:exits.join(", ")},exits.length) : t("plan.choose")}</p>
    {between && !destination && <small>{waypointTitle(between,t)}</small>}
  </>;
}

function previewNote(model,route,journey,place) {
  if (route?.origin) {
    if (model.id==="wangsimni") return "boarding.wangsimni";
    return route.mapOnly ? "boarding.mapTransfer" : "boarding.stayInside";
  }
  if (model.id==="oksu") return "plan.oksu";
  if (route?.board && route.entryUnknown) return "departure.entryUnknown";
  if (route?.board && route.mapOnly) return "rooms.mapOnly";
  if (model.exitApproachOnly && place?.exit) return "arrival.steps";
  if (place?.passage==="direction") return "arrival.directionOnly";
  if ((model.id==="express" && place?.exit==="4") || (model.id==="bulgwang" && place?.exit==="3"))
    return "arrival.inventoryLift";
  if (route?.reader) return "arrival.readerSource";
  if (route?.exit==="street" && route.lift.mapOnly) return "arrival.serviceUnknown";
  if (route?.exit && !route.board && (route.lift.mapOnly || route.transfer?.lift.mapOnly)) return "rooms.mapOnly";
  if (route?.exit && !route.gate && !route.reader) return "arrival.checkGate";
  if (!route) {
    if (place?.hall && exitFloors(place).length>2) return "plan.noStop";
    if (place?.hall && place.lift?.landings?.includes(place.hall)) return "plan.verifyStop";
    if (model.id==="hanam-city-hall") return "rooms.mapLevels";
    return model.landmarkOnly ? "rooms.diagram" : "plan.note";
  }
  if (!route.lift) {
    if (model.id==="ddp" && route.to==="B2") return "rooms.ddpGap";
    if (model.id==="express" && route.to==="B1") return "rooms.expressGap";
    return "rooms.partial";
  }
  if (route.lift.mapLevels) return "rooms.mapLevels";
  if (route.board) return "rooms.schematic";
  if (route.lift.mapOnly || route.lift.landings?.includes(route.to) ||
    route.transfer?.lift.landings?.includes(route.to)) return "rooms.mapStop";
  if (journey?.fromLine && ![journey.fromLine,journey.toLine].includes(route.lift.line)) return "rooms.otherLine";
  return model.landmarkOnly ? "rooms.illustration" : "rooms.schematic";
}

export default function StationPlanViewer({station,line,toLine,plan,room,close,ride,boarding,startPoint,overviewAtStart=false,liftExitsOnly=false,journey,facilities,fromHall}) {
  const {language,t}=useLanguage();
  const dialog=useRef(null), canvas=useRef(null), scene=useRef(null);
  const labels=useRef(new Map());
  const model=useMemo(()=>room && !plan?.rooms.some(([l])=>l===room.line)
    ? roomLandmark(room) : plan,[plan,room]);
  const {line:rail,id,door}=ride?.target?.outage ? {} : ride?.target || {};
  const places=useMemo(()=>waypointsFor(model,boarding || {line:rail,id,door}),[model,boarding,rail,id,door]);
  const [selected,setSelected]=useState(room ? "room-"+room.line : startPoint || "");
  const current=places.find(p=>p.id===selected);
  const [floor,setFloor]=useState(()=>overviewAtStart ? "" : current && !current.hall ? current.floor : "");
  const reference=useMemo(()=>{
    if (floor) return roomReference(model,current);
    const lift=current?.lift || current?.nearby?.lift || current?.drawnLift;
    if (current?.type==="exit" && lift && !current.closureOnMap) {
      return {id:"reference",type:"reference",kind:"lift",floor:current.nearby?.floor || (current.passage==="direction" ? lift.upper : current.floor),x:lift.x,z:lift.z};
    }
  },[model,current,floor]);
  const decks=exitFloors(current);
  const exitSlice=decks.length>2 || decks.length===1 ? t("plan.exitView") : decks.join(" / ");
  const [ready,setReady]=useState(false), [failed,setFailed]=useState(false);
  const [atRoom,setAtRoom]=useState(false);
  const [preview,setPreview]=useState(fromHall ? {fromHall:true,line} : null);
  const arrivalLine=journey?.fromLine || preview?.line || (!current?.exit ? current?.line : undefined);
  const reports=usePlanReports(model,facilities);
  const walk=useRoomWalk({model,place:!failed && (preview || (floor && current?.room)) ? current : undefined,
    fromHall:preview?.fromHall,arrivalLine,departure:preview?.departure,transferLine:preview?.transferLine,
    facilities:reports,journey,target:ride?.target,atRoom,scene,ready:ready && !failed});
  const {route,timeline,elapsed}=walk;
  const traveler=useTraveler();
  const riding=walk.step?.type==="lift";
  const rideLevels=riding && walk.step.floor+" → "+walk.step.to;
  const alternate=route && !route.lift && places.find(p=>p.room && p!==current);
  const walking=ready && route && (!walk.end || route.exit || route.board);
  const title=stationLabel(station,language,t);
  // At interchanges the exit lift may be registered to a different line.
  const image=!model.landmarkOnly && (planImage(station,route?.origin?.line || route?.board?.line ||
    route?.lift?.line || (preview && arrivalLine) ||
    current?.sourceLine || current?.line || current?.lift?.line || current?.nearby?.lift.line || line) ||
    planImage(station,model.platforms[0]?.line));
  const unavailable=useMemo(()=>reports?.length ? stationElevators(model.station,reports).records
    .filter(l=>l.facility?.operating===false) : [],[model.station,reports]);
  const outage=place=>{
    const p=place?.nearby || place;
    return !p?.room && (!!ride?.outage?.(p) ||
      unavailable.some(l=>l.line===p?.lift?.line && l.id===p.lift.id));
  };
  const streetLifts=places.filter(p=>p.hall && p.lift && !p.closureOnMap && !outage(p));
  const exits=places.filter(p=>p.hall && !streetLifts.includes(p));
  const nearby=current?.nearby && !outage(current) && current.nearby;
  const suggestLift=current?.hall && !current.passage && !streetLifts.includes(current) && !nearby && streetLifts.length>0;
  const pointName=p=>waypointTitle(p,t)+((p.lift || p.nearby) && outage(p)
    ? " · "+t(p.nearby ? "plan.nearbyOutage" : "elevator.outage") : "");
  const referenceLabel=reference && t(reference.kind!=="lift" ? "rooms."+reference.kind :
    outage(current) ? "elevator.outage" : current.drawnLift ? "plan.mapLift" : "guide.lift");
  const option=p=><option value={p.id} key={p.id}>{pointName(p)}</option>;
  const exitsForLine=arrivalExits(model,arrivalLine,journey?.previousStation);
  const destinations=places.filter(p=>p.exit && exitsForLine.includes(p.exit) && !p.closureOnMap && !outage(p));
  const destination=current?.exit ? destinations.find(p=>p===current) :
    current?.type==="between" ? destinations.find(p=>p.nearby===current) :
    destinations.find(p=>model.id==="seongsu" && p.exit==="4") || destinations[0];
  const otherPlatform=arrivalLine && current?.exit && !exitsForLine.includes(current.exit) &&
    model.platforms.find(p=>arrivalExits(model,p.line).includes(current.exit));
  const offerArrival=destination && !preview && !journey?.departure && !journey?.nextStation && !toLine &&
    !current?.room && (current || !floor);
  const matchesTrip=!journey?.departure || !destination || departureStart(model,
    arrivalLifts(model,destination,reports,arrivalLine),ride?.target,journey).choices.length>0;
  const offerDeparture=destination && matchesTrip && !preview && (!journey || journey.departure) && !toLine &&
    !current?.room && (current || !floor);
  const transferFrom=arrivalLine || line ||
    model.platforms.find(p=>transferLines(model,p.line))?.line;
  const transferTo=transferLines(model,transferFrom);
  const offerTransfer=!preview && !failed && (toLine || !journey) && !current?.room &&
    (!current || current.type==="platform" || current.type==="boarding") && !!transferTo &&
    (!toLine || (toLine===transferTo && transferChoices(model,transferFrom,toLine,reports,journey).length>0));
  const gap=transferGap(model,line,toLine,journey);
  const sheetLine=preview?.transferLine || (!preview && !current && !model.landmarkOnly && toLine);
  const otherImage=sheetLine && planImage(station,sheetLine);
  const canRide=!preview && ride && (!floor || current) && !current?.room && !current?.closureOnMap &&
    !outage(current) && ride.canPlay(current);
  useEffect(()=>{
    dialog.current.showModal();
    let cancelled=false;
    const fail=()=>{if (!cancelled) setFailed(true);};
    import("./stationPlanScene.js").then(({createPlanScene})=>{
      if (cancelled) return;
      scene.current=createPlanScene(canvas.current,{plan:model,labels:labels.current,fail});
      setReady(true);
    }).catch(fail);
    return ()=>{
      cancelled=true;
      scene.current?.dispose();
    };
  },[model]);
  useEffect(()=>{
    if (ready && !failed) scene.current.update({floor,focus:current,reference,places,route,traveler,
      frame:timeline && roomFrame(timeline,elapsed.current)});
  },[current,reference,floor,ready,failed,places,route,timeline,elapsed,traveler]);
  useLayoutEffect(()=>{
    if (ready && !failed && referenceLabel) scene.current.refreshReference(reference);
  },[ready,failed,referenceLabel,reference]);
  function choose(id) {
    setPreview(null);
    if (preview) walk.setDirection(undefined);
    if (current?.hall && current.id===id) {adjust("reset");return;}
    if (current?.id===id && route) {walk.seek(walk.last);return;}
    if (current?.id===id && current.room && !floor) return overview();
    const point=places.find(p=>p.id===id);
    setAtRoom(false);
    walk.setDirection(undefined);
    setSelected(id);
    setFloor(point?.hall ? "" : point?.floor || "");
  }
  function overview() {
    if (!current.room) return choose("");
    setAtRoom(!floor);
    setFloor(floor ? "" : current.floor);
  }
  function startTransfer(from,to) {
    choose("platform-"+from);
    setPreview({line:from,transferLine:to});
  }
  function adjust(key) { scene.current?.adjust(key); }
  function onKey(e) {
    const action={ ArrowLeft:"left", ArrowRight:"right", "+":1.25, "=":1.25, "-":.8 }[e.key];
    if (action) { e.preventDefault(); adjust(action); }
  }
  return <dialog className="station-viewer plan-viewer" ref={dialog} onCancel={close} aria-label={title}>
    <header>
      <strong>{title}</strong>
      <TravelerPicker compact onOpen={walk.pause}/>
      <button type="button" aria-label={t("guide.close")} onClick={close}>×</button>
    </header>
    <div className="plan-choice">
      {model.landmarkOnly ? <strong>{t(route?.lift ? "metro.room" : "rooms.landmark")} · {t("line.title",room)}</strong> : <>
        <WaypointIcon />
        <select aria-label={t("plan.choose")} value={selected} onChange={e=>choose(e.target.value)}>
          <option value="">{t("plan.overview")}</option>
          {places.filter(p=>!p.hall).map(option)}
          {streetLifts.length>0 && <optgroup label={t("plan.liftExits")}>{streetLifts.map(option)}</optgroup>}
          {exits.length>0 && <optgroup label={t("plan.exits")}>{exits.map(option)}</optgroup>}
        </select>
      </>}
    </div>
    <div className="guide-stage">
      <canvas ref={canvas} data-traveler={traveler} tabIndex={0} aria-label={t("guide.controls")} hidden={failed} onKeyDown={onKey} />
      {!ready && !failed && <span className="guide-loading" role="status">{t("guide.loading")}</span>}
      {failed ? <div className="plan-fallback">
        {image ? <img src={import.meta.env.BASE_URL+image} alt={t("plan.source")} /> :
          current?.room && <strong className="plan-room-sign"><PlanMarker place={current}/>{current.floor}</strong>}
        <span role="status">{t("plan.failed")}</span>
      </div> : <>
        {places.map(p=><button type="button" className={"plan-pin "+p.type+(p.closureOnMap || outage(p)?" restricted":"")} key={p.id}
          aria-pressed={p===current} aria-label={pointName(p)} hidden onClick={()=>choose(p.id)}
          ref={el=>{if (el) labels.current.set(p.id,el); else labels.current.delete(p.id);}}>
          <span style={p.type==="platform" ? {backgroundColor:lineColors[p.line]} : undefined}>
            <PlanMarker place={p} restricted={p.closureOnMap || outage(p)}/>
          </span>
        </button>)}
        {reference && <div className={"plan-pin reference"+(reference.kind==="lift" ? outage(current) ? " restricted" : " exit-lift" : "")} aria-hidden="true" hidden
          ref={el=>{if (el) labels.current.set("reference",el); else labels.current.delete("reference");}}>
          <span>{referenceLabel}</span>
        </div>}
        {route?.gate && <div className="plan-pin reference walk-lift" aria-hidden="true" hidden
          ref={el=>{if (el) labels.current.set("walk-gate",el); else labels.current.delete("walk-gate");}}>
          <span>{t(route.gate.floor===(route.board ? route.to : route.from) ? "arrival.gate" : "rooms.gates")}</span>
        </div>}
        {route?.lift && <div className="plan-pin reference walk-lift" aria-hidden="true" hidden
          ref={el=>{if (el) labels.current.set("walk-lift",el); else labels.current.delete("walk-lift");}}>
          <span>{t("guide.lift")}</span>
        </div>}
        {route?.reader && <div className="plan-pin reference walk-lift" aria-hidden="true" hidden
          ref={el=>{if (el) labels.current.set("walk-reader",el); else labels.current.delete("walk-reader");}}>
          <span>{t("arrival.reader")}</span>
        </div>}
        {!model.landmarkOnly && <div className="guide-floors">
          <select aria-label={t("plan.floor")} value={riding ? "ride" : walk.step?.floor || exitSlice || floor}
            onChange={e=>{setPreview(null);walk.setDirection(undefined);setSelected("");setFloor(e.target.value);}}>
            {riding && <option disabled value="ride">{rideLevels}</option>}
            {exitSlice && <option disabled value={exitSlice}>{exitSlice}</option>}
            <option value="">{t("plan.all")}</option>
            {[...model.floors].reverse().map(f=><option key={f}>{f}</option>)}
          </select>
        </div>}
        {model.landmarkOnly && route && <span className="guide-floors room-level">
          {riding ? rideLevels : walk.step.floor}
        </span>}
        <div className="guide-zoom">
          <button type="button" aria-label={t("guide.minus")} onClick={()=>adjust(.8)}>−</button>
          <button type="button" aria-label={t("guide.plus")} onClick={()=>adjust(1.25)}>+</button>
          <button type="button" aria-label={t("guide.reset")} onClick={()=>adjust("reset")}>↺</button>
        </div>
        {ready && route && <WalkControls walk={walk}/>}
        {current && !model.landmarkOnly && !route && !preview && <button className="plan-all" type="button" onClick={overview}>
          {t(current.room && !floor ? "rooms.refocus" : "guide.overview")}
        </button>}
      </>}
    </div>
    <div className={"guide-panel"+(route ? " room-walk-panel" : "")}>
      {!floor && !preview &&
        <ExitRail places={places} current={current} choose={choose} outage={outage} pointName={pointName}
          liftExitsOnly={liftExitsOnly}/>}
      {walking ? <WalkCue walk={walk} place={current}/> : <div role="status">
        <WaypointDetails place={current} plan={model} places={places} line={line} toLine={toLine} floor={floor} outage={outage} gap={gap}/>
        {(walk.blocked || (outage(current) && (current || !floor))) && <small className="guide-status outage">{t("guide.outage")}</small>}
      </div>}
      {walking && current.room?.mapOnly && <small className="room-caution">{t("rooms.mapOnly")}</small>}
      {otherPlatform && !preview && !journey?.departure && !toLine &&
        <small>{t(otherPlatform.line===arrivalLine ? "stationTrip.directionUnverified" : "arrival.otherPlatform",otherPlatform)}</small>}
      {preview && !route && !failed && !walk.blocked && <small>{t(!walk.choices.length ? "boarding.unverified" :
        preview.transferLine || preview.departure ? "boarding.choose" : "arrival.choose")}</small>}
      {!preview && ((toLine && !current && !offerTransfer) || !matchesTrip) && <small>{t("boarding.unverified")}</small>}
      {!preview && journey?.departure && !destination && !current?.room && <small>{t("boarding.noDeparture")}</small>}
      <div className="plan-actions">
        {offerArrival && !failed && !outage(destination) && <button type="button" onClick={()=>{
          choose(destination.id);
          setPreview({line:arrivalLine});
        }}>{t("arrival.start",{destination:destination.type==="street" ?
          t("arrival.street") : t("guide.exit",destination)})} ›</button>}
        {offerDeparture && !failed && <button type="button" onClick={()=>{
          choose(destination.id);
          setPreview({line:arrivalLine,departure:true});
        }}>{t("departure.start",{start:destination.type==="street" || destination.passage==="direction" ?
          t("arrival.street") : t(model.exitApproachOnly ? "departure.inside" : "guide.exit",destination)})} ›</button>}
        {offerTransfer && <button type="button" onClick={()=>startTransfer(transferFrom,transferTo)}>
          {t("boarding.transfer",{from:transferFrom,to:transferTo})} ›</button>}
        {preview?.transferLine && !journey && <button className="room-overview" type="button"
          onClick={()=>startTransfer(preview.transferLine,arrivalLine)}>{t("boarding.reverse")}</button>}
        <WalkDirection walk={walk} onChange={key=>{setAtRoom(false);if (preview?.fromHall) setPreview({line:arrivalLine});walk.setDirection(key);}}/>
        {preview ? <button type="button" className="room-overview" onClick={()=>{walk.setDirection(undefined);setPreview(null);}}>{t("plan.back")}</button> :
          route && !model.landmarkOnly && <button type="button" className="room-overview" onClick={overview}>{t("guide.overview")}</button>}
        {alternate && <button type="button" onClick={()=>choose(alternate.id)}>
          {t("rooms.alternate",alternate)}
        </button>}
        {!preview && suggestLift && <select className="exit-alternatives" aria-label={t("plan.liftExits")}
          value="" onChange={e=>choose(e.target.value)}>
          <option value="" disabled>{t("plan.findLift")}</option>
          {streetLifts.map(option)}
        </select>}
        {!preview && nearby && <button type="button" onClick={()=>choose(nearby.id)}>{t("plan.showLift")}</button>}
        {canRide && <button type="button" onClick={()=>ride.open(current)}>
          {t(ride.needsChoice?.(current) ? "diagram.choose" : "plan.ride")} <span aria-hidden="true">›</span>
        </button>}
        {image && <a target="_blank" rel="noreferrer" href={import.meta.env.BASE_URL+image}>{otherImage && otherImage!==image ?
          t("boarding.sheet",{line:arrivalLine || line}) : t("plan.source")}</a>}
        {otherImage && otherImage!==image && <a target="_blank" rel="noreferrer" href={import.meta.env.BASE_URL+otherImage}>
          {t("boarding.sheet",{line:sheetLine})}</a>}
      </div>
      <small>{t(previewNote(model,route,journey,current),current)}</small>
    </div>
  </dialog>;
}
