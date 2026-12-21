import {it,expect,vi} from 'vitest';
import {act,renderHook} from '@testing-library/react';
import {useVinyls} from '@/modules/collection/hooks/useVinyls';
import {vinylApi} from '@/modules/collection/api/vinylApi';
import type {PaginatedResponse, VinylRecord} from '@/shared/types/vinyl';

vi.mock('@/modules/collection/api/vinylApi',()=>({vinylApi:{getAll:vi.fn(),update:vi.fn(),delete:vi.fn()}}));
it.each([50,500,5000])('loads %i records without silently truncating the library',async totalItems=>{
  vi.mocked(vinylApi.getAll).mockImplementation(async ({page=1,limit=20}={})=>({
    meta:{totalItems,currentPage:page,totalPages:Math.ceil(totalItems/limit),itemsPerPage:limit},
    data:Array.from({length:Math.min(limit,totalItems-(page-1)*limit)},(_,i)=>({id:(page-1)*limit+i+1} as import('@/shared/types/vinyl').VinylRecord))
  }));
  const {result}=renderHook(()=>useVinyls());
  await act(async()=>{await result.current.fetchVinyls()});
  expect(result.current.vinyls).toHaveLength(totalItems);
  expect(result.current.vinyls.at(-1)?.id).toBe(totalItems);
});

it('shows the first page while the next page is pending and preserves edits made before it arrives', async () => {
  const first = {id: 1, title: 'Avant'} as VinylRecord;
  const changed = {...first, title: 'Après'};
  const meta = {totalItems: 2, currentPage: 1, totalPages: 2, itemsPerPage: 1};
  let releasePage!: (response: PaginatedResponse<VinylRecord>) => void;
  const secondPage = new Promise<PaginatedResponse<VinylRecord>>(resolve => { releasePage = resolve; });
  vi.mocked(vinylApi.getAll)
    .mockResolvedValueOnce({data: [first], meta})
    .mockReturnValueOnce(secondPage);
  vi.mocked(vinylApi.update).mockResolvedValueOnce(changed);

  const {result} = renderHook(() => useVinyls());
  let complete!: Promise<void>;
  await act(async () => { complete = result.current.fetchVinyls(); });
  expect(result.current.vinyls).toEqual([first]);
  expect(result.current.isLoading).toBe(true);

  await act(async () => { await result.current.updateVinyl(1, {title: changed.title}); });
  await act(async () => {
    releasePage({data: [{id: 2} as VinylRecord], meta: {...meta, currentPage: 2}});
    await complete;
  });
  expect(result.current.vinyls[0]).toEqual(changed);
  expect(result.current.vinyls).toHaveLength(2);
  expect(result.current.isLoading).toBe(false);
});

it('restarts a pending load when a deletion shifts the remaining pages', async () => {
  const vinyls = [1, 2, 3].map(id => ({id} as VinylRecord));
  const original = {totalItems: 3, currentPage: 1, totalPages: 2, itemsPerPage: 2};
  let releaseOld!: (response: PaginatedResponse<VinylRecord>) => void;
  const oldPage = new Promise<PaginatedResponse<VinylRecord>>(resolve => { releaseOld = resolve; });
  vi.mocked(vinylApi.getAll)
    .mockResolvedValueOnce({data: vinyls.slice(0, 2), meta: original})
    .mockReturnValueOnce(oldPage)
    .mockResolvedValueOnce({data: vinyls.slice(1), meta: {...original, totalItems: 2, totalPages: 1}});
  vi.mocked(vinylApi.delete).mockResolvedValueOnce(undefined);

  const {result} = renderHook(() => useVinyls());
  let obsolete!: Promise<void>;
  await act(async () => { obsolete = result.current.fetchVinyls(); });
  await act(async () => { await result.current.deleteVinyl(1); });
  await act(async () => {
    releaseOld({data: [], meta: {...original, currentPage: 2}});
    await obsolete;
  });
  expect(result.current.vinyls).toEqual(vinyls.slice(1));
  expect(result.current.error).toBeNull();
  expect(result.current.isLoading).toBe(false);
});
