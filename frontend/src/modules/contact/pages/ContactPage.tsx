import { useState, useEffect } from 'react';
import { Plus, MessageSquare, AlertCircle, Loader2, Send, ArrowLeft, Clock, CheckCircle } from 'lucide-react';
import { ticketApi } from '@/modules/contact/api/ticketApi';
import type { Ticket, TicketCategory, TicketStatus } from '@/shared/types/ticket';
import { isApiError } from '@/shared/api/client';

type View = 'tabs' | 'conversation';

const CATEGORY_LABELS: Record<TicketCategory, string> = {
  bug: 'Bug',
  question: 'Question',
  subscription: 'Abonnement',
  other: 'Autre',
};

const STATUS_LABELS: Record<TicketStatus, string> = {
  open: 'Ouvert',
  in_progress: 'En cours',
  resolved: 'Résolu',
  closed: 'Fermé',
};

const STATUS_COLORS: Record<TicketStatus, string> = {
  open: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  in_progress: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
  resolved: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  closed: 'bg-slate-500/20 text-slate-400 border-slate-500/30',
};

export default function ContactPage() {
  const [activeTab, setActiveTab] = useState<'new' | 'my'>('my');
  const [view, setView] = useState<View>('tabs');
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Form state
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<TicketCategory>('question' as TicketCategory);
  const [message, setMessage] = useState('');
  const [replyMessage, setReplyMessage] = useState('');

  useEffect(() => {
    if (activeTab === 'my') {
      loadTickets();
    }
  }, [activeTab]);

  const loadTickets = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const response = await ticketApi.getTickets();
      setTickets(response.tickets);
    } catch (err) {
      if (isApiError(err)) {
        setError(err.response?.data?.message || 'Erreur lors du chargement des tickets');
      } else {
        setError('Une erreur est survenue');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsLoading(true);
      setError(null);
      setSuccess(null);

      await ticketApi.createTicket({ subject, message, category });

      setSuccess('Ticket créé avec succès !');
      setSubject('');
      setMessage('');
      setCategory('question' as TicketCategory);

      setTimeout(() => {
        setActiveTab('my');
        loadTickets();
      }, 1500);
    } catch (err) {
      if (isApiError(err)) {
        setError(err.response?.data?.message || 'Erreur lors de la création du ticket');
      } else {
        setError('Une erreur est survenue');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenTicket = async (ticket: Ticket) => {
    try {
      setIsLoading(true);
      setError(null);
      // Reload ticket to get latest replies
      const fullTicket = await ticketApi.getTicket(ticket.id);
      setSelectedTicket(fullTicket);
      setView('conversation');
    } catch (err) {
      if (isApiError(err)) {
        setError(err.response?.data?.message || 'Erreur lors du chargement du ticket');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyMessage.trim()) return;

    try {
      setIsLoading(true);
      setError(null);

      const reply = await ticketApi.replyToTicket(selectedTicket.id, replyMessage);

      // Update ticket with new reply
      setSelectedTicket(prev => prev ? {
        ...prev,
        replies: [...prev.replies, reply]
      } : null);

      setReplyMessage('');
    } catch (err) {
      if (isApiError(err)) {
        setError(err.response?.data?.message || 'Erreur lors de l\'envoi de la réponse');
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (view === 'conversation' && selectedTicket) {
    return (
      <div className="max-w-4xl mx-auto space-y-4">
        {/* Header */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              setView('tabs');
              setSelectedTicket(null);
              loadTickets();
            }}
            className="p-2 hover:bg-slate-700 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-slate-400" />
          </button>
          <div className="flex-1">
            <h2 className="text-xl font-bold text-white">{selectedTicket.subject}</h2>
            <div className="flex items-center gap-2 mt-1">
              <span className={`px-2 py-0.5 rounded text-xs border ${STATUS_COLORS[selectedTicket.status]}`}>
                {STATUS_LABELS[selectedTicket.status]}
              </span>
              <span className="text-xs text-slate-400">{CATEGORY_LABELS[selectedTicket.category]}</span>
            </div>
          </div>
        </div>

        {/* Messages */}
        <div className="bg-slate-800 rounded-xl p-4 space-y-4 max-h-[60vh] overflow-y-auto">
          {/* Initial message */}
          <div className="flex gap-3">
            <div className="w-8 h-8 bg-purple-600 rounded-full flex items-center justify-center flex-shrink-0">
              <span className="text-white text-sm font-medium">
                {(selectedTicket.userEmail?.[0] || 'U').toUpperCase()}
              </span>
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-sm font-medium text-white">Vous</span>
                <span className="text-xs text-slate-400">
                  {new Date(selectedTicket.createdAt).toLocaleDateString('fr-FR', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <div className="bg-slate-700 rounded-lg p-3">
                <p className="text-slate-200 whitespace-pre-wrap">{selectedTicket.message}</p>
              </div>
            </div>
          </div>

          {/* Replies */}
          {selectedTicket.replies.map((reply) => (
            <div key={reply.id} className="flex gap-3">
              <div className={`w-8 h-8 ${reply.isAdminReply ? 'bg-amber-600' : 'bg-purple-600'} rounded-full flex items-center justify-center flex-shrink-0`}>
                <span className="text-white text-sm font-medium">
                  {reply.isAdminReply ? 'A' : (reply.authorEmail?.[0]?.toUpperCase() || 'U')}
                </span>
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-sm font-medium text-white">
                    {reply.isAdminReply ? 'Support' : 'Vous'}
                  </span>
                  <span className="text-xs text-slate-400">
                    {new Date(reply.createdAt).toLocaleDateString('fr-FR', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <div className={`${reply.isAdminReply ? 'bg-amber-900/20' : 'bg-slate-700'} rounded-lg p-3`}>
                  <p className="text-slate-200 whitespace-pre-wrap">{reply.message}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Reply form */}
        {selectedTicket.status !== 'closed' && (
          <form onSubmit={handleReply} className="bg-slate-800 rounded-xl p-4">
            <textarea
              value={replyMessage}
              onChange={(e) => setReplyMessage(e.target.value)}
              placeholder="Votre réponse..."
              rows={3}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 text-white placeholder-slate-400 focus:border-purple-500 focus:outline-none resize-none"
              disabled={isLoading}
            />
            <div className="flex justify-between items-center mt-3">
              {error && (
                <div className="flex items-center gap-2 text-red-400 text-sm">
                  <AlertCircle className="w-4 h-4" />
                  {error}
                </div>
              )}
              <div className="flex-1"></div>
              <button
                type="submit"
                disabled={!replyMessage.trim() || isLoading}
                className="px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg flex items-center gap-2 transition-colors"
              >
                {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Envoyer
              </button>
            </div>
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <h2 className="text-2xl font-bold text-white">Support</h2>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-700">
        <button
          onClick={() => setActiveTab('my')}
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === 'my'
              ? 'text-purple-400 border-b-2 border-purple-400'
              : 'text-slate-400 hover:text-slate-300'
          }`}
        >
          Mes tickets
        </button>
        <button
          onClick={() => setActiveTab('new')}
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === 'new'
              ? 'text-purple-400 border-b-2 border-purple-400'
              : 'text-slate-400 hover:text-slate-300'
          }`}
        >
          Nouveau ticket
        </button>
      </div>

      {/* Messages */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
          <p className="text-sm text-red-400">{error}</p>
        </div>
      )}
      {success && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-3 flex items-center gap-2">
          <CheckCircle className="w-5 h-5 text-emerald-400 flex-shrink-0" />
          <p className="text-sm text-emerald-400">{success}</p>
        </div>
      )}

      {/* Content */}
      {activeTab === 'new' ? (
        <div className="bg-slate-800 rounded-xl p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-purple-600/20 rounded-full flex items-center justify-center">
              <Plus className="w-5 h-5 text-purple-400" />
            </div>
            <div>
              <h3 className="font-semibold text-white">Créer un ticket</h3>
              <p className="text-slate-400 text-sm">Notre équipe vous répondra rapidement</p>
            </div>
          </div>

          <form onSubmit={handleCreateTicket} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-white mb-2">Sujet</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Ex: Problème lors de l'ajout d'un vinyle"
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 text-white focus:border-purple-500 focus:outline-none"
                required
                disabled={isLoading}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-white mb-2">Catégorie</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TicketCategory)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 text-white focus:border-purple-500 focus:outline-none"
                disabled={isLoading}
              >
                <option value="question">Question</option>
                <option value="bug">Bug</option>
                <option value="subscription">Abonnement</option>
                <option value="other">Autre</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-white mb-2">Message</label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Décrivez votre problème ou votre question..."
                rows={6}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2 text-white placeholder-slate-400 focus:border-purple-500 focus:outline-none resize-none"
                required
                disabled={isLoading}
              />
            </div>

            <button
              type="submit"
              disabled={!subject.trim() || !message.trim() || isLoading}
              className="w-full py-2.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {isLoading ? 'Envoi...' : 'Envoyer le ticket'}
            </button>
          </form>
        </div>
      ) : (
        <div>
          {isLoading && tickets.length === 0 ? (
            <div className="text-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-purple-500 mx-auto" />
              <p className="text-slate-400 mt-2">Chargement...</p>
            </div>
          ) : tickets.length === 0 ? (
            <div className="text-center py-12 bg-slate-800/50 rounded-lg border border-slate-700">
              <MessageSquare className="w-16 h-16 text-slate-600 mx-auto mb-4" />
              <p className="text-slate-400 mb-4">Aucun ticket pour le moment</p>
              <button
                onClick={() => setActiveTab('new')}
                className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg inline-flex items-center gap-2 transition-colors"
              >
                <Plus className="w-4 h-4" />
                Créer un ticket
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {tickets.map((ticket) => (
                <button
                  key={ticket.id}
                  onClick={() => handleOpenTicket(ticket)}
                  className="w-full bg-slate-800 hover:bg-slate-750 rounded-lg p-4 text-left transition-colors border border-slate-700 hover:border-slate-600"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <h3 className="font-medium text-white mb-1">{ticket.subject}</h3>
                      <p className="text-sm text-slate-400 line-clamp-2">{ticket.message}</p>
                      <div className="flex items-center gap-3 mt-2">
                        <span className={`px-2 py-0.5 rounded text-xs border ${STATUS_COLORS[ticket.status]}`}>
                          {STATUS_LABELS[ticket.status]}
                        </span>
                        <span className="text-xs text-slate-500">{CATEGORY_LABELS[ticket.category]}</span>
                        <span className="text-xs text-slate-500 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {new Date(ticket.createdAt).toLocaleDateString('fr-FR')}
                        </span>
                        {(ticket.replies?.length ?? 0) > 0 && (
                          <span className="text-xs text-purple-400">
                            {ticket.replies.length} réponse{ticket.replies.length > 1 ? 's' : ''}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
