import React, { useState, useEffect, useRef } from 'react';
import { Search, Command, FileText, Building2, Wallet, User, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const OmniSearch = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (isOpen && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 100);
    } else {
      setQuery('');
      setResults([]);
    }
  }, [isOpen]);

  useEffect(() => {
    if (query.trim().length >= 2) {
      setLoading(true);
      const timer = setTimeout(() => {
        fetch(`http://localhost:8000/api/omni-search/?q=${encodeURIComponent(query)}`, {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          }
        })
          .then(res => res.json())
          .then(data => {
            setResults(data.results || []);
            setLoading(false);
          })
          .catch(err => {
            console.error(err);
            setLoading(false);
          });
      }, 300);
      return () => clearTimeout(timer);
    } else {
      setResults([]);
      setLoading(false);
    }
  }, [query]);

  if (!isOpen) return null;

  const handleSelect = (url: string) => {
    setIsOpen(false);
    navigate(url);
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'project': return <FileText className="w-5 h-5 text-blue-500" />;
      case 'company': return <Building2 className="w-5 h-5 text-purple-500" />;
      case 'budget': return <Wallet className="w-5 h-5 text-emerald-500" />;
      case 'user': return <User className="w-5 h-5 text-amber-500" />;
      default: return <Search className="w-5 h-5 text-slate-400" />;
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-start justify-center pt-[10vh]">
      <div 
        className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center p-4 border-b border-slate-100">
          <Search className="w-5 h-5 text-slate-400 ml-2" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск по проектам, бюджетам, компаниям..."
            className="flex-1 bg-transparent border-none outline-none px-4 text-base text-enterprise-navy placeholder:text-slate-400"
          />
          <div className="flex items-center gap-1 bg-slate-100 px-2 py-1 rounded text-[10px] font-bold text-slate-500">
            <Command className="w-3 h-3" /> ESC
          </div>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2">
          {loading ? (
            <div className="p-4 text-center text-sm text-slate-400">Поиск...</div>
          ) : results.length > 0 ? (
            <div className="flex flex-col gap-1">
              {results.map((res, i) => (
                <button
                  key={i}
                  onClick={() => handleSelect(res.url)}
                  className="flex items-center gap-4 p-3 hover:bg-slate-50 rounded-xl transition-colors text-left group w-full"
                >
                  <div className="p-2 bg-slate-100 rounded-lg group-hover:bg-white group-hover:shadow-sm transition-all">
                    {getIcon(res.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-enterprise-navy truncate">{res.title}</p>
                    <p className="text-xs text-slate-500 truncate">{res.subtitle}</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-blue-500 opacity-0 group-hover:opacity-100 transition-all" />
                </button>
              ))}
            </div>
          ) : query.length >= 2 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-bold text-enterprise-navy mb-1">Ничего не найдено</p>
              <p className="text-xs text-slate-500">Попробуйте изменить запрос</p>
            </div>
          ) : (
            <div className="p-8 text-center">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Начните вводить текст для поиска</p>
            </div>
          )}
        </div>
      </div>
      
      {/* Invisible overlay for clicking outside */}
      <div className="absolute inset-0 z-[-1]" onClick={() => setIsOpen(false)} />
    </div>
  );
};
