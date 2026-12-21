import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { Wrench, Mail, LogOut, UserCircle } from 'lucide-react';
import { useAuth } from '@/shared/auth/AuthContext';

export const UserAvatarMenu: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [isOpen]);

  const source = (user?.displayName && user.displayName.length > 0)
    ? user.displayName
    : (user?.email ?? '?');
  const initials = source.charAt(0).toUpperCase();

  const handleNavigate = (path: string) => {
    setIsOpen(false);
    navigate(path);
  };

  const handleLogout = () => {
    setIsOpen(false);
    logout();
  };

  return (
    <div ref={ref} data-testid="user-avatar-menu" className="relative">
      <button
        data-testid="avatar-button"
        aria-label="Ouvrir le menu profil"
        onClick={() => setIsOpen(prev => !prev)}
        className="w-9 h-9 rounded-full bg-amber-500 hover:bg-amber-400 text-white font-semibold flex items-center justify-center transition-colors"
      >
        {initials}
      </button>

      <div
        data-testid="avatar-dropdown"
        hidden={!isOpen}
        className="absolute right-0 mt-2 w-44 bg-slate-800 border border-slate-700 rounded-lg shadow-lg overflow-hidden z-50"
      >
        <button
          onClick={() => handleNavigate('/my-page')}
          data-testid="avatar-link-my-page"
          className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-slate-200 hover:bg-slate-700 transition-colors"
        >
          <UserCircle size={16} />
          Ma Page
        </button>
        <button
          onClick={() => handleNavigate('/tools')}
          data-testid="avatar-link-tools"
          className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-slate-200 hover:bg-slate-700 transition-colors"
        >
          <Wrench size={16} />
          Outils
        </button>
        <button
          onClick={() => handleNavigate('/contact')}
          data-testid="avatar-link-contact"
          className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-slate-200 hover:bg-slate-700 transition-colors"
        >
          <Mail size={16} />
          Aide
        </button>
        <button
          onClick={handleLogout}
          data-testid="avatar-link-logout"
          className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-red-400 hover:bg-slate-700 transition-colors"
        >
          <LogOut size={16} />
          Déconnexion
        </button>
      </div>
    </div>
  );
};
