import { useEffect, useId, useMemo, useRef, useState } from "react";
import { findElevatorMovement } from "./api/routeApi.js";
import { useLanguage } from "./i18n/LanguageProvider.jsx";
import { stationLabel } from "./stationGuides.js";
import { buildJourney, refreshedTripData, updateReport } from "./journeyModel.js";
import JourneyPlayer from "./JourneyPlayer.jsx";
import TravelerPicker from "./TravelerPicker.jsx";
import "./journey.css";

// A transfer elevator can be filed under a different line. Refresh all lines
// at each modeled station while the preview is open, using the API cache
// interval. Apply each response independently and cancel on close or retry.
function useJourneyReports(trip,open) {
  const [reports,setReports]=useState({});
  const [busy,setBusy]=useState(false);
  const [request,setRequest]=useState(0);
  useEffect(()=>{
    if (!open) return;
    const stations=[...new Set(buildJourney(trip).filter(s=>s.plan && (!s.issue || s.issue==="journey.outage"))
      .map(s=>s.station))];
    let controller;
    function refresh() {
      if (document.hidden || !navigator.onLine || !stations.length) return;
      controller?.abort();
      controller=new AbortController();
      const {signal}=controller;
      setBusy(true);
      Promise.all(stations.map(async station=>{
        const result=await findElevatorMovement(station,"",signal).catch(()=>null);
        if (!signal.aborted) setReports(old=>({...old,[station]:updateReport(old[station],result)}));
      })).finally(()=>{if (!signal.aborted) setBusy(false);});
    }
    refresh();
    const interval=setInterval(refresh,300000);
    document.addEventListener("visibilitychange",refresh);
    window.addEventListener("online",refresh);
    return ()=>{
      controller?.abort();
      clearInterval(interval);
      document.removeEventListener("visibilitychange",refresh);
      window.removeEventListener("online",refresh);
    };
  },[trip,open,request]);
  return {reports,busy,refresh:()=>setRequest(n=>n+1)};
}

function Endpoint({section,choose}) {
  const {t,language}=useLanguage();
  const {kind,exit,options}=section;
  const label=t(kind==="departure" ? "journey.entrance" : "journey.exit");
  return <label className="journey-endpoint">
    <span>{label}</span>
    {options?.length ? <select value={exit || ""} aria-label={label+" · "+stationLabel(section.station,language,t)}
      onChange={event=>choose(kind,event.target.value)}>
      {!exit && <option value="" disabled>{t("journey.notMapped")}</option>}
      {options.map(o=><option key={o.exit} value={o.exit} disabled={o.blocked}>
        {o.exit==="street" ? t("arrival.street") : t("guide.exit",o)}
        {o.blocked && " · "+t("elevator.outage")}
      </option>)}
    </select> : <strong>{t("journey.notMapped")}</strong>}
  </label>;
}

export default function JourneyGuide({trip,online,onReports,busy:changingRoute}) {
  const {t,language}=useLanguage();
  const [open,setOpen]=useState(false);
  const launcher=useRef(null);
  const warningId=useId();
  const [selection,setSelection]=useState({});
  const {reports,busy,refresh}=useJourneyReports(trip,open && online);
  useEffect(()=>{
    if (Object.keys(reports).length) onReports(refreshedTripData(trip,reports));
  },[reports,trip,onReports]);
  const sections=useMemo(()=>buildJourney(trip,selection,reports),[trip,selection,reports]);
  const start=sections[0],end=sections.at(-1);
  const warnings=sections.filter(s=>s.issue || s.streetNotice);
  const choose=(kind,exit)=>setSelection(prev=>({...prev,[kind]:exit}));
  function launch() {
    // Warm both renderers while online so entering a tunnel mid-trip
    // doesn't leave the next section waiting for its first download.
    import("./journeyTrainScene.js").catch(()=>{});
    if (sections.some(s=>s.route)) import("./stationPlanScene.js").catch(()=>{});
    // Pin the chosen exits. Never silently send someone to a different
    // entrance or exit in response to a new service report.
    setSelection({departure:start.exit,arrival:end.exit});
    setOpen(true);
  }
  function close() {
    setOpen(false);
    launcher.current.focus({preventScroll:true});
  }
  return <>
    <div className="journey-launch">
      <div className="journey-endpoints">
        <Endpoint section={start} choose={choose}/>
        <svg viewBox="0 0 28 18" width="28" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M1 9h25m-7-7 7 7-7 7"/>
        </svg>
        <Endpoint section={end} choose={choose}/>
        <TravelerPicker/>
      </div>
      <button type="button" className="journey-open" aria-haspopup="dialog" ref={launcher} onClick={launch} disabled={changingRoute}
        aria-describedby={warnings.length ? warningId : undefined}>
        <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" fill="currentColor">
          <path d="M6 3.8Q6 2.5 7.5 3.3l13 7.7q1.4 1 0 2l-13 7.7Q6 21.5 6 20.2Z"/>
        </svg>
        {t("journey.open")}
      </button>
      {warnings.length>0 && <ul className="journey-warnings" id={warningId}>
        {warnings.map((s,i)=>{
          const station=stationLabel(s.station,language,t);
          const notice=s.issue ? t(s.issue==="journey.outage" ? "journey.outageAt" : "journey.gapAt",{station}) :
            station+" · "+t(s.streetNotice);
          return <li key={i}>{notice}</li>;
        })}
      </ul>}
    </div>
    {open && <JourneyPlayer sections={sections} close={close} online={online}
      choose={choose} busy={busy} refresh={refresh} reports={reports}/>}
  </>;
}
