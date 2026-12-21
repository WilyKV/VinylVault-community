import { MusicStatus } from './MusicStatus';
import { useState, useEffect, useCallback } from 'react';
import {
  Users,
  Shield,
  Loader2,
  Ticket,
  FileText,
  LogIn,
  MessageSquare,
  LayoutDashboard,
  Pencil,
  Search,
  X,
  ChevronLeft,
  Menu,
  BookOpen,
  Save,
} from 'lucide-react';
import { useAuth } from '@/shared/auth/AuthContext';
import { notify } from '@/shared/ui/globalToast';
import { adminApi } from '@/modules/admin/api/adminApi';
import { legalApi, type LegalPage } from '@/shared/api/legalApi';
import type { AdminUser, AuditLog, AdminStats } from '@/shared/types/admin';
import type { Ticket as TicketType, TicketStatus } from '@/shared/types/ticket';

type TabType = 'dashboard' | 'users' | 'tickets' | 'logs' | 'legal';

interface AdminPanelProps {
  currentUserId: number;
}

export function AdminPanel({ currentUserId }: AdminPanelProps) {
  const { startImpersonation } = useAuth();
  const [activeTab, setActiveTab] = useState<TabType>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Dashboard state
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);

  // Users tab state
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [updatingAccessId, setUpdatingAccessId] = useState<number | null>(null);
  const [editProfileData, setEditProfileData] = useState<{ displayName: string; email: string }>({ displayName: '', email: '' });
  const [editProfileUserId, setEditProfileUserId] = useState<number | null>(null);

  // Tickets tab state
  const [tickets, setTickets] = useState<TicketType[]>([]);
  const [ticketsLoading, setTicketsLoading] = useState(false);
  const [selectedTicketId, setSelectedTicketId] = useState<number | null>(null);
  const [ticketReply, setTicketReply] = useState('');

  // Logs tab state
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);

  // Legal pages tab state
  const [legalPages, setLegalPages] = useState<LegalPage[]>([]);
  const [legalLoading, setLegalLoading] = useState(false);
  const [editingLegal, setEditingLegal] = useState<LegalPage | null>(null);
  const [legalSaving, setLegalSaving] = useState(false);
  const [logsFilter, setLogsFilter] = useState({ action: '', user_id: '', date_from: '', date_to: '' });
  const [logsPreset, setLogsPreset] = useState<string>('all');
  const [logsPeriod, setLogsPeriod] = useState<string>('all');

  // Delegates to the global toast host (mounted in AppLayout) so admin
  // notifications share the single app-wide toast system.
  const showToast = (type: 'success' | 'error', message: string) => {
    notify(message, type);
  };

  // Fetch functions
  const fetchStats = useCallback(async () => {
    try {
      setStatsLoading(true);
      const data = await adminApi.getAdminStats();
      setStats(data);
    } catch {
      showToast('error', 'Erreur lors du chargement des stats');
    } finally {
      setStatsLoading(false);
    }
  }, []);

  const fetchUsers = useCallback(async () => {
    try {
      setUsersLoading(true);
      const data = await adminApi.getUsers();
      setUsers(data.users);
    } catch {
      showToast('error', 'Erreur lors du chargement des utilisateurs');
    } finally {
      setUsersLoading(false);
    }
  }, []);

  const fetchTickets = useCallback(async () => {
    try {
      setTicketsLoading(true);
      const data = await adminApi.getAdminTickets();
      setTickets(data.tickets);
    } catch {
      showToast('error', 'Erreur lors du chargement des tickets');
    } finally {
      setTicketsLoading(false);
    }
  }, []);

  const fetchLegalPages = useCallback(async () => {
    try {
      setLegalLoading(true);
      const data = await legalApi.listPages();
      setLegalPages(data.pages);
    } catch {
      showToast('error', 'Erreur lors du chargement des pages legales');
    } finally {
      setLegalLoading(false);
    }
  }, []);

  const fetchLogs = useCallback(async () => {
    try {
      setLogsLoading(true);
      const filters: { user_id?: number; action?: string; date_from?: string; date_to?: string } = {};
      if (logsFilter.action) filters.action = logsFilter.action;
      if (logsFilter.user_id) filters.user_id = parseInt(logsFilter.user_id);
      if (logsFilter.date_from) filters.date_from = logsFilter.date_from;
      if (logsFilter.date_to) filters.date_to = logsFilter.date_to;
      const data = await adminApi.getAuditLogs(1, 100, filters);
      setLogs(data.logs);
    } catch {
      showToast('error', 'Erreur lors du chargement des logs');
    } finally {
      setLogsLoading(false);
    }
  }, [logsFilter]);

  useEffect(() => {
    if (activeTab === 'dashboard') fetchStats();
    if (activeTab === 'users') fetchUsers();
    if (activeTab === 'tickets') fetchTickets();
    if (activeTab === 'logs') fetchLogs();
    if (activeTab === 'legal') fetchLegalPages();
  }, [activeTab, fetchStats, fetchUsers, fetchTickets, fetchLogs, fetchLegalPages]);

  // Handlers
  const handleUpdateAccess = async (user: AdminUser) => {
    const allowed = !user.roles.includes('ROLE_VINYLVAULT_MEMBER');
    setUpdatingAccessId(user.id);
    try {
      const updated = await adminApi.setUserAccess(user.id, allowed);
      setUsers(current => current.map(item => item.id === updated.id ? updated : item));
      showToast('success', allowed ? 'Accès autorisé' : 'Accès retiré');
    } catch {
      showToast('error', 'Impossible de modifier l’accès');
    } finally {
      setUpdatingAccessId(null);
    }
  };

  const handleImpersonate = async (userId: number) => {
    if (!confirm('Se connecter en tant que cet utilisateur ?')) return;
    try {
      const data = await adminApi.impersonateUser(userId);
      await startImpersonation(data.token);
      showToast('success', 'Connexion reussie');
    } catch {
      showToast('error', 'Erreur lors de l\'impersonation');
    }
  };

  const handleUpdateProfile = async () => {
    if (!editProfileUserId) return;
    try {
      await adminApi.updateUserProfile(editProfileUserId, editProfileData);
      showToast('success', 'Profil mis a jour');
      setEditProfileUserId(null);
      fetchUsers();
    } catch {
      showToast('error', 'Erreur lors de la mise a jour du profil');
    }
  };

  const handleReplyToTicket = async () => {
    if (!selectedTicketId || !ticketReply.trim()) return;
    try {
      await adminApi.replyToTicketAsAdmin(selectedTicketId, ticketReply);
      setTicketReply('');
      showToast('success', 'Reponse ajoutee');
      fetchTickets();
    } catch {
      showToast('error', 'Erreur lors de l\'envoi');
    }
  };

  const handleUpdateTicketStatus = async (ticketId: number, status: TicketStatus) => {
    try {
      await adminApi.updateTicketStatus(ticketId, status);
      showToast('success', 'Statut mis a jour');
      fetchTickets();
    } catch {
      showToast('error', 'Erreur lors de la mise a jour');
    }
  };

  const handleSaveLegalPage = async () => {
    if (!editingLegal) return;
    try {
      setLegalSaving(true);
      await legalApi.updatePage(editingLegal.slug, { title: editingLegal.title, content: editingLegal.content });
      showToast('success', 'Page legale sauvegardee');
      setEditingLegal(null);
      fetchLegalPages();
    } catch {
      showToast('error', 'Erreur lors de la sauvegarde');
    } finally {
      setLegalSaving(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      open: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
      in_progress: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
      resolved: 'bg-green-500/10 text-green-400 border-green-500/20',
      closed: 'bg-slate-500/10 text-slate-400 border-slate-500/20',
    };
    const labels: Record<string, string> = {
      open: 'Ouvert',
      in_progress: 'En cours',
      resolved: 'Resolu',
      closed: 'Ferme',
    };
    return (
      <span className={`text-xs px-2.5 py-1 rounded-full border ${styles[status] || styles.open}`}>
        {labels[status] || status}
      </span>
    );
  };

  const filteredUsers = users.filter(u => {
    if (!userSearch) return true;
    const q = userSearch.toLowerCase();
    return u.email.toLowerCase().includes(q) || (u.displayName || '').toLowerCase().includes(q);
  });

  const navItems: { key: TabType; label: string; icon: React.ReactNode }[] = [
    { key: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-5 h-5" /> },
    { key: 'users', label: 'Utilisateurs', icon: <Users className="w-5 h-5" /> },
    { key: 'tickets', label: 'Tickets', icon: <Ticket className="w-5 h-5" /> },
    { key: 'logs', label: 'Logs', icon: <FileText className="w-5 h-5" /> },
    { key: 'legal', label: 'Pages légales', icon: <BookOpen className="w-5 h-5" /> },
  ];

  return (
    <div className="flex min-h-[calc(100vh-4rem)]">
      {/* Sidebar overlay on mobile */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={`fixed lg:sticky top-0 left-0 z-50 lg:z-auto h-screen lg:h-auto w-64 bg-slate-800/95 backdrop-blur-xl border-r border-slate-700 flex flex-col transition-transform lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center justify-between p-4 border-b border-slate-700">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-amber-500" />
            <span className="font-bold text-white">Admin</span>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden p-1 hover:bg-slate-700 rounded">
            <ChevronLeft className="w-5 h-5 text-slate-400" />
          </button>
        </div>
        <nav className="flex-1 py-2">
          {navItems.map(item => (
            <button
              key={item.key}
              onClick={() => { setActiveTab(item.key); setSidebarOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
                activeTab === item.key
                  ? 'bg-amber-500/10 text-amber-400 border-r-2 border-amber-500'
                  : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
              }`}
            >
              {item.icon}
              <span className="text-sm font-medium">{item.label}</span>
            </button>
          ))}
        </nav>
      </aside>

      {/* Main content */}
      <main className="flex-1 min-w-0">
        {/* Top bar */}
        <div className="flex items-center gap-3 p-4 border-b border-slate-700/50">
          <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 hover:bg-slate-700 rounded-lg">
            <Menu className="w-5 h-5 text-slate-400" />
          </button>
          <h2 className="text-lg font-bold text-white">
            {navItems.find(n => n.key === activeTab)?.label}
          </h2>
        </div>

        <div className="p-4 lg:p-6">
          {activeTab === 'dashboard' && (
            <div className="space-y-5">
              <MusicStatus />
              {statsLoading && <Loader2 className="h-6 w-6 animate-spin text-amber-400" />}
              {stats && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-700 bg-slate-800 p-5">
                    <p className="text-sm text-slate-400">Comptes</p>
                    <p className="text-2xl font-bold text-white">{stats.totalUsers}</p>
                  </div>
                  <div className="rounded-xl border border-slate-700 bg-slate-800 p-5">
                    <p className="text-sm text-slate-400">Comptes créés récemment</p>
                    <p className="text-2xl font-bold text-white">{stats.recentSignups}</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ═══ Users ═══ */}
          {activeTab === 'users' && (
            <div className="space-y-4">
              {/* Search + tier filter */}
              <div className="flex gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input
                    type="text"
                    placeholder="Rechercher par email ou nom..."
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                  />
                </div>
              </div>

              {usersLoading ? (
                <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 text-amber-500 animate-spin" /></div>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm text-slate-400">{filteredUsers.length} utilisateur{filteredUsers.length > 1 ? 's' : ''}</p>
                  {filteredUsers.map((user) => (
                    <div key={user.id} className="bg-slate-800 rounded-xl p-4 border border-slate-700 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-white font-medium truncate">{user.email}</span>
                            <span className="rounded-full bg-slate-700 px-2 py-0.5 text-xs text-slate-200">
                              {user.isAdmin ? 'Admin' : user.roles.includes('ROLE_VINYLVAULT_MEMBER') ? 'Accès autorisé' : 'Accès fermé'}
                            </span>
                          </div>
                          {user.displayName && <p className="text-sm text-slate-400 mt-0.5">{user.displayName}</p>}
                        </div>
                        <div className="flex gap-2 shrink-0">
                          <button
                            onClick={() => {
                              setEditProfileUserId(user.id);
                              setEditProfileData({ displayName: user.displayName || '', email: user.email });
                            }}
                            className="p-2 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded-lg transition-colors"
                            title="Modifier le profil"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          {!user.isAdmin && (
                            <button
                              type="button"
                              onClick={() => void handleUpdateAccess(user)}
                              disabled={updatingAccessId !== null}
                              className="rounded-lg bg-slate-700 px-3 py-2 text-sm text-white hover:bg-slate-600 disabled:opacity-50"
                            >
                              {user.roles.includes('ROLE_VINYLVAULT_MEMBER') ? 'Retirer l’accès' : 'Autoriser l’accès'}
                            </button>
                          )}
                          {user.id !== currentUserId && (
                            <button
                              onClick={() => handleImpersonate(user.id)}
                              className="p-2 bg-purple-600/10 hover:bg-purple-600/20 text-purple-400 rounded-lg transition-colors"
                              title="Impersonate"
                            >
                              <LogIn className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                    </div>
                  ))}
                </div>
              )}

              {/* Edit profile modal */}
              {editProfileUserId && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setEditProfileUserId(null)}>
                  <div className="bg-slate-800 rounded-xl p-6 max-w-md w-full border border-slate-700" onClick={e => e.stopPropagation()}>
                    <div className="flex items-center justify-between mb-5">
                      <h3 className="text-lg font-bold text-white">Modifier le profil</h3>
                      <button onClick={() => setEditProfileUserId(null)} className="p-1 hover:bg-slate-700 rounded-lg"><X className="w-5 h-5 text-slate-400" /></button>
                    </div>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5">Nom d'affichage</label>
                        <input type="text" value={editProfileData.displayName} onChange={e => setEditProfileData({ ...editProfileData, displayName: e.target.value })} className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5">Email</label>
                        <input type="email" value={editProfileData.email} onChange={e => setEditProfileData({ ...editProfileData, email: e.target.value })} className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white text-sm" />
                      </div>
                      <button onClick={handleUpdateProfile} className="w-full px-4 py-2.5 bg-amber-600 hover:bg-amber-500 text-white rounded-lg font-medium transition-colors">
                        Sauvegarder
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ═══ Tickets ═══ */}
          {activeTab === 'tickets' && (
            <div className="space-y-4">
              <p className="text-sm text-slate-400">{tickets.length} ticket{tickets.length > 1 ? 's' : ''}</p>
              {ticketsLoading ? (
                <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 text-amber-500 animate-spin" /></div>
              ) : (
                <div className="space-y-3">
                  {tickets.map((ticket) => (
                    <div key={ticket.id} className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
                      <div className="p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-1">
                              {getStatusBadge(ticket.status)}
                              <span className="text-white font-medium">#{ticket.id} - {ticket.subject}</span>
                            </div>
                            <p className="text-sm text-slate-400">
                              {ticket.userEmail} · {new Date(ticket.createdAt).toLocaleDateString('fr-FR')}
                            </p>
                          </div>
                          <div className="flex gap-2 shrink-0">
                            <select
                              value={ticket.status}
                              onChange={(e) => handleUpdateTicketStatus(ticket.id, e.target.value as TicketStatus)}
                              className="px-2 py-1.5 bg-slate-700 border border-slate-600 rounded-lg text-xs text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                            >
                              <option value="open">Ouvert</option>
                              <option value="in_progress">En cours</option>
                              <option value="resolved">Resolu</option>
                              <option value="closed">Ferme</option>
                            </select>
                            <button
                              onClick={() => setSelectedTicketId(selectedTicketId === ticket.id ? null : ticket.id)}
                              className="p-2 bg-blue-600/10 hover:bg-blue-600/20 text-blue-400 rounded-lg transition-colors"
                            >
                              <MessageSquare className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                        <p className="text-sm text-slate-300 mt-2 bg-slate-700/50 rounded-lg p-3">{ticket.message}</p>
                      </div>

                      {selectedTicketId === ticket.id && (
                        <div className="border-t border-slate-700 p-4 bg-slate-800/50">
                          <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-2">Repondre</label>
                          <textarea
                            value={ticketReply}
                            onChange={(e) => setTicketReply(e.target.value)}
                            className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                            rows={3}
                            placeholder="Votre reponse..."
                          />
                          <button
                            onClick={handleReplyToTicket}
                            className="mt-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-sm font-medium transition-colors"
                          >
                            Envoyer
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ═══ Logs ═══ */}
          {activeTab === 'logs' && (
            <div className="space-y-4">
              {/* Preset filter buttons */}
              <div className="flex flex-wrap gap-2">
                {[
                  { key: 'all', label: 'Tout', prefix: '' },
                  { key: 'auth', label: 'Auth', prefix: 'user.' },
                  { key: 'subscription', label: 'Abonnements', prefix: 'subscription.' },
                  { key: 'admin', label: 'Admin', prefix: 'admin.' },
                  { key: 'vinyl', label: 'Vinyles', prefix: 'vinyl.' },
                  { key: 'ticket', label: 'Tickets', prefix: 'ticket.' },
                ].map(p => (
                  <button
                    key={p.key}
                    onClick={() => {
                      setLogsPreset(p.key);
                      setLogsFilter(f => ({ ...f, action: p.prefix }));
                    }}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                      logsPreset === p.key
                        ? 'bg-amber-600 text-white'
                        : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {/* Date period selectors */}
              <div className="flex flex-wrap gap-2">
                {[
                  { key: 'today', label: "Aujourd'hui" },
                  { key: '7d', label: '7j' },
                  { key: '30d', label: '30j' },
                  { key: 'all', label: 'Tout' },
                ].map(p => (
                  <button
                    key={p.key}
                    onClick={() => {
                      setLogsPeriod(p.key);
                      const now = new Date();
                      let dateFrom = '';
                      if (p.key === 'today') {
                        dateFrom = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
                      } else if (p.key === '7d') {
                        const d = new Date(now);
                        d.setDate(d.getDate() - 7);
                        dateFrom = d.toISOString();
                      } else if (p.key === '30d') {
                        const d = new Date(now);
                        d.setDate(d.getDate() - 30);
                        dateFrom = d.toISOString();
                      }
                      setLogsFilter(f => ({ ...f, date_from: dateFrom, date_to: '' }));
                    }}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                      logsPeriod === p.key
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {/* Filters */}
              <div className="flex flex-wrap gap-3">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input
                    type="text"
                    placeholder="Action (ex: user.login)"
                    value={logsFilter.action}
                    onChange={(e) => {
                      setLogsFilter({ ...logsFilter, action: e.target.value });
                      setLogsPreset('');
                    }}
                    className="w-full pl-10 pr-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                  />
                </div>
                <input
                  type="number"
                  placeholder="User ID"
                  value={logsFilter.user_id}
                  onChange={(e) => setLogsFilter({ ...logsFilter, user_id: e.target.value })}
                  className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm w-28 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                />
                <button
                  onClick={fetchLogs}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-sm font-medium transition-colors"
                >
                  Filtrer
                </button>
              </div>

              <p className="text-sm text-slate-400">{logs.length} log{logs.length > 1 ? 's' : ''}</p>

              {logsLoading ? (
                <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 text-amber-500 animate-spin" /></div>
              ) : (
                <div className="space-y-2">
                  {logs.map((log) => (
                    <div key={log.id} className="bg-slate-800 rounded-xl p-4 border border-slate-700">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <span className="inline-block px-2 py-0.5 bg-amber-500/10 text-amber-400 text-xs font-mono rounded mb-1">{log.action}</span>
                          <p className="text-xs text-slate-400">
                            {log.userEmail || 'Systeme'} · {log.ipAddress} · {new Date(log.createdAt).toLocaleString('fr-FR')}
                          </p>
                          {log.context && (
                            <pre className="text-xs text-slate-500 mt-2 bg-slate-900/50 rounded-lg p-2 overflow-x-auto max-h-24">
                              {JSON.stringify(log.context, null, 2)}
                            </pre>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          {/* ═══ Pages légales ═══ */}

          {activeTab === 'legal' && (
            <div className="space-y-4">
              {legalLoading ? (
                <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 text-amber-500 animate-spin" /></div>
              ) : editingLegal ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setEditingLegal(null)}
                      className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      Retour
                    </button>
                    <h3 className="text-lg font-semibold text-white">Edition : {editingLegal.title}</h3>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">Titre</label>
                    <input
                      type="text"
                      value={editingLegal.title}
                      onChange={(e) => setEditingLegal({ ...editingLegal, title: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">
                      Contenu HTML <span className="text-slate-500 font-normal">(balises h2, p, ul, li, a acceptées)</span>
                    </label>
                    <textarea
                      value={editingLegal.content ?? ''}
                      onChange={(e) => setEditingLegal({ ...editingLegal, content: e.target.value })}
                      rows={24}
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-slate-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-amber-500/50 resize-y"
                      placeholder="<h2>Section</h2><p>Contenu...</p>"
                    />
                  </div>
                  <div className="flex gap-3">
                    <button
                      onClick={handleSaveLegalPage}
                      disabled={legalSaving}
                      className="flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                    >
                      {legalSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      Sauvegarder
                    </button>
                    <button
                      onClick={() => setEditingLegal(null)}
                      className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg text-sm font-medium transition-colors"
                    >
                      Annuler
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm text-slate-400">Cliquez sur une page pour éditer son contenu HTML.</p>
                  {legalPages.map((page) => (
                    <div key={page.slug} className="bg-slate-800 rounded-xl p-4 border border-slate-700 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-white font-medium">{page.title}</p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          /{page.slug} · Modifiée le {new Date(page.updatedAt).toLocaleDateString('fr-FR')}
                        </p>
                      </div>
                      <button
                        onClick={() => setEditingLegal({ ...page })}
                        className="flex items-center gap-2 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-white rounded-lg text-sm transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                        Éditer
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>
      </main>
    </div>
  );
}

export default AdminPanel;
