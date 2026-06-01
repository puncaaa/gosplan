import React, { useState } from 'react';
import { ShieldCheck, Loader2, X, FileKey2, KeyRound } from 'lucide-react';
import { cn } from '../../lib/utils';

interface ESignatureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSign: (hash: string) => void;
  documentTitle?: string;
}

export const ESignatureModal: React.FC<ESignatureModalProps> = ({ isOpen, onClose, onSign, documentTitle }) => {
  const [step, setStep] = useState(1);
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSelectKey = () => {
    setLoading(true);
    // Имитация загрузки ключей из NCALayer
    setTimeout(() => {
      setLoading(false);
      setStep(2);
    }, 800);
  };

  const handleSign = () => {
    if (password !== '123456') {
      setError('Неверный пароль. Попробуйте 123456 (для демо).');
      return;
    }
    setError('');
    setLoading(true);
    // Имитация подписания
    setTimeout(() => {
      setLoading(false);
      const fakeHash = 'SIG-' + Math.random().toString(36).substring(2, 15).toUpperCase() + '-' + Date.now();
      onSign(fakeHash);
    }, 1500);
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col">
        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-6 h-6 text-emerald-600" />
            <h3 className="font-black text-enterprise-navy text-lg tracking-tight">Подписание ЭЦП (NCALayer)</h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {documentTitle && (
            <div className="mb-6 p-4 bg-slate-50 rounded-xl border border-slate-100">
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Документ на подпись</p>
              <p className="text-sm font-bold text-enterprise-navy">{documentTitle}</p>
            </div>
          )}

          {step === 1 ? (
            <div className="text-center py-4">
              <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-4">
                <FileKey2 className="w-8 h-8 text-blue-600" />
              </div>
              <h4 className="font-bold text-enterprise-navy mb-2">Выберите хранилище ключей</h4>
              <p className="text-xs text-slate-500 mb-6">Убедитесь, что приложение NCALayer запущено на вашем компьютере.</p>
              
              <div className="space-y-3">
                <button onClick={handleSelectKey} disabled={loading} className="w-full btn-primary py-3 flex justify-center items-center gap-2">
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Персональный компьютер (Файловая система)"}
                </button>
                <button disabled className="w-full btn-secondary py-3 text-slate-400 bg-slate-50 border-slate-100">
                  Удостоверение личности (eID)
                </button>
              </div>
            </div>
          ) : (
            <div className="py-2">
              <div className="flex items-center gap-3 p-3 border border-emerald-200 bg-emerald-50 rounded-xl mb-6">
                <KeyRound className="w-5 h-5 text-emerald-600 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-emerald-800 truncate">GOSTKNCA_b3d...p12</p>
                  <p className="text-[10px] text-emerald-600 uppercase tracking-wider">Ключ для подписи успешно загружен</p>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">
                    Пароль от хранилища
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Введите пароль (123456)"
                    className={cn(
                      "w-full px-4 py-3 border rounded-xl text-sm focus:outline-none focus:ring-2 transition-all",
                      error ? "border-rose-300 focus:ring-rose-500/20" : "border-slate-200 focus:border-blue-500 focus:ring-blue-500/20"
                    )}
                    autoFocus
                  />
                  {error && <p className="text-xs text-rose-500 font-bold mt-2">{error}</p>}
                </div>

                <div className="flex gap-3 pt-4">
                  <button onClick={() => setStep(1)} className="btn-secondary flex-1 py-2 text-xs">
                    Назад
                  </button>
                  <button onClick={handleSign} disabled={loading || !password} className="btn-primary flex-[2] py-2 text-xs flex justify-center items-center gap-2 bg-emerald-600 hover:bg-emerald-700 border-emerald-600">
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Подписать документ"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
