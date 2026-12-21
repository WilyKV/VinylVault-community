import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Disc3 } from 'lucide-react';
import type { VinylRecord } from '@/shared/types/vinyl';
import { DiscogsCredit } from '@/shared/ui/DiscogsCredit';
import './VinylDial.css';

function initial(value: string) {
  const c = value.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/^Œ/, 'O').replace(/^Æ/, 'A').charAt(0);
  return /^[A-Z]$/.test(c) ? c : '#';
}

function Sleeve({ record }: {record: VinylRecord}) {
  const [failed, setFailed] = useState('');
  return <span className="vd-sleeve">
    {record.coverUrl && failed !== record.coverUrl
      ? <img src={record.coverUrl} draggable={false} alt="" onError={() => setFailed(record.coverUrl || '')} />
      : <span className="vd-art" style={{ backgroundColor: 'hsl(' + (record.id * 137 % 360) + ' 42% 33%)' }}>
          <Disc3 size="36%" /><strong>{record.title}</strong><small>{record.artist}</small>
        </span>}
  </span>;
}

interface Props {
  records: VinylRecord[];
  sort: string;
  onView: (record: VinylRecord) => void;
}

export default function VinylDial({records, sort, onView}: Props) {
  const [cursor, setCursor] = useState(0);
  const surface = useRef<HTMLDivElement>(null);
  const wheelLock = useRef(0);
  const drag = useRef<{x: number; y: number; moved: boolean} | null>(null);
  const last = records.length - 1;
  const index = Math.min(cursor, last);
  const active = records[index];
  const field = sort === 'artist' ? 'artist' : sort === 'genre' ? 'genre' : 'title';
  const letters = useMemo(() => {
    const first = new Map<string, number>();
    records.forEach((v, i) => {
      const key = initial(v[field] || '');
      if (!first.has(key)) first.set(key, i);
    });
    return first;
  }, [records, field]);

  useEffect(() => {
    const el = surface.current;
    if (!el || last < 1) return;
    let sum = 0, lastTime = 0;
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) return;
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (!delta || (delta < 0 && !index) || (delta > 0 && index === last)) return;
      e.preventDefault();
      const now = performance.now();
      if (now < wheelLock.current) return;
      if (now - lastTime > 180 || sum * delta < 0) sum = 0;
      lastTime = now;
      sum += delta * (e.deltaMode ? 30 : 1);
      if (Math.abs(sum) >= 38) {
        setCursor(index + Math.sign(sum));
        sum = 0;
        wheelLock.current = now + 110;
      }
    };
    el.addEventListener('wheel', wheel, {passive:false});
    return () => el.removeEventListener('wheel', wheel);
  }, [index, last]);

  if (!active) return null;
  const move = (offset: number) => setCursor(i => Math.max(0, Math.min(last, Math.min(last, i) + offset)));
  const letter = initial(active[field] || '');
  return <section className="vd" aria-label="Molette des vinyles" aria-roledescription="carrousel"
    onKeyDown={e => {
      if (e.altKey || e.metaKey || e.ctrlKey) return;
      switch (e.key) {
        case 'ArrowLeft': move(-1); break;
        case 'ArrowRight': move(1); break;
        case 'Home': setCursor(0); break;
        case 'End': setCursor(last); break;
        default: return;
      }
      e.preventDefault();
    }}>
    <div className="vd-top"><span><i /> VINYLVAULT</span><span>{String(index+1).padStart(2,'0')} / {records.length}</span></div>
    <div className="vd-stage" ref={surface} role="group" aria-label="Faire défiler avec la souris, par glissement ou avec les flèches"
      onPointerDown={e=>{
        if (!e.isPrimary || e.button !== 0) return;
        drag.current = {x:e.clientX, y:e.clientY, moved:false};
      }}
      onPointerMove={e=>{
        const d = drag.current;
        if (!d || !e.isPrimary || !e.buttons) return;
        const dx = d.x - e.clientX;
        if (Math.abs(dx) < 12 || (!d.moved && Math.abs(e.clientY-d.y)>Math.abs(dx))) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        d.moved=true;
        if (Math.abs(dx) >= Math.min(75, e.currentTarget.clientWidth * .12)) {
          move(Math.sign(dx)); d.x=e.clientX;
        }
      }}
      onPointerCancel={()=>{drag.current=null}}
      onClickCapture={e=>{if(e.detail && drag.current?.moved) e.stopPropagation(); drag.current=null}}>
      <svg className="vd-arc" viewBox="0 0 1000 460" aria-hidden="true">
        <path d="M-50 355 Q500 -210 1050 355" stroke="#fdba74" strokeOpacity=".35" fill="none" />
        <path d="M-50 374 Q500 -191 1050 374" stroke="#fed7aa" strokeOpacity=".55" strokeDasharray="1 9" strokeWidth="10" fill="none"/>
      </svg>
      {records.slice(Math.max(0,index-3),index+4).map((v,n)=>{
        const offset=n-Math.min(index,3);
        const a=Math.abs(offset);
        return <button type="button" className="vd-slot" key={v.id} tabIndex={offset ? -1 : 0}
          aria-label={(offset ? 'Sélectionner ' : 'Ouvrir ') + v.title + ' - ' + v.artist}
          onClick={()=>offset ? move(offset) : onView(v)}
          style={{zIndex:5-a,opacity:a ? 1-a*.2 : 1,
            transform:'translate(-50%,-50%) rotate('+offset*16+'deg) translateY(-245%) rotateY('+offset*-9+'deg) scale('+(a ? .86-a*.055 : 1)+')'}}>
          <span className="vd-disc" aria-hidden="true" />
          <Sleeve record={v}/>
        </button>
      })}
    </div>
    <div className="vd-controls">
      <button type="button" disabled={!index} aria-label="Vinyle précédent" onClick={()=>move(-1)}><ChevronLeft/></button>
      <button type="button" onClick={()=>onView(active)} aria-live="polite">
        <strong>{active.title}</strong><span>{active.artist}{active.year ? ' · '+active.year : ''}</span>
      </button>
      <button type="button" disabled={index===last} aria-label="Vinyle suivant" onClick={()=>move(1)}><ChevronRight/></button>
    </div>
    <DiscogsCredit releaseId={active.discogsId} />
    <div className="vd-marker" aria-hidden="true">{letter}</div>
    <div className="vd-index" role="group" aria-label={'Première lettre du '+(field==='artist' ? 'nom de l’artiste' : field==='genre' ? 'genre' : 'titre')}>
      {Array.from('#ABCDEFGHIJKLMNOPQRSTUVWXYZ').map(c=><button type="button" key={c}
        disabled={!letters.has(c)} aria-pressed={c===letter} onClick={()=>setCursor(letters.get(c) ?? 0)}>{c}</button>)}
    </div>
    <p>Glisse ou utilise les flèches · Clique sur la pochette pour l’ouvrir</p>
  </section>;
}
