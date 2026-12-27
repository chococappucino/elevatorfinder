import { useEffect, useRef } from "react";
import { useLanguage } from "./i18n/LanguageProvider.jsx";
import { stationLabel } from "./stationGuides.js";
import { lineLabel } from "./routeModel.js";
import { lineColors } from "./stationWaypoints.js";
import { roomFrame } from "./roomRoutes.js";

function RailDiagram({section,marker}) {
  const {t,language}=useLanguage();
  const {stops}=section;
  return <div className="journey-rail" aria-hidden="true">
    <div className="journey-track">
      {stops.map((_,i)=><i key={i} style={{left:(100*i/(stops.length-1))+"%"}}/>)}
      <b ref={marker}/>
    </div>
    <div><span>{stationLabel(section.from,language,t)}</span>
      <span>{stationLabel(section.to,language,t)}</span></div>
  </div>;
}

// If the device has no WebGL context, keep the same stop sequence and
// highlight the stop being approached. Long rides only show nearby stops.
function StopList({section,index}) {
  const {t,language}=useLanguage();
  const stops=section.stops;
  const current=Math.min(index+1,stops.length-1);
  const start=Math.max(0,Math.min(stops.length-3,current-1));
  return <ol className="journey-stop-list">
    {stops.slice(start,start+3).map((name,i)=><li key={i} aria-current={start+i===current ? "step" : undefined}>
      {stationLabel(name,language,t)}
    </li>)}
  </ol>;
}

export default function JourneyScene({player}) {
  const {t,language}=useLanguage();
  const {section,step,key,elapsed,scene,attach,ready,failed}=player;
  const {route,place,plan,timeline,issue,line,maps}=section;
  const train=section.kind==="ride";
  const canvas=useRef(null),labels=useRef(new Map());
  useEffect(()=>{
    if (issue) return;
    let cancelled=false,renderer;
    const fail=()=>{if (!cancelled) attach(key,null);};
    async function load() {
      const module=await (train ? import("./journeyTrainScene.js") : import("./stationPlanScene.js"));
      if (cancelled) return;
      const frame=roomFrame(timeline,elapsed.current);
      if (train) {
        renderer=module.createTrainScene(canvas.current,{section,fail});
        renderer.drawWalk(frame);
      } else {
        renderer=module.createPlanScene(canvas.current,{plan,labels:labels.current,fail});
        renderer.update({focus:place,route,frame});
      }
      attach(key,renderer);
    }
    load().catch(fail);
    return ()=>{
      cancelled=true;
      renderer?.dispose();
      scene.current=null;
    };
    // Service updates can affect warnings without changing this path.
    // The key tracks section, exit, availability and traveler, preserving the clock.
  },[key]);
  const pin=(id,text,type="reference",color)=><div aria-hidden="true" className={"plan-pin "+type}
    hidden ref={el=>{if (el) labels.current.set(id,el);else labels.current.delete(id);}}>
    <span style={color ? {backgroundColor:color} : undefined}>{text}</span>
  </div>;
  const adjust=action=>scene.current?.adjust?.(action);
  const onKey=e=>{
    const action={ArrowLeft:"left",ArrowRight:"right","+":1.25,"=":1.25,"-":.8}[e.key];
    if (action) {e.preventDefault();adjust(action);}
  };
  const color=lineColors[line] || "#176d53";
  if (issue) return <div className="guide-stage journey-gap">
    {maps.length ? <img src={import.meta.env.BASE_URL+maps[0]} alt={t("plan.source")}/> :
      <strong>{stationLabel(section.station,language,t)}</strong>}
  </div>;
  return <div className={"guide-stage journey-scene"+(train ? " train" : "")} style={{"--rail-color":color}}>
    <canvas ref={canvas} data-traveler={player.traveler} hidden={failed} tabIndex={train ? undefined : 0}
      aria-label={t(train ? "journey.schematic" : "guide.controls")} onKeyDown={train ? undefined : onKey}/>
    {!ready && <span className="guide-loading" role="status">{t("guide.loading")}</span>}
    {failed && <div className={"plan-fallback"+(train ? " journey-stops" : "")}>
      {maps?.length>0 && <img src={import.meta.env.BASE_URL+maps[0]} alt={t("plan.source")}/>}
      {train && <StopList section={section} index={player.index}/>}
      <span role="status">{t("plan.failed")}</span>
    </div>}
    {train ? <>
      <strong className="journey-floor">{line ? lineLabel(line,language) : section.service || t("journey.ride")}</strong>
      <RailDiagram section={section} marker={player.marker}/>
    </> : !failed && <>
      <strong className="journey-floor">{step.type==="lift" ? step.floor+" → "+step.to : step.floor}</strong>
      {pin("walk-lift",t("guide.lift"))}
      {route.gate && pin("walk-gate",t(route.gate.floor===(route.board ? route.to : route.from) ? "arrival.gate" : "rooms.gates"))}
      {route.reader && pin("walk-reader",t("arrival.reader"))}
      {route.board ? pin("platform-"+route.board.line,route.board.line,"platform",lineColors[route.board.line]) :
        pin(place.id,place.exit==="street" ? "↕" : place.exit,"exit")}
      <div className="guide-zoom">
        <button type="button" aria-label={t("guide.minus")} onClick={()=>adjust(.8)}>−</button>
        <button type="button" aria-label={t("guide.plus")} onClick={()=>adjust(1.25)}>+</button>
        <button type="button" aria-label={t("guide.reset")} onClick={()=>adjust("reset")}>↺</button>
      </div>
    </>}
  </div>;
}
