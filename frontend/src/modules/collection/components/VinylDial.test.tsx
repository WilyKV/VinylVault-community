import { describe, it, expect, vi, afterEach } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { VinylRecord } from '@/shared/types/vinyl';
import VinylDial from './VinylDial';

afterEach(cleanup);
const records = ['1999','Discovery','Échos','Zulu'].map((title,id)=>({title, id, artist:'Artiste'} as VinylRecord));
describe('VinylDial',()=>{
  it('navigates by accent-insensitive initial, keys and wheel, and opens the active sleeve',()=>{
    const open=vi.fn();
    render(<VinylDial sort="title" records={records} onView={open}/>);
    fireEvent.click(screen.getByRole('button',{name:'E'}));
    fireEvent.click(screen.getByLabelText(/^Ouvrir Échos/));
    expect(open).toHaveBeenCalledWith(records[2]);
    fireEvent.keyDown(screen.getByLabelText(/^Ouvrir Échos/),{key:'ArrowLeft'});
    fireEvent.wheel(screen.getByLabelText(/^Ouvrir Discovery/),{deltaY:100});
    fireEvent.keyDown(screen.getByLabelText(/^Ouvrir Échos/),{key:'End'});
    expect(screen.getByLabelText('Vinyle suivant').hasAttribute('disabled')).toBe(true);
  });
  it('bounds the number of rendered sleeves even on a large collection',()=>{
    render(<VinylDial sort="artist" records={Array.from({length:5000},(_,id)=>({...records[1],id}))} onView={vi.fn()}/>);
    expect(screen.getAllByLabelText(/^(Sélectionner|Ouvrir) Discovery/).length).toBeLessThanOrEqual(7);
  });
});
