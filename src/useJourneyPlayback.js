import { useCallback, useEffect, useRef, useState } from "react";
import { roomFrame } from "./roomRoutes.js";

function motionAllowed() {
  return !document.hidden && !matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// Keep one clock for the entire trip, including the dwell at the end of
// each station. A missing section is a hard stop even during autoplay.
export function useJourneyPlayback(sections,traveler) {
  const [cursor,setCursor]=useState({part:0,index:0});
  const [playing,setPlaying]=useState(()=>!sections[0].issue && motionAllowed());
  const [speed,setSpeed]=useState(1);
  const [loaded,setLoaded]=useState(null);
  const [failed,setFailed]=useState(false);
  const elapsed=useRef(0),scene=useRef(null),progress=useRef(null),marker=useRef(null);
  const {part}=cursor;
  const section=sections[part];
  const {timeline,issue}=section;
  const lastPart=part===sections.length-1;
  const last=(timeline?.steps.length || 1)-1;
  const index=Math.min(last,cursor.index);
  const step=timeline?.steps[index];
  const end=lastPart && index===last;
  const key=[part,section.exit,issue,traveler].join("|");
  const ready=!!issue || loaded===key;

  const attach=useCallback((id,renderer)=>{
    scene.current=renderer;
    setLoaded(id);
    setFailed(!renderer);
  },[]);

  useEffect(()=>{
    const motion=matchMedia("(prefers-reduced-motion: reduce)");
    function pause() { if (motion.matches || document.hidden) setPlaying(false); }
    document.addEventListener("visibilitychange",pause);
    motion.addEventListener("change",pause);
    return ()=>{
      document.removeEventListener("visibilitychange",pause);
      motion.removeEventListener("change",pause);
    };
  },[]);

  function jump(to,i=0,play=false) {
    const target=sections[to];
    if (!target) return;
    elapsed.current=target.timeline?.steps[i]?.start || 0;
    if (to!==part) setLoaded(null);
    setCursor({part:to,index:i});
    setPlaying(play && !target.issue && !document.hidden);
  }

  useEffect(()=>{
    if (issue) {
      elapsed.current=0;
      setLoaded(null);
      setPlaying(false);
      if (cursor.index) setCursor({part,index:0});
      return;
    }
    if (!ready) return;
    let id,previous,shown=index;
    function tick(now) {
      const delta=previous==null ? 0 : Math.min(100,now-previous)*speed;
      previous=now;
      const duration=timeline.duration;
      elapsed.current+=delta;
      const ms=elapsed.current;
      const frame=roomFrame(timeline,ms);
      let trainProgress;
      if (scene.current) {
        try { trainProgress=scene.current.drawWalk(frame); }
        catch { attach(key,null); }
      }
      if (progress.current) progress.current.style.transform="scaleX("+Math.min(1,ms/duration)+")";
      if (marker.current) {
        const position=trainProgress ?? Math.min(1,(frame.index+frame.progress)/last);
        marker.current.style.left=100*position+"%";
      }
      if (frame.index!==shown) {
        shown=frame.index;
        setCursor({part,index:shown});
      }
      if (ms>=duration && lastPart) setPlaying(false);
      else if (ms>=duration+3000) jump(part+1,0,true);
      else if (playing) id=requestAnimationFrame(tick);
    }
    id=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(id);
  },[sections,cursor,playing,ready,key,speed]);

  function move(delta) {
    if (delta<0 && index===0) jump(part-1,(sections[part-1]?.timeline?.steps.length || 1)-1);
    else if (delta>0 && index===last) jump(part+1);
    else jump(part,index+delta);
  }
  function toggle() {
    if (end) jump(0,0,true);
    else if (issue) jump(part+1,0,true);
    else setPlaying(p=>!p);
  }
  return {part,index,step,section,playing,speed,setSpeed,jump,move,toggle,end,ready,pause:()=>setPlaying(false),
    key,traveler,elapsed,scene,progress,marker,attach,failed:ready && !issue && failed,
  };
}
