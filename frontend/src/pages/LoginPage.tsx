import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { LayoutDashboard, Lock, Mail, Loader2 } from 'lucide-react';

const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
    } catch (err) {
      setError('Неверный логин или пароль');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 font-sans">
      <div className="max-w-md w-full">
        <div className="text-center mb-10">
          <div className="w-16 h-16 bg-enterprise-navy rounded-2xl flex items-center justify-center shadow-2xl shadow-blue-900/20 mx-auto mb-6">
            <LayoutDashboard className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-3xl font-black text-enterprise-navy uppercase tracking-tighter mb-2">Gosplan</h1>
          <p className="text-slate-400 font-bold uppercase text-[10px] tracking-widest">Система управления инвестиционным портфелем</p>
        </div>

        <div className="bg-white p-10 rounded-3xl shadow-xl border border-slate-100">
          <h2 className="text-xl font-black text-enterprise-navy uppercase tracking-tight mb-8">Вход в систему</h2>
          
          {error && (
            <div className="mb-6 p-4 bg-rose-50 border border-rose-100 rounded-xl text-rose-600 text-xs font-bold animate-in fade-in slide-in-from-top-2">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block ml-1">Email</label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-bold text-enterprise-navy focus:bg-white focus:border-blue-500 outline-none transition-all"
                  placeholder="name@company.kz"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block ml-1">Пароль</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-bold text-enterprise-navy focus:bg-white focus:border-blue-500 outline-none transition-all"
                  placeholder="••••••••"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 bg-enterprise-navy text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-900/20 hover:bg-blue-900 transition-all active:scale-95 flex items-center justify-center gap-3"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Войти в систему'}
            </button>
          </form>

          <div className="mt-10 pt-8 border-t border-slate-50 flex flex-col gap-4">
             <button className="text-[10px] font-black text-slate-500 uppercase tracking-widest hover:text-blue-600 transition-colors">Забыли пароль?</button>
             <div className="flex items-center gap-2 text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                <div className="h-[1px] flex-1 bg-slate-100" />
                <span>Демо-доступ</span>
                <div className="h-[1px] flex-1 bg-slate-100" />
             </div>
             <div className="grid grid-cols-3 gap-2">
                <button onClick={() => { setEmail('initiator@sk.kz'); setPassword('password'); }} className="p-2 bg-slate-50 rounded-lg text-[8px] font-black uppercase text-slate-600 hover:bg-blue-50 hover:text-blue-600 transition-all border border-transparent hover:border-blue-100">Инициатор</button>
                <button onClick={() => { setEmail('boss@sk.kz'); setPassword('password'); }} className="p-2 bg-slate-50 rounded-lg text-[8px] font-black uppercase text-slate-600 hover:bg-blue-50 hover:text-blue-600 transition-all border border-transparent hover:border-blue-100">Руководитель</button>
                <button onClick={() => { setEmail('admin@sk.kz'); setPassword('password'); }} className="p-2 bg-slate-50 rounded-lg text-[8px] font-black uppercase text-slate-600 hover:bg-blue-50 hover:text-blue-600 transition-all border border-transparent hover:border-blue-100">Админ</button>
             </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
