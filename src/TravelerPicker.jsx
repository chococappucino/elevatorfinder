import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useLanguage } from "./i18n/LanguageProvider.jsx";
import { chooseTraveler, chosenTraveler, subscribeTraveler, travelerTypes } from "./travelerChoice.js";
import "./traveler.css";

export function useTraveler() {
  return useSyncExternalStore(subscribeTraveler,chosenTraveler,chosenTraveler);
}

function Portrait({type}) {
  return <img alt="" width="112" height="112" src={import.meta.env.BASE_URL+"travelers/"+type+".webp"}/>;
}

function Choices({current,close}) {
  const {t}=useLanguage();
  const dialog=useRef(null);
  const title=useId(),help=useId();
  useEffect(()=>{
    const element=dialog.current;
    element.showModal();
    element.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
    return ()=>element.close();
  },[]);
  function dismiss(event) {
    // Escape closes this picker only, even inside the journey dialog.
    event.preventDefault();
    event.stopPropagation();
    dialog.current.close();
    close();
  }
  return createPortal(<dialog ref={dialog} className="traveler-choices"
    onCancel={dismiss} aria-labelledby={title} aria-describedby={help}>
    <div className="traveler-heading">
      <h2 id={title}>{t("traveler.choose")}</h2>
      <button type="button" aria-label={t("guide.close")} onClick={dismiss}>×</button>
    </div>
    <p id={help}>{t("traveler.note")}</p>
    <div className="traveler-options">
      {travelerTypes.map(type=><button type="button" key={type} aria-pressed={type===current}
        onClick={event=>{chooseTraveler(type);dismiss(event);}}>
        <Portrait type={type}/>
        {t("traveler."+type)}
        {type===current && <span aria-hidden="true">✓</span>}
      </button>)}
    </div>
  </dialog>,document.body);
}

export default function TravelerPicker({compact=false,onOpen}) {
  const {t}=useLanguage();
  const [open,setOpen]=useState(false);
  const trigger=useRef(null);
  const current=useTraveler();
  const selected=t("traveler."+current);
  const label=t("traveler.choose")+" · "+selected;
  function closePicker() {
    setOpen(false);
    // WebKit can open the dialog from a tap without focusing the trigger.
    // Return to this portrait, including when it lives inside a 3D viewer.
    trigger.current?.focus({preventScroll:true});
  }
  return <>
    <button ref={trigger} className={"traveler-picker"+(compact ? " compact" : "")} type="button"
      title={label} aria-label={label} aria-haspopup="dialog"
      onClick={()=>{onOpen?.();setOpen(true);}}>
      <Portrait type={current}/>
      {!compact && <span><small>{t("traveler.label")}</small>{selected}</span>}
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="m3 6 5 5 5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    </button>
    {open && <Choices current={current} close={closePicker}/>}
  </>;
}
