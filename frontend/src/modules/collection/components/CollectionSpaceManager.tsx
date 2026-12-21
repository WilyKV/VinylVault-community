import { useState, useEffect, useRef, useCallback } from 'react';
import { Plus, Edit2, Trash2, ChevronDown, ChevronRight, FolderOpen, Columns2, Columns3, LayoutList } from 'lucide-react';
import type { VinylRecord, CreateSpaceRequest } from '@/shared/types/vinyl';
import { RecordStatus } from '@/shared/types/vinyl';
import { useSpaces } from '@/modules/collection/hooks/useSpaces';
import { VinylCard } from './VinylCard';

interface CollectionSpaceManagerProps {
  vinyls: VinylRecord[];
  onViewVinyl: (vinyl: VinylRecord) => void;
  onDeleteVinyl: (id: number) => void;
  onToggleStatus: (id: number) => void;
  onVinylMoved: () => void;
  onRatingChange?: (id: number, rating: number | undefined) => void;
}

interface DragState {
  vinylId: number | null;
  sourceSpaceId: number | null;
  sourcePosition: number | null;
}

const SPACE_COLORS = [
  '#ef4444', '#f97316', '#eab308', '#22c55e',
  '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899',
];

export function CollectionSpaceManager({
  vinyls,
  onViewVinyl,
  onDeleteVinyl,
  onToggleStatus,
  onVinylMoved,
  onRatingChange,
}: CollectionSpaceManagerProps) {
  const { spaces, fetchSpaces, createSpace, updateSpace, deleteSpace, moveVinyl } = useSpaces();
  const [expandedSpaces, setExpandedSpaces] = useState<Set<number>>(new Set());
  const [editingSpace, setEditingSpace] = useState<number | null>(null);
  const [newSpaceName, setNewSpaceName] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createColor, setCreateColor] = useState(SPACE_COLORS[0]);
  const [dragState, setDragState] = useState<DragState>({ vinylId: null, sourceSpaceId: null, sourcePosition: null });
  const [dropTarget, setDropTarget] = useState<{ spaceId: number | null; position: number } | null>(null);
  const [columnsLayout, setColumnsLayout] = useState<1 | 2 | 3>(1);

  const dragCounterRef = useRef(0);

  // Filter only owned vinyls
  const ownedVinyls = vinyls.filter(v => v.status === RecordStatus.OWNED);

  // Group vinyls by space
  const vinylsBySpace = new Map<number | null, VinylRecord[]>();
  vinylsBySpace.set(null, []);

  ownedVinyls.forEach(vinyl => {
    const spaceId = vinyl.spaceId ?? null;
    if (!vinylsBySpace.has(spaceId)) {
      vinylsBySpace.set(spaceId, []);
    }
    vinylsBySpace.get(spaceId)!.push(vinyl);
  });

  // Sort vinyls within each space by position
  vinylsBySpace.forEach((spaceVinyls, spaceId) => {
    if (spaceId !== null) {
      spaceVinyls.sort((a, b) => (a.positionInSpace ?? 0) - (b.positionInSpace ?? 0));
    }
  });

  useEffect(() => {
    fetchSpaces();
  }, [fetchSpaces]);

  useEffect(() => {
    if (spaces.length > 0 && expandedSpaces.size === 0) {
      setExpandedSpaces(new Set(spaces.map(s => s.id)));
    }
  }, [spaces]);

  const toggleExpanded = (spaceId: number) => {
    setExpandedSpaces(prev => {
      const next = new Set(prev);
      if (next.has(spaceId)) {
        next.delete(spaceId);
      } else {
        next.add(spaceId);
      }
      return next;
    });
  };

  const handleCreateSpace = async () => {
    if (!createName.trim()) return;
    const request: CreateSpaceRequest = { name: createName.trim(), color: createColor };
    const newSpace = await createSpace(request);
    if (newSpace) {
      setExpandedSpaces(prev => new Set([...prev, newSpace.id]));
      setIsCreating(false);
      setCreateName('');
      setCreateColor(SPACE_COLORS[0]);
    }
  };

  const handleUpdateSpaceName = async (spaceId: number) => {
    if (!newSpaceName.trim()) {
      setEditingSpace(null);
      return;
    }
    await updateSpace(spaceId, { name: newSpaceName.trim() });
    setEditingSpace(null);
    setNewSpaceName('');
  };

  const handleDeleteSpace = async (spaceId: number) => {
    if (confirm('Supprimer cet espace ? Les vinyles seront déplacés vers "Non classés".')) {
      await deleteSpace(spaceId);
      onVinylMoved();
    }
  };

  // Drag handlers
  const handleDragStart = useCallback((e: React.DragEvent, vinyl: VinylRecord, spaceId: number | null, position: number) => {
    setDragState({ vinylId: vinyl.id, sourceSpaceId: spaceId, sourcePosition: position });
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', vinyl.id.toString());
    const target = e.currentTarget as HTMLElement;
    requestAnimationFrame(() => {
      target.style.opacity = '0.4';
    });
  }, []);

  const handleDragEnd = useCallback((e: React.DragEvent) => {
    const target = e.currentTarget as HTMLElement;
    target.style.opacity = '1';
    setDragState({ vinylId: null, sourceSpaceId: null, sourcePosition: null });
    setDropTarget(null);
    dragCounterRef.current = 0;
  }, []);

  const handleDrop = useCallback(async (e: React.DragEvent, targetSpaceId: number | null, targetPosition: number) => {
    e.preventDefault();
    e.stopPropagation();

    if (dragState.vinylId === null) return;

    const { vinylId, sourceSpaceId, sourcePosition } = dragState;

    // Skip if dropping at same position in same space
    if (sourceSpaceId === targetSpaceId && sourcePosition === targetPosition) {
      setDragState({ vinylId: null, sourceSpaceId: null, sourcePosition: null });
      setDropTarget(null);
      return;
    }

    // Adjust target position if moving within same space and moving down
    let adjustedPosition = targetPosition;
    if (sourceSpaceId === targetSpaceId && sourcePosition !== null && targetPosition > sourcePosition) {
      adjustedPosition = targetPosition - 1;
    }

    const result = await moveVinyl(vinylId, {
      spaceId: targetSpaceId,
      position: adjustedPosition,
    });

    if (result) {
      onVinylMoved();
    }

    setDragState({ vinylId: null, sourceSpaceId: null, sourcePosition: null });
    setDropTarget(null);
  }, [dragState, moveVinyl, onVinylMoved]);

  // Drop zone component
  const DropZone = ({ spaceId, position, isFirst = false }: { spaceId: number | null; position: number; isFirst?: boolean }) => {
    const isActive = dropTarget?.spaceId === spaceId && dropTarget?.position === position;
    const isDragging = dragState.vinylId !== null;

    if (!isDragging) return null;

    return (
      <div
        className={`transition-all duration-150 ${isFirst ? 'mr-2' : 'mx-1'}`}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setDropTarget({ spaceId, position });
        }}
        onDragLeave={(e) => {
          e.stopPropagation();
          if (dropTarget?.spaceId === spaceId && dropTarget?.position === position) {
            setDropTarget(null);
          }
        }}
        onDrop={(e) => handleDrop(e, spaceId, position)}
      >
        <div
          className={`w-2 h-full min-h-[120px] rounded transition-all ${
            isActive
              ? 'bg-amber-500 w-4'
              : 'bg-slate-600/50 hover:bg-slate-500/50'
          }`}
        />
      </div>
    );
  };

  const uncategorizedVinyls = vinylsBySpace.get(null) || [];

  // Render vinyl grid with drop zones
  const renderVinylGrid = (spaceVinyls: VinylRecord[], spaceId: number | null, showPositions: boolean) => {
    const isDragging = dragState.vinylId !== null;

    return (
      <div className="flex flex-wrap items-start">
        {isDragging && <DropZone spaceId={spaceId} position={0} isFirst />}
        {spaceVinyls.map((vinyl, index) => (
          <div key={vinyl.id} className="flex items-start">
            <div
              draggable
              onDragStart={(e) => handleDragStart(e, vinyl, spaceId, index)}
              onDragEnd={handleDragEnd}
              className={`relative cursor-grab active:cursor-grabbing w-[calc(50%-8px)] sm:w-[140px] md:w-[160px] m-1 ${
                dragState.vinylId === vinyl.id ? 'opacity-40' : ''
              }`}
            >
              {showPositions && (
                <div className="absolute -top-1 -left-1 z-20 bg-slate-700 text-amber-400 text-xs font-bold px-1.5 py-0.5 rounded-full border border-slate-600">
                  {index + 1}/{spaceVinyls.length}
                </div>
              )}
              <VinylCard
                record={vinyl}
                onView={onViewVinyl}
                onDelete={onDeleteVinyl}
                onToggleStatus={onToggleStatus}
                onRatingChange={onRatingChange}
              />
            </div>
            {isDragging && <DropZone spaceId={spaceId} position={index + 1} />}
          </div>
        ))}
      </div>
    );
  };

  // Render a single space
  const renderSpace = (space: { id: number; name: string; color?: string }) => {
    const spaceVinyls = vinylsBySpace.get(space.id) || [];
    const isExpanded = expandedSpaces.has(space.id);
    const isDropTarget = dropTarget?.spaceId === space.id;

    return (
      <div
        key={space.id}
        className={`bg-slate-800 rounded-xl overflow-hidden transition-all ${isDropTarget ? 'ring-2 ring-amber-500' : ''}`}
      >
        {/* Space header */}
        <div
          className="flex items-center gap-3 p-3 cursor-pointer hover:bg-slate-700/50 transition-colors"
          onClick={() => toggleExpanded(space.id)}
        >
          <div
            className="w-3 h-3 rounded-full flex-shrink-0"
            style={{ backgroundColor: space.color || '#64748b' }}
          />

          {editingSpace === space.id ? (
            <input
              type="text"
              value={newSpaceName}
              onChange={e => setNewSpaceName(e.target.value)}
              onClick={e => e.stopPropagation()}
              onKeyDown={e => {
                if (e.key === 'Enter') handleUpdateSpaceName(space.id);
                if (e.key === 'Escape') setEditingSpace(null);
              }}
              onBlur={() => handleUpdateSpaceName(space.id)}
              className="flex-1 px-2 py-1 bg-slate-700 border border-slate-600 rounded text-white text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              autoFocus
            />
          ) : (
            <span className="flex-1 text-white font-medium truncate">{space.name}</span>
          )}

          <span className="text-slate-400 text-sm bg-slate-700 px-2 py-0.5 rounded flex-shrink-0">
            {spaceVinyls.length}
          </span>

          <div className="flex items-center gap-1 flex-shrink-0" onClick={e => e.stopPropagation()}>
            <button
              onClick={() => { setEditingSpace(space.id); setNewSpaceName(space.name); }}
              className="p-1.5 hover:bg-slate-600 rounded transition-colors"
              title="Renommer"
            >
              <Edit2 className="w-4 h-4 text-slate-400" />
            </button>
            <button
              onClick={() => handleDeleteSpace(space.id)}
              className="p-1.5 hover:bg-red-600/30 rounded transition-colors"
              title="Supprimer"
            >
              <Trash2 className="w-4 h-4 text-red-400" />
            </button>
          </div>

          {isExpanded ? <ChevronDown className="w-5 h-5 text-slate-400" /> : <ChevronRight className="w-5 h-5 text-slate-400" />}
        </div>

        {/* Space content */}
        {isExpanded && (
          <div
            className="p-3 pt-0 min-h-[80px]"
            onDragOver={(e) => {
              e.preventDefault();
              if (spaceVinyls.length === 0) {
                setDropTarget({ spaceId: space.id, position: 0 });
              }
            }}
            onDrop={(e) => {
              if (spaceVinyls.length === 0) {
                handleDrop(e, space.id, 0);
              }
            }}
          >
            {spaceVinyls.length === 0 ? (
              <div className={`py-8 text-center text-slate-500 text-sm border-2 border-dashed rounded-lg transition-colors ${
                dropTarget?.spaceId === space.id ? 'border-amber-500 bg-amber-500/10' : 'border-slate-700'
              }`}>
                Glissez des vinyles ici
              </div>
            ) : (
              renderVinylGrid(spaceVinyls, space.id, true)
            )}
          </div>
        )}
      </div>
    );
  };

  // Grid layout classes based on columns
  const gridClasses = {
    1: 'grid-cols-1',
    2: 'grid-cols-1 lg:grid-cols-2',
    3: 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3',
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h3 className="text-lg font-semibold text-white flex items-center gap-2">
          <FolderOpen className="w-5 h-5 text-amber-500" />
          Espaces de collection
        </h3>
        <div className="flex items-center gap-2">
          {/* Layout selector */}
          <div className="flex bg-slate-800 rounded-lg border border-slate-700 p-0.5">
            <button
              onClick={() => setColumnsLayout(1)}
              className={`p-1.5 rounded transition-colors ${columnsLayout === 1 ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-white'}`}
              title="1 colonne"
            >
              <LayoutList className="w-4 h-4" />
            </button>
            <button
              onClick={() => setColumnsLayout(2)}
              className={`p-1.5 rounded transition-colors ${columnsLayout === 2 ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-white'}`}
              title="2 colonnes"
            >
              <Columns2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => setColumnsLayout(3)}
              className={`p-1.5 rounded transition-colors ${columnsLayout === 3 ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-white'}`}
              title="3 colonnes"
            >
              <Columns3 className="w-4 h-4" />
            </button>
          </div>

          {!isCreating && (
            <button
              onClick={() => setIsCreating(true)}
              className="flex items-center gap-1 px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white text-sm rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              Nouvel espace
            </button>
          )}
        </div>
      </div>

      {/* Create form */}
      {isCreating && (
        <div className="bg-slate-800 rounded-xl p-4 space-y-3">
          <input
            type="text"
            value={createName}
            onChange={e => setCreateName(e.target.value)}
            placeholder="Nom de l'espace..."
            className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
            autoFocus
            onKeyDown={e => e.key === 'Enter' && handleCreateSpace()}
          />
          <div className="flex items-center gap-2">
            <span className="text-slate-400 text-sm">Couleur:</span>
            <div className="flex gap-1">
              {SPACE_COLORS.map(color => (
                <button
                  key={color}
                  onClick={() => setCreateColor(color)}
                  className={`w-6 h-6 rounded-full transition-transform ${createColor === color ? 'scale-125 ring-2 ring-white' : ''}`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => { setIsCreating(false); setCreateName(''); }}
              className="flex-1 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors"
            >
              Annuler
            </button>
            <button
              onClick={handleCreateSpace}
              disabled={!createName.trim()}
              className="flex-1 py-2 bg-amber-600 hover:bg-amber-500 disabled:bg-amber-800 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
            >
              Créer
            </button>
          </div>
        </div>
      )}

      {/* Spaces grid */}
      <div className={`grid ${gridClasses[columnsLayout]} gap-4`}>
        {spaces.map(space => renderSpace(space))}
      </div>

      {/* Uncategorized */}
      {uncategorizedVinyls.length > 0 && (
        <div
          className={`bg-slate-800/50 rounded-xl overflow-hidden border-2 border-dashed transition-all ${
            dropTarget?.spaceId === null ? 'border-amber-500 bg-amber-500/10' : 'border-slate-700'
          }`}
          onDragOver={(e) => {
            e.preventDefault();
            if (uncategorizedVinyls.length === 0) {
              setDropTarget({ spaceId: null, position: 0 });
            }
          }}
          onDrop={(e) => {
            if (uncategorizedVinyls.length === 0) {
              handleDrop(e, null, 0);
            }
          }}
        >
          <div className="p-3">
            <h4 className="text-slate-400 font-medium mb-3 flex items-center gap-2">
              Non classés
              <span className="text-slate-500 text-sm bg-slate-700 px-2 py-0.5 rounded">
                {uncategorizedVinyls.length}
              </span>
            </h4>
            {renderVinylGrid(uncategorizedVinyls, null, false)}
          </div>
        </div>
      )}

      {/* Empty state */}
      {spaces.length === 0 && uncategorizedVinyls.length === 0 && (
        <div className="text-center py-12 text-slate-500">
          <FolderOpen className="w-12 h-12 mx-auto mb-3 opacity-50" />
          <p>Créez des espaces pour organiser votre collection</p>
        </div>
      )}
    </div>
  );
}

export default CollectionSpaceManager;
