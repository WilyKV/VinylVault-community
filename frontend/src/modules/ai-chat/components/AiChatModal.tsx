import { useState, useRef, useEffect, useCallback } from 'react';
import { useFocusTrap } from '@/shared/hooks/useFocusTrap';
import { X, Send, Sparkles, Loader2, Search, Plus, Check, ExternalLink, AlertCircle, ShieldAlert } from 'lucide-react';

const AI_CONSENT_KEY = 'vinylvault_ai_consent';
import { aiChatApi, type AiSuggestion, type AiPreferences, type AiBudgetInfo, type AiChoice, type ChatMessage } from '@/modules/ai-chat/api/aiChatApi';
import apiClient from '@/shared/api/client';
import type { CreateVinylRequest, VinylRecord } from '@/shared/types/vinyl';
import { RecordStatus } from '@/shared/types/vinyl';
import type { DiscogsSearchResult, DiscogsRelease } from '@/shared/types/discogs';
import { DiscogsCredit } from '@/shared/ui/DiscogsCredit';

interface AiChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (vinyl: CreateVinylRequest) => Promise<VinylRecord>;
}

interface DisplayMessage {
  role: 'user' | 'assistant';
  content: string;
  suggestions?: AiSuggestion[];
  preferences?: AiPreferences;
  choices?: AiChoice[];
}

interface SuggestionDiscogsState {
  isSearching: boolean;
  result: DiscogsSearchResult | null;
  added: boolean;
  adding: boolean;
  error: string | null;
  toastMessage: string | null;
}

