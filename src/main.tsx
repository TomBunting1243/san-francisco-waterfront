import {useCallback,useRef,useState} from 'react';
import type {Ride} from '../app/ride-playback';
import CustomConditions from './CustomConditions';
import {loadConditions,saveConditions,type Conditions} from './conditions.ts';
import {createRoot} from 'react-dom/client';
import CityWorld from '../app/CityWorld';
import {currentOpening} from '../app/cinematic-player';

const darkMode = window.matchMedia('(prefers-color-scheme: dark)');
function updatePalette() {
  document.documentElement.dataset.palette = darkMode.matches ? 'ink' : 'paper';
  window.dispatchEvent(new Event('portfolio-palette-change'));
}
updatePalette();
darkMode.addEventListener('change', updatePalette);

const lines=[
  'The next ferry is almost here.',
  'Keep an eye out for the fireboat.',
  'A good day for a walk along the water.',
  'Meet you under the clock tower.',
  'Nothing quite like the Bay.',
];

function StandaloneCity(){
  const [conditions,setConditions]=useState(loadConditions);
  const [ride,setRide]=useState<Ride|null>(null);
  const [walking,setWalking]=useState(false);
  const customButton=useRef<HTMLButtonElement>(null);
  const endRide=useCallback(()=>{
    setRide(null);setWalking(false);
    customButton.current?.focus({preventScroll:true});
  },[]);
  function apply(value:Conditions){setConditions(value);saveConditions(value);}
  return <main>
    <CityWorld cinematic={currentOpening} conditions={conditions} passerbyLines={lines} walking={walking} ride={ride} onRideEnd={endRide}
      overlay={<CustomConditions value={conditions} change={apply} walking={walking} startWalk={()=>{setRide(null);setWalking(true);}} ride={ride} customButton={customButton}
        changeRate={rate=>setRide(current=>current&&{...current,rate})}
        startRide={mode=>{setWalking(false);setRide({mode,paused:false,rate:1});}} toggleRide={()=>setRide(current=>current&&{...current,paused:!current.paused})} endRide={endRide}/>}
      fallback={<p className="standalone-fallback" role="status">The interactive city needs a browser with WebGL. You can still enjoy this view of the waterfront.</p>}/>
    <footer className="standalone-credit">
      Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>
      {' · '}<a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noreferrer">ODbL</a>
      {' · '}<a href="https://www.mapzen.com/data/elevation/" target="_blank" rel="noreferrer">Mapzen terrain</a>
      {' · '}<a href="https://tidesandcurrents.noaa.gov/ports/index.html?port=sf" target="_blank" rel="noreferrer">NOAA waterfront weather</a>
      {' · '}<a href="./changes.html">Release notes</a>
    </footer>
  </main>;
}

createRoot(document.getElementById('root')!).render(<StandaloneCity/>);
