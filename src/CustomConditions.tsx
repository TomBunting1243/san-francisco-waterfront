import {useEffect,useId,useRef,useState,type RefObject} from 'react';
import {sanFranciscoTime,timeMinutes,timeText,weatherLabels,type Conditions,type Weather} from './conditions.ts';

import {rideRates,type Ride,type RideRate} from '../app/ride-playback';

const rideNames={bridge:'Bay Bridge drive',streetcar:'F-line streetcar'} as const;
const viewKeys=[
  {id:'waterfront',label:'Waterfront'},
  {id:'streetcar',label:'Streetcar'},
  {id:'bridge',label:'Bridge'},
] as const;

type Props={
  value:Conditions;change:(value:Conditions)=>void;
  ride:Ride|null;startRide:(mode:Ride['mode'])=>void;toggleRide:()=>void;changeRate:(rate:RideRate)=>void;endRide:()=>void;
  customButton:RefObject<HTMLButtonElement|null>;
};

export default function CustomConditions({value,change,ride,startRide,toggleRide,changeRate,endRide,customButton}:Props){
  const [open,setOpen]=useState(false),[liveTime,setLiveTime]=useState(sanFranciscoTime);
  const anchor=useRef<HTMLDivElement>(null),pause=useRef<HTMLButtonElement>(null),liveSwitch=useRef<HTMLInputElement>(null),panel=useId();
  const mode=ride?.mode;
  useEffect(()=>{
    if(mode)pause.current?.focus({preventScroll:true});
  },[mode]);
  useEffect(()=>{
    if(!open&&!mode)return;
    function escape(event:KeyboardEvent){
      if(event.key!=='Escape'||event.isComposing)return;
      event.preventDefault();event.stopPropagation();
      if(event.repeat)return;
      if(open){setOpen(false);customButton.current?.focus({preventScroll:true});}
      else endRide();
    }
    document.addEventListener('keydown',escape,true);
    return()=>document.removeEventListener('keydown',escape,true);
  },[open,mode,endRide,customButton]);
  const live=value.minutes===undefined,custom=!live||value.weather!==undefined;
  useEffect(()=>{
    if(!open)return;
    function dismiss(e:PointerEvent){
      if(!anchor.current?.contains(e.target as Node))setOpen(false);
    }
    document.addEventListener('pointerdown',dismiss,true);
    return()=>document.removeEventListener('pointerdown',dismiss,true);
  },[open]);
  useEffect(()=>{
    if(!open||!live)return;
    const timer=window.setInterval(()=>setLiveTime(sanFranciscoTime()),1000);
    return()=>window.clearInterval(timer);
  },[open,live]);
  return <div className="standalone-custom" ref={anchor} onBlur={e=>{
    if(e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget))setOpen(false);
  }}>
    {ride&&<div className="standalone-ride-toolbar" role="group" aria-label={rideNames[ride.mode]+' controls'}>
      <button ref={pause} type="button" onClick={toggleRide} aria-label={ride.paused?'Resume ride':'Pause ride'}>
        {ride.paused?'Resume':'Pause'}
      </button>
      <label className="standalone-ride-speed">Speed
        <select value={ride.rate} onChange={e=>{
          const rate=rideRates.find(rate=>rate===Number(e.currentTarget.value));
          if(rate)changeRate(rate);
        }}>
          {rideRates.map(rate=><option key={rate} value={rate}>{rate}×</option>)}
        </select>
      </label>
      <button type="button" onClick={endRide} aria-label="Return to waterfront">Return</button>
    </div>}
    <button type="button" ref={customButton} className="standalone-custom-trigger" aria-expanded={open} aria-controls={panel}
      data-custom={custom} onClick={()=>{setLiveTime(sanFranciscoTime());setOpen(!open);}}>
      Custom <span className="standalone-caret" aria-hidden="true"/>
    </button>
    <div id={panel} className="standalone-custom-panel" hidden={!open} role="group" aria-label="Custom conditions">
      <div className="standalone-custom-view standalone-field">
        <span className="standalone-field-label" id={panel+'-view'}>View</span>
        <div className="standalone-view-keys" role="group" aria-labelledby={panel+'-view'}>
          {viewKeys.map(({id,label})=><button key={id} type="button" data-view-key={id}
            aria-pressed={id===(mode??'waterfront')} title={id==='waterfront'?label:rideNames[id]}
            onClick={()=>{
              setOpen(false);
              if(id===(mode??'waterfront'))customButton.current?.focus({preventScroll:true});
              else if(id==='waterfront')endRide();
              else startRide(id);
            }}>{label}</button>)}
        </div>
      </div>
      <div className="standalone-field"><div className="standalone-custom-time">
        <label htmlFor={panel+'-time'}>San Francisco time</label>
        <label className="standalone-custom-live">
          <input ref={liveSwitch} type="checkbox" aria-label="Use live San Francisco time" checked={live} onChange={e=>{
            setLiveTime(sanFranciscoTime());
            change({...value,minutes:e.target.checked?undefined:timeMinutes(sanFranciscoTime())});
          }}/> Live
        </label>
      </div>
      <input id={panel+'-time'} type="time" disabled={live} value={value.minutes===undefined?liveTime:timeText(value.minutes)}
        onChange={e=>{const minutes=timeMinutes(e.target.value);if(minutes!==undefined)change({...value,minutes});}}/></div>
      <div className="standalone-field"><label className="standalone-custom-weather" htmlFor={panel+'-weather'}>Weather</label>
      <div className="standalone-choice"><select id={panel+'-weather'} value={value.weather??''} onChange={e=>change({...value,weather:(e.target.value||undefined) as Weather|undefined})}>
        <option value="">Local weather</option>
        {Object.entries(weatherLabels).map(([id,label])=><option key={id} value={id}>{label}</option>)}
      </select><span className="standalone-caret" aria-hidden="true"/></div></div>
      <button className="standalone-custom-reset" type="button" disabled={!custom}
        onClick={()=>{setLiveTime(sanFranciscoTime());change({});liveSwitch.current?.focus();}}>Reset to live</button>
    </div>
  </div>;
}
