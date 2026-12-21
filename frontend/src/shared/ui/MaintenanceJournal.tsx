import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Edit2, Calendar, DollarSign } from 'lucide-react';
import {
  getMaintenanceLogs,
  createMaintenanceLog,
  updateMaintenanceLog,
  deleteMaintenanceLog,
  type MaintenanceLog,
  type CreateMaintenanceLogRequest,
} from '@/shared/api/maintenanceApi';
import { useSubscription } from '@/shared/subscription/SubscriptionContext';
import FeatureGate from '@/shared/subscription/FeatureGate';

interface MaintenanceJournalProps {
  vinylId: number;
}

const MAINTENANCE_TYPES = [
  { value: 'cleaning', label: 'Nettoyage', icon: '🧼' },
  { value: 'sleeve_change', label: 'Changement de pochette', icon: '📦' },
  { value: 'repair', label: 'Réparation', icon: '🔧' },
  { value: 'inspection', label: 'Inspection', icon: '🔍' },
  { value: 'other', label: 'Autre', icon: '📝' },
] as const;

export default function MaintenanceJournal({ vinylId }: MaintenanceJournalProps) {
  const { canAccess } = useSubscription();
  const [logs, setLogs] = useState<MaintenanceLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState<CreateMaintenanceLogRequest>({
    type: 'cleaning',
    description: '',
    performedAt: new Date().toISOString().slice(0, 16),
    nextDueAt: '',
    cost: undefined,
  });

  useEffect(() => {
    if (canAccess('maintenance_journal')) {
      loadLogs();
    }
  }, [vinylId, canAccess]);

  const loadLogs = async () => {
    try {
      setIsLoading(true);
      const data = await getMaintenanceLogs(vinylId);
      setLogs(data);
    } catch (error) {
      console.error('Failed to load maintenance logs:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const data = {
        ...formData,
        description: formData.description || undefined,
        nextDueAt: formData.nextDueAt || undefined,
        cost: formData.cost ? Number(formData.cost) : undefined,
      };

      if (editingId) {
        await updateMaintenanceLog(editingId, data);
        setEditingId(null);
      } else {
        await createMaintenanceLog(vinylId, data);
        setIsAdding(false);
      }

      setFormData({
        type: 'cleaning',
        description: '',
        performedAt: new Date().toISOString().slice(0, 16),
        nextDueAt: '',
        cost: undefined,
      });

      await loadLogs();
    } catch (error) {
      console.error('Failed to save maintenance log:', error);
    }
  };

  const handleEdit = (log: MaintenanceLog) => {
    setEditingId(log.id);
    setFormData({
      type: log.type,
      description: log.description || '',
      performedAt: log.performedAt.slice(0, 16),
      nextDueAt: log.nextDueAt ? log.nextDueAt.slice(0, 16) : '',
      cost: log.cost || undefined,
    });
    setIsAdding(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Supprimer cette entrée d\'entretien ?')) return;

    try {
      await deleteMaintenanceLog(id);
      await loadLogs();
    } catch (error) {
      console.error('Failed to delete maintenance log:', error);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('fr-FR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const content = (
    <div className="p-4">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-semibold text-white">Journal d'Entretien</h3>
        {!isAdding && (
          <button
            onClick={() => setIsAdding(true)}
            className="flex items-center gap-2 px-3 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            Ajouter
          </button>
        )}
      </div>

      {isAdding && (
        <form onSubmit={handleSubmit} className="mb-6 p-4 bg-gray-700 rounded-lg">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">
                Type d'entretien
              </label>
              <select
                value={formData.type}
                onChange={(e) => setFormData({ ...formData, type: e.target.value as CreateMaintenanceLogRequest['type'] })}
                className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white"
                required
              >
                {MAINTENANCE_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.icon} {type.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">
                Date effectuée
              </label>
              <input
                type="datetime-local"
                value={formData.performedAt}
                onChange={(e) => setFormData({ ...formData, performedAt: e.target.value })}
                className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">
                Prochaine échéance (optionnel)
              </label>
              <input
                type="datetime-local"
                value={formData.nextDueAt}
                onChange={(e) => setFormData({ ...formData, nextDueAt: e.target.value })}
                className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">
                Coût (€, optionnel)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={formData.cost || ''}
                onChange={(e) =>
                  setFormData({ ...formData, cost: e.target.value ? Number(e.target.value) : undefined })
                }
                className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white"
                placeholder="0.00"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-300 mb-1">
                Description (optionnel)
              </label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white resize-none"
                rows={3}
                placeholder="Notes sur l'entretien..."
              />
            </div>
          </div>

          <div className="flex gap-2 mt-4">
            <button
              type="submit"
              className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-sm transition-colors"
            >
              {editingId ? 'Modifier' : 'Ajouter'}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsAdding(false);
                setEditingId(null);
                setFormData({
                  type: 'cleaning',
                  description: '',
                  performedAt: new Date().toISOString().slice(0, 16),
                  nextDueAt: '',
                  cost: undefined,
                });
              }}
              className="px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg text-sm transition-colors"
            >
              Annuler
            </button>
          </div>
        </form>
      )}

      {isLoading ? (
        <div className="flex justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-500"></div>
        </div>
      ) : logs.length === 0 ? (
        <div className="text-center py-8 text-gray-400">
          <p>Aucune entrée d'entretien pour ce vinyle.</p>
          <p className="text-sm mt-2">Commencez à suivre l'entretien de votre collection !</p>
        </div>
      ) : (
        <div className="space-y-3">
          {logs.map((log) => (
            <div key={log.id} className="bg-gray-700 rounded-lg p-4 relative">
              <div className="flex justify-between items-start mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{log.typeIcon}</span>
                  <div>
                    <h4 className="font-semibold text-white">{log.typeLabel}</h4>
                    <p className="text-sm text-gray-400">{formatDate(log.performedAt)}</p>
                  </div>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => handleEdit(log)}
                    className="p-2 hover:bg-gray-600 rounded-lg transition-colors"
                    title="Modifier"
                  >
                    <Edit2 className="w-4 h-4 text-gray-400" />
                  </button>
                  <button
                    onClick={() => handleDelete(log.id)}
                    className="p-2 hover:bg-gray-600 rounded-lg transition-colors"
                    title="Supprimer"
                  >
                    <Trash2 className="w-4 h-4 text-red-400" />
                  </button>
                </div>
              </div>

              {log.description && (
                <p className="text-gray-300 text-sm mb-2">{log.description}</p>
              )}

              <div className="flex flex-wrap gap-3 text-sm text-gray-400">
                {log.cost && (
                  <div className="flex items-center gap-1">
                    <DollarSign className="w-4 h-4" />
                    <span>{log.cost.toFixed(2)}€</span>
                  </div>
                )}
                {log.nextDueAt && (
                  <div className="flex items-center gap-1">
                    <Calendar className="w-4 h-4" />
                    <span>Prochain: {formatDate(log.nextDueAt)}</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return <FeatureGate feature="maintenance_journal">{content}</FeatureGate>;
}
