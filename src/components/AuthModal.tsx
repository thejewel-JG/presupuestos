import React, { useState } from 'react';
import { Loader2, Lock, Mail, User, Building2, X } from 'lucide-react';
import { useObraFlow } from '@/src/context/ObraFlowContext';

export const AuthModal: React.FC = () => {
  const { authModalOpen, closeAuthModal, loginWithEmail, registerWithEmail } = useObraFlow();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!authModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        await loginWithEmail(email, password);
      } else {
        await registerWithEmail(email, password, displayName, companyName);
      }
      closeAuthModal();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo completar la autenticación.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-6 shadow-xl flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
              {mode === 'login' ? 'Iniciar sesión en ObraFlow' : 'Crear cuenta profesional'}
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {mode === 'login'
                ? 'Accede a tus presupuestos, obras y base de datos.'
                : 'Guarda tus datos en la base de datos de tu empresa.'}
            </p>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            aria-label="Cerrar"
            className="p-1.5 rounded hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`py-1.5 rounded font-label text-label-md cursor-pointer ${
              mode === 'login'
                ? 'bg-light-surface-container-lowest dark:bg-dark-surface shadow-sm text-light-primary'
                : 'text-light-on-surface-variant'
            }`}
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`py-1.5 rounded font-label text-label-md cursor-pointer ${
              mode === 'register'
                ? 'bg-light-surface-container-lowest dark:bg-dark-surface shadow-sm text-light-primary'
                : 'text-light-on-surface-variant'
            }`}
          >
            Crear cuenta
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-body text-body-sm">
            {error}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-3">
          {mode === 'register' && (
            <>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Nombre completo</span>
                <div className="relative flex items-center">
                  <User className="w-4 h-4 text-light-on-surface-variant absolute left-3" />
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Ej. Carlos Mendoza"
                    className="w-full rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background pl-9 pr-3 py-2 font-body text-body-md"
                  />
                </div>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Nombre de empresa</span>
                <div className="relative flex items-center">
                  <Building2 className="w-4 h-4 text-light-on-surface-variant absolute left-3" />
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Ej. Reformas Levante S.L."
                    className="w-full rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background pl-9 pr-3 py-2 font-body text-body-md"
                  />
                </div>
              </label>
            </>
          )}

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Correo electrónico</span>
            <div className="relative flex items-center">
              <Mail className="w-4 h-4 text-light-on-surface-variant absolute left-3" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="correo@empresa.es"
                className="w-full rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background pl-9 pr-3 py-2 font-body text-body-md"
              />
            </div>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm">Contraseña</span>
            <div className="relative flex items-center">
              <Lock className="w-4 h-4 text-light-on-surface-variant absolute left-3" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                className="w-full rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background pl-9 pr-3 py-2 font-body text-body-md"
              />
            </div>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="mt-2 w-full py-2.5 rounded-lg bg-light-primary text-light-on-primary hover:bg-light-tertiary disabled:opacity-60 font-label text-label-lg flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{mode === 'login' ? 'Entrar' : 'Crear cuenta y entrar'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