export function AiChatModal({ isOpen, onClose, onSave }: AiChatModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  useFocusTrap(modalRef, isOpen, { onEscape: onClose });

  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [conversationHistory, setConversationHistory] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [addedCount, setAddedCount] = useState(0);
  const [suggestionStates, setSuggestionStates] = useState<Map<string, SuggestionDiscogsState>>(new Map());
  const [budgetInfo, setBudgetInfo] = useState<AiBudgetInfo | null>(null);
  const [showAiConsent, setShowAiConsent] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Reset on close
  useEffect(() => {
    if (!isOpen) {
      setMessages([]);
      setConversationHistory([]);
      setInputValue('');
      setIsLoading(false);
      setAddedCount(0);
      setSuggestionStates(new Map());
      setBudgetInfo(null);
    }
  }, [isOpen]);

  // Check AI consent on open
  useEffect(() => {
    if (isOpen) {
      const consent = localStorage.getItem(AI_CONSENT_KEY);
      if (!consent) {
        setShowAiConsent(true);
      }
    }
  }, [isOpen]);

  // Fetch budget info on open
  useEffect(() => {
    if (isOpen) {
      aiChatApi.getUsage().then(setBudgetInfo).catch(() => {});
    }
  }, [isOpen]);

  // Welcome message on open
  useEffect(() => {
    if (isOpen && messages.length === 0) {
      setMessages([{
        role: 'assistant',
        content: 'Bonjour ! Je suis ton assistant musical. Décris-moi ce que tu cherches comme musique, un genre, une ambiance, une époque... et je te proposerai des albums en vinyle !',
      }]);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen, messages.length]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, suggestionStates]);

  const getSuggestionKey = (s: AiSuggestion) => `${s.artist}::${s.title}`;

  const isBudgetExceeded = budgetInfo && budgetInfo.creditsTotal != null && budgetInfo.creditsTotal > 0 && budgetInfo.creditsUsed >= budgetInfo.creditsTotal;

  // Auto-search Discogs for a suggestion with 1 result
  const autoSearchDiscogs = useCallback(async (suggestion: AiSuggestion, preferences?: AiPreferences) => {
    const key = getSuggestionKey(suggestion);
    setSuggestionStates(prev => {
      const next = new Map(prev);
      next.set(key, { isSearching: true, result: null, added: false, adding: false, error: null, toastMessage: null });
      return next;
    });

    try {
      const q = `${suggestion.artist} ${suggestion.title}`;
      const params: Record<string, string | number> = { q, type: 'release', format: 'Vinyl', per_page: 1 };

      // Apply preference filters
      if (preferences?.region === 'france') params.country = 'France';
      else if (preferences?.region === 'europe') params.country = 'Europe';
      if (preferences?.decade) params.year = preferences.decade;

      const response = await apiClient.get('/api/discogs-proxy/search', { params });
      const results: DiscogsSearchResult[] = response.data.results || [];

      setSuggestionStates(prev => {
        const next = new Map(prev);
        next.set(key, {
          isSearching: false,
          result: results[0] || null,
          added: false,
          adding: false,
          error: results.length === 0 ? 'Non trouvé sur Discogs' : null,
          toastMessage: null,
        });
        return next;
      });
    } catch {
      setSuggestionStates(prev => {
        const next = new Map(prev);
        next.set(key, { isSearching: false, result: null, added: false, adding: false, error: 'Erreur de recherche', toastMessage: null });
        return next;
      });
    }
  }, []);

  const handleSend = useCallback(async (overrideText?: string) => {
    const text = (overrideText ?? inputValue).trim();
    if (!text || isLoading || isBudgetExceeded) return;

    if (!overrideText) setInputValue('');
    const userMsg: DisplayMessage = { role: 'user', content: text };
    setMessages(prev => [...prev, userMsg]);
    setIsLoading(true);

    try {
      const result = await aiChatApi.sendMessage(text, conversationHistory);

      // Update budget info from response
      if (result.budgetInfo) {
        setBudgetInfo(result.budgetInfo);
      }

      const assistantMsg: DisplayMessage = {
        role: 'assistant',
        content: result.message,
        suggestions: result.suggestions,
        preferences: result.preferences,
        choices: result.choices,
      };
      setMessages(prev => [...prev, assistantMsg]);

      // Update conversation history for context
      setConversationHistory(prev => [
        ...prev,
        { role: 'user', content: text },
        { role: 'assistant', content: result.message },
      ]);

      // Auto-search Discogs for each suggestion
      if (result.suggestions && result.suggestions.length > 0) {
        for (const suggestion of result.suggestions) {
          autoSearchDiscogs(suggestion, result.preferences);
        }
      }
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string; budgetInfo?: AiBudgetInfo } } };
      const errorMsg = axiosErr?.response?.data?.error === 'ai_budget_exceeded'
        ? 'Vos crédits de propositions musicales mensuels sont épuisés.'
        : 'Désolé, une erreur est survenue. Veuillez réessayer.';
      if (axiosErr?.response?.data?.budgetInfo) {
        setBudgetInfo(axiosErr.response.data.budgetInfo);
      }
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: errorMsg,
      }]);
    } finally {
      setIsLoading(false);
    }
  }, [inputValue, isLoading, conversationHistory, isBudgetExceeded, autoSearchDiscogs]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }, [handleSend]);

  const addFromDiscogs = useCallback(async (suggestion: AiSuggestion, discogsResult: DiscogsSearchResult) => {
    const key = getSuggestionKey(suggestion);

    setSuggestionStates(prev => {
      const next = new Map(prev);
      const current = next.get(key);
      if (current) next.set(key, { ...current, adding: true });
      return next;
    });

    try {
      const response = await apiClient.get(`/api/discogs-proxy/releases/${discogsResult.id}`);
      const release: DiscogsRelease = response.data;

      const artistName = release.artists?.map(a => a.name.replace(/ \(\d+\)$/, '')).join(', ') || suggestion.artist;
      const barcode = release.identifiers?.find(i => i.type === 'Barcode')?.value;

      const vinylData: CreateVinylRequest = {
        title: release.title || suggestion.title,
        artist: artistName,
        year: release.year || suggestion.year || undefined,
        label: release.labels?.[0]?.name,
        genre: [...(release.genres || []), ...(release.styles || [])].slice(0, 3).join(', ') || undefined,
        coverUrl: release.images?.[0]?.uri,
        estimatedPrice: release.lowest_price,
        discogsId: release.id,
        barcode,
        status: RecordStatus.WISHLIST,
        tracks: release.tracklist
          ?.filter(t => t.title && t.position)
          .map(t => ({ position: t.position, title: t.title, duration: t.duration || undefined })),
      };

      await onSave(vinylData);

      setSuggestionStates(prev => {
        const next = new Map(prev);
        const current = next.get(key);
        if (current) {
          next.set(key, { ...current, adding: false, added: true, toastMessage: `${artistName} - ${release.title || suggestion.title} ajouté !` });
        }
        return next;
      });
      setAddedCount(c => c + 1);

      // Clear toast after 3s
      setTimeout(() => {
        setSuggestionStates(prev => {
          const next = new Map(prev);
          const current = next.get(key);
          if (current) next.set(key, { ...current, toastMessage: null });
          return next;
        });
      }, 3000);
    } catch {
      setSuggestionStates(prev => {
        const next = new Map(prev);
        const current = next.get(key);
        if (current) next.set(key, { ...current, adding: false });
        return next;
      });
    }
  }, [onSave]);

  if (!isOpen) return null;

  // Budget gauge colors
  const budgetPercentage = budgetInfo?.percentage ?? 0;
  const budgetColor = budgetPercentage >= 90 ? 'bg-red-500' : budgetPercentage >= 70 ? 'bg-yellow-500' : 'bg-emerald-500';

  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-end sm:items-center justify-center">
      {/* AI Consent overlay */}
      {showAiConsent && (
        <div className="absolute inset-0 bg-black/80 z-10 flex items-center justify-center p-4">
          <div className="bg-slate-800 rounded-xl p-6 max-w-md w-full border border-purple-700/40">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 bg-purple-600/20 rounded-lg">
                <ShieldAlert className="w-6 h-6 text-purple-400" />
              </div>
              <h3 className="text-lg font-bold text-white">Assistant IA - Transfert de données</h3>
            </div>
            <p className="text-slate-300 text-sm mb-3">
              Les messages que vous envoyez à l'assistant IA seront transmis à <strong className="text-white">OpenAI</strong> (USA) pour traitement.
            </p>
            <p className="text-slate-400 text-sm mb-4">
              OpenAI s'engage à respecter le RGPD via un accord de traitement (DPA). Vos données ne sont pas utilisées pour entraîner les modèles si vous avez accepté leur politique de confidentialité.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => { localStorage.setItem(AI_CONSENT_KEY, 'true'); setShowAiConsent(false); }}
                className="flex-1 py-2.5 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-sm font-medium transition-colors"
              >
                J'accepte et je continue
              </button>
              <button
                onClick={onClose}
                className="flex-1 py-2.5 bg-slate-700 hover:bg-slate-600 text-white rounded-lg text-sm font-medium transition-colors"
              >
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}

      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        className="bg-slate-800 w-full sm:max-w-2xl sm:rounded-xl max-h-[90vh] flex flex-col rounded-t-xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-700">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <Sparkles className="w-5 h-5 text-purple-400 flex-shrink-0" />
            <h2 className="text-lg font-semibold text-white">Assistant IA</h2>
            {addedCount > 0 && (
              <span className="text-xs bg-emerald-600/20 text-emerald-400 px-2 py-0.5 rounded-full">
                {addedCount} ajouté{addedCount > 1 ? 's' : ''}
              </span>
            )}
          </div>
          {/* Budget gauge */}
          {budgetInfo && budgetInfo.creditsTotal != null && budgetInfo.creditsTotal > 0 && (
            <div className="flex items-center gap-2 mx-3">
              <div className="w-20 bg-slate-700 rounded-full h-2 overflow-hidden">
                <div className={`h-full rounded-full transition-all ${budgetColor}`} style={{ width: `${Math.min(100, budgetPercentage)}%` }} />
              </div>
              <span className="text-[10px] text-slate-400 whitespace-nowrap">
                {budgetInfo.creditsUsed}/{budgetInfo.creditsTotal} propositions
              </span>
            </div>
          )}
          <button onClick={onClose} className="p-1.5 hover:bg-slate-700 rounded-lg transition-colors flex-shrink-0" aria-label="Fermer">
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0">
          {messages.map((msg, index) => (
            <div key={index}>
              <div className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] rounded-xl px-4 py-2.5 ${
                  msg.role === 'user'
                    ? 'bg-amber-600/20 border border-amber-600/30 text-amber-100'
                    : 'bg-slate-700/50 text-slate-200'
                }`}>
                  <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                </div>
              </div>

              {/* Suggestions with auto-search results */}
              {msg.suggestions && msg.suggestions.length > 0 && (
                <div className="mt-3 space-y-2 ml-0">
                  {msg.suggestions.map((suggestion) => {
                    const key = getSuggestionKey(suggestion);
                    const state = suggestionStates.get(key);

                    return (
                      <div key={key} className="bg-slate-700/70 rounded-lg overflow-hidden border border-slate-600">
                        {/* Suggestion info */}
                        <div className="p-3">
                          <p className="text-sm font-medium text-white">
                            {suggestion.artist} - <span className="text-slate-300">{suggestion.title}</span>
                            {suggestion.year && <span className="text-slate-400 text-xs ml-1">({suggestion.year})</span>}
                          </p>
                          {suggestion.reason && (
                            <p className="text-xs text-slate-400 mt-0.5 italic">"{suggestion.reason}"</p>
                          )}
                        </div>

                        {/* Loading skeleton */}
                        {state?.isSearching && (
                          <div className="px-3 pb-3">
                            <div className="flex items-center gap-3 animate-pulse">
                              <div className="w-12 h-12 bg-slate-600 rounded" />
                              <div className="flex-1">
                                <div className="h-3 bg-slate-600 rounded w-2/3 mb-2" />
                                <div className="h-2 bg-slate-600 rounded w-1/3" />
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Discogs result (single) */}
                        {state && !state.isSearching && state.result && (
                          <div className="px-3 pb-3">
                            <div className="flex items-center gap-3">
                              <div className="w-12 h-12 rounded bg-slate-600 flex-shrink-0 overflow-hidden">
                                {state.result.thumb ? (
                                  <img src={state.result.thumb} alt="" className="w-full h-full object-cover" />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center">
                                    <ExternalLink className="w-4 h-4 text-slate-500" />
                                  </div>
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-xs text-slate-300 truncate">{state.result.title}</p>
                                <p className="text-[10px] text-slate-500">
                                  {state.result.year && `${state.result.year}`}{state.result.label?.[0] && ` · ${state.result.label[0]}`}
                                </p>
                                <DiscogsCredit releaseId={state.result.id} />
                              </div>
                            </div>

                            {/* Add button */}
                            <button
                              onClick={() => addFromDiscogs(suggestion, state.result!)}
                              disabled={state.added || state.adding}
                              className={`mt-2 w-full py-2 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
                                state.added
                                  ? 'bg-emerald-600/20 text-emerald-400 cursor-default'
                                  : state.adding
                                  ? 'bg-slate-600 text-slate-400 cursor-wait'
                                  : 'bg-amber-600 hover:bg-amber-500 text-white'
                              }`}
                            >
                              {state.adding ? (
                                <><Loader2 className="w-4 h-4 animate-spin" /> Ajout en cours...</>
                              ) : state.added ? (
                                <><Check className="w-4 h-4" /> Ajouté !</>
                              ) : (
                                <><Plus className="w-4 h-4" /> Ajouter à ma wishlist</>
                              )}
                            </button>

                            {/* Toast notification */}
                            {state.toastMessage && (
                              <div className="mt-2 text-xs text-emerald-400 bg-emerald-600/10 rounded px-2 py-1 text-center">
                                {state.toastMessage}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Not found */}
                        {state?.error && (
                          <div className="px-3 pb-3">
                            <p className="text-xs text-slate-500">{state.error}</p>
                          </div>
                        )}

                        {/* Manual search fallback if no auto-search */}
                        {!state && (
                          <div className="px-3 pb-3">
                            <button
                              onClick={() => autoSearchDiscogs(suggestion, msg.preferences)}
                              className="flex items-center gap-1.5 text-xs text-purple-400 hover:text-purple-300 transition-colors"
                            >
                              <Search className="w-3.5 h-3.5" />
                              Rechercher sur Discogs
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Clickable choices */}
              {msg.choices && msg.choices.length > 0 && !isLoading && (
                <div className="mt-2 flex flex-wrap gap-2 ml-0">
                  {msg.choices.map((choice, ci) => (
                    <button
                      key={ci}
                      onClick={() => handleSend(choice.value)}
                      className="px-3 py-1.5 bg-purple-600/20 border border-purple-500/30 text-purple-300 rounded-full text-sm hover:bg-purple-600/30 hover:border-purple-500/50 transition-colors"
                    >
                      {choice.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}

          {/* Typing indicator */}
          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-slate-700/50 rounded-xl px-4 py-3">
                <div className="flex gap-1.5">
                  <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Budget exceeded message */}
        {isBudgetExceeded && (
          <div className="px-4 py-2 bg-red-500/10 border-t border-red-500/30 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
            <p className="text-xs text-red-400">Crédits IA mensuels épuisés. Revenez le mois prochain !</p>
          </div>
        )}

        {/* Input */}
        <div className="border-t border-slate-700 p-4">
          <div className="flex gap-2">
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={isBudgetExceeded ? 'Crédits IA épuisés...' : 'Décris ce que tu cherches...'}
              className="flex-1 px-4 py-2.5 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
              disabled={isLoading || !!isBudgetExceeded}
            />
            <button
              onClick={() => handleSend()}
              disabled={!inputValue.trim() || isLoading || !!isBudgetExceeded}
              className="px-4 py-2.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
              aria-label="Envoyer le message"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
