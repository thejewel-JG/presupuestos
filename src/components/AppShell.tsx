import React, { useMemo, useState } from 'react';
import {
  Bell,
  Bot,
  Calendar,
  Database,
  FileText,
  HardHat,
  Layers,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  PieChart,
  Plus,
  Search,
  Settings,
  SunMoon,
  Users,
  X,
} from 'lucide-react';
import { useObraFlow } from '@/src/context/ObraFlowContext';
import { CARLOS_AVATAR_URL } from '@/src/data/seedData';
import { SafeImage } from '@/src/components/SafeImage';
import type { AppRoute } from '@/src/types/obraflow';

interface NavGroup {
  label: string;
  items: Array<{
    id: string;
    label: string;
    route: AppRoute;
    icon: React.ComponentType<{ className?: string }>;
    isNotification?: boolean;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'GENERAL',
    items: [
      { id: 'dashboard', label: 'Inicio', route: 'dashboard', icon: LayoutDashboard },
      { id: 'ai-generator', label: 'Asistente IA', route: 'ai-generator', icon: Bot },
      { id: 'calendar', label: 'Calendario', route: 'calendar', icon: Calendar },
      { id: 'notifications', label: 'Notificaciones', route: 'dashboard', icon: Bell, isNotification: true },
    ],
  },
  {
    label: 'COMERCIAL',
    items: [
      { id: 'editor', label: 'Presupuestos', route: 'editor', icon: FileText },
      { id: 'clients', label: 'Clientes', route: 'clients', icon: Users },
    ],
  },
  {
    label: 'OBRAS Y RECURSOS',
    items: [
      { id: 'works', label: 'Mis obras', route: 'works', icon: HardHat },
      { id: 'price-base', label: 'Base de precios', route: 'price-base', icon: Database },
    ],
  },
  {
    label: 'FINANZAS',
    items: [
      { id: 'finance', label: 'Facturas y Gastos', route: 'finance', icon: PieChart },
    ],
  },
  {
    label: 'CONFIGURACIÓN',
    items: [{ id: 'settings', label: 'Mi empresa y Plan', route: 'settings', icon: Settings }],
  },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    route,
    navigate,
    toggleDarkMode,
    activeCompany,
    setActiveCompany,
    userSettings,
    globalSearch,
    setGlobalSearch,
    user,
    signInWithGoogle,
    signOutUser,
    budgets,
    works,
    invoices,
    showToast,
  } = useObraFlow();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const notifications = useMemo(() => {
    const list: Array<{
      id: string;
      title: string;
      subtitle: string;
      tone: 'error' | 'success' | 'neutral';
      route: AppRoute;
      budgetId?: string;
    }> = [];

    for (const w of works) {
      if (w.status === 'desviacion' || (w.plannedCost > 0 && w.actualCost > w.plannedCost * 1.08)) {
        const pct = Math.round(((w.actualCost - w.plannedCost) / Math.max(1, w.plannedCost)) * 100);
        list.push({
          id: `notif-work-${w.id}`,
          title: `Desviación +${pct} % en ${w.code}`,
          subtitle: `${w.clientName} · ${w.title}`,
          tone: 'error',
          route: w.budgetId ? 'editor' : 'works',
          budgetId: w.budgetId || undefined,
        });
      }
    }

    for (const b of budgets) {
      if (b.status === 'aceptado') {
        list.push({
          id: `notif-bud-${b.id}`,
          title: `Presupuesto ${b.code} aceptado`,
          subtitle: `${b.clientName}${b.clientSignedName ? ` · Firmado por ${b.clientSignedName}` : ''}`,
          tone: 'success',
          route: 'editor',
          budgetId: b.id,
        });
      } else if (b.status === 'visualizado') {
        list.push({
          id: `notif-view-${b.id}`,
          title: `${b.clientName} abrió ${b.code}`,
          subtitle: b.title,
          tone: 'neutral',
          route: 'editor',
          budgetId: b.id,
        });
      }
    }

    for (const inv of invoices) {
      if (inv.status === 'pendiente' || inv.status === 'vencida') {
        list.push({
          id: `notif-inv-${inv.id}`,
          title: `Factura ${inv.code} ${inv.status}`,
          subtitle: `${inv.clientName} · Vence ${inv.dueDate}`,
          tone: inv.status === 'vencida' ? 'error' : 'neutral',
          route: 'finance',
        });
      }
    }
    return list.slice(0, 8);
  }, [works, budgets, invoices]);

  const handleNavClick = (itemId: string, targetRoute: AppRoute) => {
    if (itemId === 'notifications') {
      setNotifOpen((prev) => !prev);
      return;
    }
    setMobileOpen(false);
    navigate(targetRoute);
  };

  const renderSidebarContent = (isMobile = false) => (
    <div className="p-4 flex flex-col gap-5 h-full overflow-y-auto">
      <div className="flex items-center justify-between px-2">
        <button
          type="button"
          onClick={() => navigate('landing')}
          className="flex items-center gap-2.5 cursor-pointer"
        >
          <span className="w-8 h-8 rounded bg-light-primary flex items-center justify-center text-light-on-primary shrink-0">
            <Layers className="w-4 h-4" />
          </span>
          {(!collapsed || isMobile) && (
            <span className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
              ObraFlow
            </span>
          )}
        </button>
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Cerrar menú"
            className="p-1.5 rounded text-light-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label="Plegar menú lateral"
            className="p-1.5 rounded text-light-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low cursor-pointer font-label text-label-sm"
          >
            {collapsed ? '→' : '←'}
          </button>
        )}
      </div>

      <nav className="flex flex-col gap-5" aria-label="Menú principal">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="flex flex-col gap-1">
            {(!collapsed || isMobile) && (
              <span className="px-2.5 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {group.label}
              </span>
            )}
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = !item.isNotification && route === item.route;
              const badgeCount = item.isNotification ? notifications.length : 0;

              return (
                <button
                  key={item.id}
                  type="button"
                  title={collapsed && !isMobile ? item.label : undefined}
                  onClick={() => handleNavClick(item.id, item.route)}
                  className={`flex items-center justify-between px-2.5 py-2 rounded font-label text-label-md transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
                  </span>
                  {badgeCount > 0 && (!collapsed || isMobile) && (
                    <span className="px-1.5 py-0.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-sm">
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>
    </div>
  );

  return (
    <div className="bg-light-background dark:bg-dark-background text-light-on-background dark:text-dark-on-background font-body antialiased min-h-screen flex">
      {/* Sidebar desktop */}
      <aside
        className={`${
          collapsed ? 'w-20' : 'w-64'
        } hidden lg:flex shrink-0 bg-light-surface-container-lowest dark:bg-dark-surface border-r border-light-outline-variant dark:border-dark-outline-variant min-h-screen flex-col justify-between transition-all duration-state-change no-print`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 bg-light-surface-container-lowest dark:bg-dark-surface border-r border-light-outline-variant dark:border-dark-outline-variant min-h-screen">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Contenido principal */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-light-surface-container-lowest dark:bg-dark-surface border-b border-light-outline-variant dark:border-dark-outline-variant px-4 lg:px-6 flex items-center justify-between gap-4 no-print relative">
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Abrir menú"
              className="lg:hidden p-2 rounded text-light-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex-1 relative flex items-center">
              <Search className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-3 pointer-events-none" />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Buscar presupuestos, clientes, obras..."
                className="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low pl-9 pr-3 py-1.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus:border-light-primary"
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <select
              aria-label="Selector de empresa"
              value={activeCompany}
              onChange={(e) => {
                setActiveCompany(e.target.value);
                showToast(`Empresa activa: ${e.target.value}`);
              }}
              className="hidden sm:block rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-3 py-1.5 font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
            >
              {userSettings.companies.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label="Cambiar modo claro/oscuro"
              className="w-9 h-9 rounded flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low cursor-pointer"
            >
              <SunMoon className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => navigate('ai-generator')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-tertiary font-label text-label-md shadow-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Creación rápida</span>
            </button>

            {user ? (
              <div className="flex items-center gap-2">
                <SafeImage
                  src={user.photoURL || CARLOS_AVATAR_URL}
                  alt={user.displayName || 'Usuario'}
                  fallbackType="avatar"
                  className="w-9 h-9 rounded-full object-cover border border-light-outline-variant dark:border-dark-outline-variant"
                />
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  title="Cerrar sesión"
                  aria-label="Cerrar sesión"
                  className="w-9 h-9 rounded flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                title="Conectar cuenta Google para guardar en la nube"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low font-label text-label-md cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5 text-light-primary dark:text-dark-primary" />
                <span className="hidden md:inline">Iniciar sesión</span>
              </button>
            )}
          </div>

          {/* Popover de notificaciones reales */}
          {notifOpen && (
            <div className="absolute right-6 top-16 z-50 w-80 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl shadow-lg p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Notificaciones ({notifications.length})
                </span>
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  aria-label="Cerrar notificaciones"
                  className="text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {notifications.length === 0 ? (
                <p className="font-body text-body-sm text-light-on-surface-variant py-2">
                  No tienes alertas pendientes.
                </p>
              ) : (
                <div className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant font-body text-body-sm">
                  {notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate(n.route, n.budgetId);
                      }}
                      className="w-full text-left py-2 hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container rounded px-1 cursor-pointer"
                    >
                      <p
                        className={`font-medium ${
                          n.tone === 'error'
                            ? 'text-light-error dark:text-dark-error'
                            : n.tone === 'success'
                              ? 'text-success'
                              : 'text-light-on-surface dark:text-dark-on-surface'
                        }`}
                      >
                        {n.title}
                      </p>
                      <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {n.subtitle}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </header>

        {children}
      </div>
    </div>
  );
};
