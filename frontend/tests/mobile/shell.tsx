import React from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter,Routes,Route} from 'react-router';
import {AppLayout} from '@/layouts/AppLayout';
import {VinylListView} from '@/modules/collection/pages/VinylListView';
import {StatsBoard} from '@/modules/dashboard/components/StatsBoard';
import '@/index.css';

const records=Array.from({length:10},(_,i)=>({id:i,title:'Édition spéciale très longue '+i,artist:'A'.repeat(65),tracks:[],status:'OWNED',coverUrl:'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg"/%3E'}));
createRoot(document.body.appendChild(document.createElement('div'))).render(
  <MemoryRouter><Routes><Route element={<AppLayout/>}><Route index element={<>
    <StatsBoard stats={{ownedCount:999,totalCount:999,wishlistCount:80,totalSpent:2000,totalListeningMinutes:1000}} isLoading={false}/>
    <VinylListView vinyls={records} showViewToggle onViewModeChange={()=>{}} emptyMessage="Vide"/>
    <div style={{height:1400}}/>
  </>}/></Route></Routes></MemoryRouter>
);
const errors:string[]=[];
let rounds=0;
const t=setInterval(()=>{
  if(!document.querySelector('.vd-stage') && ++rounds<100) return;
  clearInterval(t);
  const el=(q:string)=>document.querySelector(q) as HTMLElement;
  const check=(v:boolean,k:string)=>{if(!v)errors.push(k)};
  const bars=()=>{
    for(const q of ['header','nav']){
      const box=el(q).getBoundingClientRect();
      check(q==='header'?Math.abs(box.top)<1:Math.abs(box.bottom-innerHeight)<1,q);
      check(el(q).scrollWidth<=innerWidth,q+' overflow');
    }
    check(document.documentElement.scrollWidth<=innerWidth,'width');
  };
  bars();
  const r=el('.vd-slot[tabindex="0"]').getBoundingClientRect();
  check(r.width>100 && Math.abs(r.x+r.width/2-innerWidth/2)<10,'dial');
  scrollTo(0,350); bars();
  [...document.querySelectorAll('button')].find(b=>b.textContent==='Grille')?.click();
  setTimeout(()=>{
    bars();
    check(localStorage.getItem('vinylvault:view:'+innerWidth)==='grid','storage');
    check(!el('.vd-stage'),'grid');
    parent.postMessage({ok:!errors.length,layout:innerWidth+'px '+(errors.join(',')||'ok')+' '},location.origin);
  },300);
},80);
