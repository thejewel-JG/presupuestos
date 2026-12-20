import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  apiRequest,
  getStoredToken,
  setStoredToken,
  type AuthUser,
} from '@/src/lib/api';
import {
  COMPANIES,
  INITIAL_EXPENSE_TICKETS,
  createSeedBudgets,
  createSeedCalendarEvents,
  createSeedClients,
  createSeedInvoices,
  createSeedPriceCatalog,
  createSeedWorks,
} from '@/src/data/seedData';
import {
  addDaysDateEs,
  computeBudgetFinancials,
  formatDateEs,
} from '@/src/lib/formatters';
import type {
  AppRoute,
  Budget,
  BudgetChapter,
  BudgetItem,
  BudgetStatus,
  CalendarEvent,
  Client,
  ExpenseTicket,
  Invoice,
  InvoiceStatus,
  PriceCatalogItem,
  UserCompanySettings,
  WorkProject,
} from '@/src/types/obraflow';

const LOCAL_STORAGE_KEY = 'obraflow_workspace_v2';

interface LocalWorkspaceSnapshot {
  budgets: Budget[];
  clients: Client[];
  works: WorkProject[];
  priceCatalog: PriceCatalogItem[];
  tickets: ExpenseTicket[];
  invoices: Invoice[];
  events: CalendarEvent[];
  settings: UserCompanySettings;
  activeBudgetId: string;
}

const DEFAULT_SETTINGS: UserCompanySettings = {
  companies: [...COMPANIES],
  activeCompany: COMPANIES[0],
  defaultVatRate: 10,
  nif: '',
  address: '',
  phone: '',
  subscriptionPlan: 'Plan Profesional',
  subscriptionStatus: 'demo',
};

function createUid(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function loadLocalSnapshot(): LocalWorkspaceSnapshot {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalWorkspaceSnapshot>;
      if (Array.isArray(parsed.budgets)) {
        return {
          budgets: parsed.budgets,
          clients: Array.isArray(parsed.clients) ? parsed.clients : createSeedClients(),
          works: Array.isArray(parsed.works) ? parsed.works : createSeedWorks(),
          priceCatalog: Array.isArray(parsed.priceCatalog)
            ? parsed.priceCatalog
            : createSeedPriceCatalog(),
          tickets: Array.isArray(parsed.tickets) ? parsed.tickets : INITIAL_EXPENSE_TICKETS,
          invoices: Array.isArray(parsed.invoices) ? parsed.invoices : createSeedInvoices(),
          events: Array.isArray(parsed.events) ? parsed.events : createSeedCalendarEvents(),
          settings: parsed.settings ? { ...DEFAULT_SETTINGS, ...parsed.settings } : DEFAULT_SETTINGS,
          activeBudgetId: parsed.activeBudgetId || parsed.budgets[0]?.id || '',
        };
      }
    }
  } catch {
    // ignore corrupted local storage
  }
  const initialBudgets = createSeedBudgets();
  return {
    budgets: initialBudgets,
    clients: createSeedClients(),
    works: createSeedWorks(),
    priceCatalog: createSeedPriceCatalog(),
    tickets: INITIAL_EXPENSE_TICKETS,
    invoices: createSeedInvoices(),
    events: createSeedCalendarEvents(),
    settings: DEFAULT_SETTINGS,
    activeBudgetId: initialBudgets[0]?.id || '',
  };
}

const ROUTE_TO_HASH: Record<AppRoute, string> = {
  landing: '#/',
  dashboard: '#/panel',
  'ai-generator': '#/ia',
  editor: '#/presupuesto',
  clients: '#/clientes',
  works: '#/obras',
  'price-base': '#/precios',
  finance: '#/finanzas',
  calendar: '#/calendario',
  settings: '#/configuracion',
  portal: '#/portal',
};

function parseHashLocation(): { route: AppRoute; budgetId?: string; portalToken?: string } {
  const hash = window.location.hash || '#/';
  const clean = hash.replace(/^#/, '');
  if (clean.startsWith('/portal/')) {
    const token = clean.slice('/portal/'.length).split('/')[0];
    if (token) return { route: 'portal', portalToken: token };
  }
  if (clean.startsWith('/presupuesto/')) {
    const id = clean.slice('/presupuesto/'.length).split('/')[0];
    return { route: 'editor', budgetId: id || undefined };
  }
  for (const [r, h] of Object.entries(ROUTE_TO_HASH) as Array<[AppRoute, string]>) {
    if (h === `#${clean}`) {
      return { route: r };
    }
  }
  return { route: 'landing' };
}

interface WorkspaceApiResponse {
  settings: UserCompanySettings | null;
  budgets: Budget[];
  clients: Client[];
  works: WorkProject[];
  priceCatalog: PriceCatalogItem[];
  tickets: ExpenseTicket[];
  invoices: Invoice[];
  events: CalendarEvent[];
}

interface ObraFlowContextValue {
  route: AppRoute;
  portalToken: string | null;
  navigate: (nextRoute: AppRoute, budgetId?: string) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  authReady: boolean;
  user: AuthUser | null;
  authModalOpen: boolean;
  closeAuthModal: () => void;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (
    email: string,
    password: string,
    displayName: string,
    companyName: string
  ) => Promise<void>;
  cloudLoading: boolean;
  cloudError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  activeCompany: string;
  setActiveCompany: (company: string) => void;
  userSettings: UserCompanySettings;
  updateUserSettings: (patch: Partial<UserCompanySettings>) => Promise<void>;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  budgets: Budget[];
  activeBudget: Budget | null;
  activeBudgetId: string;
  setActiveBudgetId: (id: string) => void;
  clients: Client[];
  works: WorkProject[];
  priceCatalog: PriceCatalogItem[];
  tickets: ExpenseTicket[];
  invoices: Invoice[];
  events: CalendarEvent[];
  saveBudget: (updated: Budget) => Promise<void>;
  createNewBudget: (newBudget: Budget) => Promise<void>;
  duplicateBudget: (source: Budget) => Promise<Budget>;
  updateBudgetStatus: (
    budgetId: string,
    status: BudgetStatus,
    signedName?: string
  ) => Promise<void>;
  publishClientPortal: (budget: Budget) => Promise<string>;
  deleteBudget: (budgetId: string) => Promise<void>;
  addClient: (client: Omit<Client, 'id' | 'ownerId'>) => Promise<void>;
  updateClient: (client: Client) => Promise<void>;
  deleteClient: (clientId: string) => Promise<void>;
  addWorkProject: (work: Omit<WorkProject, 'id' | 'ownerId'>) => Promise<void>;
  convertBudgetToWork: (budget: Budget) => Promise<WorkProject>;
  updateWorkProject: (work: WorkProject) => Promise<void>;
  updateWorkProgress: (workId: string, progressPercent: number, actualCost: number) => Promise<void>;
  deleteWorkProject: (workId: string) => Promise<void>;
  addPriceCatalogItem: (item: Omit<PriceCatalogItem, 'id' | 'ownerId'>) => Promise<void>;
  updatePriceCatalogItem: (item: PriceCatalogItem) => Promise<void>;
  deletePriceCatalogItem: (itemId: string) => Promise<void>;
  addExpenseTicket: (ticket: Omit<ExpenseTicket, 'id' | 'ownerId'>) => Promise<void>;
  deleteExpenseTicket: (ticketId: string) => Promise<void>;
  addInvoice: (invoice: Omit<Invoice, 'id' | 'ownerId'>) => Promise<void>;
  updateInvoiceStatus: (invoiceId: string, status: InvoiceStatus) => Promise<void>;
  deleteInvoice: (invoiceId: string) => Promise<void>;
  addCalendarEvent: (ev: Omit<CalendarEvent, 'id' | 'ownerId'>) => Promise<void>;
  toggleCalendarEvent: (eventId: string) => Promise<void>;
  deleteCalendarEvent: (eventId: string) => Promise<void>;
  seedCloudDemoData: () => Promise<void>;
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const ObraFlowContext = createContext<ObraFlowContextValue | null>(null);

export const ObraFlowProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialSnapshot = useState<LocalWorkspaceSnapshot>(() => loadLocalSnapshot())[0];
  const initialLoc = useState(() => parseHashLocation())[0];

  const [route, setRoute] = useState<AppRoute>(initialLoc.route);
  const [portalToken, setPortalToken] = useState<string | null>(initialLoc.portalToken || null);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('obraflow_theme') === 'dark';
    } catch {
      return false;
    }
  });
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);

  const [userSettings, setUserSettings] = useState<UserCompanySettings>(initialSnapshot.settings);
  const [globalSearch, setGlobalSearch] = useState('');
  const [budgets, setBudgets] = useState<Budget[]>(initialSnapshot.budgets);
  const [activeBudgetId, setActiveBudgetId] = useState(
    initialLoc.budgetId || initialSnapshot.activeBudgetId
  );
  const [clients, setClients] = useState<Client[]>(initialSnapshot.clients);
  const [works, setWorks] = useState<WorkProject[]>(initialSnapshot.works);
  const [priceCatalog, setPriceCatalog] = useState<PriceCatalogItem[]>(initialSnapshot.priceCatalog);
  const [tickets, setTickets] = useState<ExpenseTicket[]>(initialSnapshot.tickets);
  const [invoices, setInvoices] = useState<Invoice[]>(initialSnapshot.invoices);
  const [events, setEvents] = useState<CalendarEvent[]>(initialSnapshot.events);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3500);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHashLocation();
      setRoute(parsed.route);
      if (parsed.portalToken) setPortalToken(parsed.portalToken);
      if (parsed.budgetId) setActiveBudgetId(parsed.budgetId);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('obraflow_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    if (user) return;
    try {
      const snap: LocalWorkspaceSnapshot = {
        budgets,
        clients,
        works,
        priceCatalog,
        tickets,
        invoices,
        events,
        settings: userSettings,
        activeBudgetId,
      };
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(snap));
    } catch {
      // ignore storage quota
    }
  }, [user, budgets, clients, works, priceCatalog, tickets, invoices, events, userSettings, activeBudgetId]);

  const loadCloudWorkspace = useCallback(async () => {
    setCloudLoading(true);
    setCloudError(null);
    try {
      const data = await apiRequest<WorkspaceApiResponse>('/api/workspace');
      if (data.settings) {
        setUserSettings(data.settings);
      }
      setBudgets(data.budgets);
      setActiveBudgetId((prev) =>
        prev && data.budgets.some((b) => b.id === prev) ? prev : data.budgets[0]?.id || ''
      );
      setClients(data.clients);
      setWorks(data.works);
      setPriceCatalog(data.priceCatalog);
      setTickets(data.tickets);
      setInvoices(data.invoices);
      setEvents(data.events);
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'Error cargando datos de MySQL.');
    } finally {
      setCloudLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setAuthReady(true);
      return;
    }
    void apiRequest<{ user: AuthUser }>('/api/auth/me')
      .then((res) => {
        setUser(res.user);
        setAuthReady(true);
        void loadCloudWorkspace();
      })
      .catch(() => {
        setStoredToken(null);
        setUser(null);
        setAuthReady(true);
      });
  }, [loadCloudWorkspace]);

  const navigate = useCallback((nextRoute: AppRoute, budgetId?: string) => {
    if (budgetId) {
      setActiveBudgetId(budgetId);
    }
    setRoute(nextRoute);
    const nextHash =
      nextRoute === 'editor' && budgetId
        ? `#/presupuesto/${budgetId}`
        : ROUTE_TO_HASH[nextRoute];
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => !prev);
  }, []);

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      const data = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setStoredToken(data.token);
      setUser(data.user);
      await loadCloudWorkspace();
      showToast(`Sesión iniciada como ${data.user.displayName}`);
      if (route === 'landing') {
        navigate('dashboard');
      }
    },
    [loadCloudWorkspace, navigate, route, showToast]
  );

  const registerWithEmail = useCallback(
    async (email: string, password: string, displayName: string, companyName: string) => {
      const data = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password, displayName, companyName }),
      });
      setStoredToken(data.token);
      setUser(data.user);
      await loadCloudWorkspace();
      showToast(`Cuenta creada para ${data.user.displayName}`);
      if (route === 'landing') {
        navigate('dashboard');
      }
    },
    [loadCloudWorkspace, navigate, route, showToast]
  );

  const signInWithGoogle = useCallback(async () => {
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  const signOutUser = useCallback(async () => {
    setStoredToken(null);
    setUser(null);
    const snap = loadLocalSnapshot();
    setBudgets(snap.budgets);
    setClients(snap.clients);
    setWorks(snap.works);
    setPriceCatalog(snap.priceCatalog);
    setTickets(snap.tickets);
    setInvoices(snap.invoices);
    setEvents(snap.events);
    setUserSettings(snap.settings);
    setActiveBudgetId(snap.activeBudgetId);
    showToast('Sesión cerrada. Modo demostración local activo.');
    navigate('landing');
  }, [navigate, showToast]);

  const updateUserSettings = useCallback(
    async (patch: Partial<UserCompanySettings>) => {
      let nextMerged: UserCompanySettings | null = null;
      setUserSettings((prev) => {
        const next = { ...prev, ...patch };
        if (next.activeCompany && !next.companies.includes(next.activeCompany)) {
          next.companies = [next.activeCompany, ...next.companies];
        }
        nextMerged = next;
        return next;
      });
      if (user && nextMerged) {
        await apiRequest('/api/settings', {
          method: 'PUT',
          body: JSON.stringify(nextMerged),
        }).catch((err) => showToast(err instanceof Error ? err.message : 'Error guardando ajustes'));
      }
    },
    [user, showToast]
  );

  const setActiveCompany = useCallback(
    (company: string) => {
      void updateUserSettings({ activeCompany: company });
    },
    [updateUserSettings]
  );

  const saveBudget = useCallback(
    async (updated: Budget) => {
      if (updated.status === 'finalizado') return;
      const financials = computeBudgetFinancials(
        updated.items,
        updated.transportCost,
        updated.subcontractCost,
        updated.indirectRate,
        updated.ivaRate
      );
      const normalized: Budget = {
        ...updated,
        totalLabor: Number(financials.totalLabor.toFixed(2)),
        totalMaterial: Number(financials.totalMaterial.toFixed(2)),
        totalCost: Number(financials.totalCost.toFixed(2)),
        subtotal: Number(financials.subtotal.toFixed(2)),
        totalWithVat: Number(financials.totalWithVat.toFixed(2)),
        marginPercent: Number(financials.marginPercent.toFixed(2)),
      };

      setBudgets((prev) => prev.map((b) => (b.id === normalized.id ? normalized : b)));

      if (user) {
        await apiRequest(`/api/budgets/${encodeURIComponent(normalized.id)}`, {
          method: 'PUT',
          body: JSON.stringify(normalized),
        });
      }
    },
    [user]
  );

  const createNewBudget = useCallback(
    async (newBudget: Budget) => {
      const financials = computeBudgetFinancials(
        newBudget.items,
        newBudget.transportCost,
        newBudget.subcontractCost,
        newBudget.indirectRate,
        newBudget.ivaRate
      );
      const ownerId = user?.uid || 'demo-user';
      const today = formatDateEs();
      const normalized: Budget = {
        ...newBudget,
        ownerId,
        dateLabel: newBudget.dateLabel || today,
        createdAtIso: newBudget.createdAtIso || new Date().toISOString(),
        chapters: newBudget.chapters.map((c) => ({ ...c, ownerId, budgetId: newBudget.id })),
        items: newBudget.items.map((i) => ({ ...i, ownerId, budgetId: newBudget.id })),
        totalLabor: Number(financials.totalLabor.toFixed(2)),
        totalMaterial: Number(financials.totalMaterial.toFixed(2)),
        totalCost: Number(financials.totalCost.toFixed(2)),
        subtotal: Number(financials.subtotal.toFixed(2)),
        totalWithVat: Number(financials.totalWithVat.toFixed(2)),
        marginPercent: Number(financials.marginPercent.toFixed(2)),
      };

      setBudgets((prev) => [normalized, ...prev]);
      setActiveBudgetId(normalized.id);

      if (user) {
        await apiRequest(`/api/budgets/${encodeURIComponent(normalized.id)}`, {
          method: 'PUT',
          body: JSON.stringify(normalized),
        });
      }
      showToast(`Presupuesto ${normalized.code} guardado`);
    },
    [user, showToast]
  );

  const duplicateBudget = useCallback(
    async (source: Budget): Promise<Budget> => {
      const newId = createUid('pre');
      const year = new Date().getFullYear();
      const num = 100 + budgets.length + 1;
      const today = formatDateEs();
      const chMap = new Map<string, string>();
      const chapters: BudgetChapter[] = source.chapters.map((c, idx) => {
        const nextChId = createUid(`ch${idx + 1}`);
        chMap.set(c.id, nextChId);
        return { ...c, id: nextChId, budgetId: newId };
      });
      const items: BudgetItem[] = source.items.map((it, idx) => ({
        ...it,
        id: createUid(`it${idx + 1}`),
        budgetId: newId,
        chapterId: chMap.get(it.chapterId) || chapters[0]?.id || '',
      }));

      const clone: Budget = {
        ...source,
        id: newId,
        code: `PRE-${year}-${num}`,
        title: `${source.title} (Copia)`,
        status: 'borrador',
        dateLabel: today,
        validityDate: addDaysDateEs(15),
        versionLabel: `v1.0 (${today})`,
        createdAtIso: new Date().toISOString(),
        clientSignedName: undefined,
        clientSignedAt: undefined,
        shareToken: undefined,
        chapters,
        items,
      };
      await createNewBudget(clone);
      return clone;
    },
    [budgets.length, createNewBudget]
  );

  const updateBudgetStatus = useCallback(
    async (budgetId: string, status: BudgetStatus, signedName?: string) => {
      const signedAt = signedName ? new Date().toISOString() : undefined;
      setBudgets((prev) =>
        prev.map((b) =>
          b.id === budgetId
            ? {
                ...b,
                status,
                ...(signedName ? { clientSignedName: signedName, clientSignedAt: signedAt } : {}),
              }
            : b
        )
      );
      if (user) {
        await apiRequest(`/api/budgets/${encodeURIComponent(budgetId)}/status`, {
          method: 'PATCH',
          body: JSON.stringify({
            status,
            clientSignedName: signedName,
            clientSignedAt: signedAt,
          }),
        });
      }
    },
    [user]
  );

  const publishClientPortal = useCallback(
    async (budget: Budget): Promise<string> => {
      let token = budget.shareToken || createUid('portal');
      if (user) {
        const res = await apiRequest<{ shareToken: string }>(
          `/api/budgets/${encodeURIComponent(budget.id)}/publish-portal`,
          { method: 'POST' }
        );
        token = res.shareToken;
      }

      setBudgets((prev) =>
        prev.map((b) =>
          b.id === budget.id
            ? { ...b, shareToken: token, status: b.status === 'borrador' ? 'enviado' : b.status }
            : b
        )
      );

      return `${window.location.origin}/#/portal/${token}`;
    },
    [user]
  );

  const deleteBudget = useCallback(
    async (budgetId: string) => {
      setBudgets((prev) => {
        const next = prev.filter((b) => b.id !== budgetId);
        if (activeBudgetId === budgetId) {
          setActiveBudgetId(next[0]?.id || '');
        }
        return next;
      });
      if (user) {
        await apiRequest(`/api/budgets/${encodeURIComponent(budgetId)}`, {
          method: 'DELETE',
        });
      }
      showToast('Presupuesto eliminado');
    },
    [activeBudgetId, user, showToast]
  );

  const addClient = useCallback(
    async (clientInput: Omit<Client, 'id' | 'ownerId'>) => {
      const id = createUid('cli');
      const ownerId = user?.uid || 'demo-user';
      const next: Client = { id, ownerId, ...clientInput };
      setClients((prev) => [next, ...prev]);
      if (user) {
        await apiRequest(`/api/clients/${encodeURIComponent(id)}`, {
          method: 'PUT',
          body: JSON.stringify(next),
        });
      }
      showToast(`Cliente ${next.name} añadido`);
    },
    [user, showToast]
  );

  const updateClient = useCallback(
    async (client: Client) => {
      setClients((prev) => prev.map((c) => (c.id === client.id ? client : c)));
      if (user) {
        await apiRequest(`/api/clients/${encodeURIComponent(client.id)}`, {
          method: 'PUT',
          body: JSON.stringify(client),
        });
      }
      showToast(`Cliente ${client.name} actualizado`);
    },
    [user, showToast]
  );

  const deleteClient = useCallback(
    async (clientId: string) => {
      setClients((prev) => prev.filter((c) => c.id !== clientId));
      if (user) {
        await apiRequest(`/api/clients/${encodeURIComponent(clientId)}`, {
          method: 'DELETE',
        });
      }
      showToast('Cliente eliminado');
    },
    [user, showToast]
  );

  const addWorkProject = useCallback(
    async (workInput: Omit<WorkProject, 'id' | 'ownerId'>) => {
      const id = createUid('ob');
      const ownerId = user?.uid || 'demo-user';
      const next: WorkProject = { id, ownerId, ...workInput };
      setWorks((prev) => [next, ...prev]);
      if (user) {
        await apiRequest(`/api/works/${encodeURIComponent(id)}`, {
          method: 'PUT',
          body: JSON.stringify(next),
        });
      }
      showToast(`Obra ${next.code} creada`);
    },
    [user, showToast]
  );

  const convertBudgetToWork = useCallback(
    async (budget: Budget): Promise<WorkProject> => {
      const existing = works.find((w) => w.budgetId === budget.id);
      if (existing) {
        showToast(`Ya existe la obra ${existing.code} para este presupuesto`);
        return existing;
      }
      const id = createUid('ob');
      const ownerId = user?.uid || 'demo-user';
      const code = `OB-${new Date().getFullYear()}-${String(works.length + 1).padStart(3, '0')}`;
      const newWork: WorkProject = {
        id,
        ownerId,
        budgetId: budget.id,
        code,
        title: `${budget.title} — ${budget.clientName}`,
        clientName: budget.clientName,
        address: budget.clientAddress,
        status: 'en_curso',
        progressPercent: 0,
        plannedCost: Number(budget.totalCost.toFixed(2)),
        actualCost: 0,
        quotedTotal: Number(budget.totalWithVat.toFixed(2)),
        startDate: formatDateEs(),
        dueDate: addDaysDateEs(30),
        alertNote: 'Obra iniciada desde presupuesto aceptado.',
      };
      setWorks((prev) => [newWork, ...prev]);
      if (user) {
        await apiRequest(`/api/works/${encodeURIComponent(id)}`, {
          method: 'PUT',
          body: JSON.stringify(newWork),
        });
      }
      await updateBudgetStatus(budget.id, 'en_obra');
      showToast(`Obra ${code} creada desde ${budget.code}`);
      return newWork;
    },
    [works, user, updateBudgetStatus, showToast]
  );

  const updateWorkProject = useCallback(
    async (work: WorkProject) => {
      setWorks((prev) => prev.map((w) => (w.id === work.id ? work : w)));
      if (user) {
        await apiRequest(`/api/works/${encodeURIComponent(work.id)}`, {
          method: 'PUT',
          body: JSON.stringify(work),
        });
      }
      showToast(`Obra ${work.code} actualizada`);
    },
    [user, showToast]
  );

  const updateWorkProgress = useCallback(
    async (workId: string, progressPercent: number, actualCost: number) => {
      const target = works.find((w) => w.id === workId);
      if (!target) return;
      const nextStatus: WorkProject['status'] =
        progressPercent >= 100
          ? 'finalizada'
          : actualCost > target.plannedCost * 1.08
            ? 'desviacion'
            : 'en_curso';
      const nextAlert =
        nextStatus === 'desviacion'
          ? `Alerta IA: desviación superior al ${Math.round(((actualCost - target.plannedCost) / Math.max(1, target.plannedCost)) * 100)} % sobre el coste previsto.`
          : nextStatus === 'finalizada'
            ? 'Obra finalizada y lista para cierre.'
            : 'Ejecución dentro de margen previsto.';

      const updated: WorkProject = {
        ...target,
        progressPercent,
        actualCost,
        status: nextStatus,
        alertNote: nextAlert,
      };
      setWorks((prev) => prev.map((w) => (w.id === workId ? updated : w)));
      if (user) {
        await apiRequest(`/api/works/${encodeURIComponent(workId)}`, {
          method: 'PUT',
          body: JSON.stringify(updated),
        });
      }
    },
    [works, user]
  );

  const deleteWorkProject = useCallback(
    async (workId: string) => {
      setWorks((prev) => prev.filter((w) => w.id !== workId));
      if (user) {
        await apiRequest(`/api/works/${encodeURIComponent(workId)}`, {
          method: 'DELETE',
        });
      }
      showToast('Obra eliminada');
    },
    [user, showToast]
  );

  const addPriceCatalogItem = useCallback(
    async (itemInput: Omit<PriceCatalogItem, 'id' | 'ownerId'>) => {
      const id = createUid('cat');
      const ownerId = user?.uid || 'demo-user';
      const next: PriceCatalogItem = { id, ownerId, ...itemInput };
      setPriceCatalog((prev) => [next, ...prev]);
      if (user) {
        await apiRequest(`/api/price-items/${encodeURIComponent(id)}`, {
          method: 'PUT',
          body: JSON.stringify(next),
        });
      }
      showToast(`Partida ${next.code} añadida a tu base de precios`);
    },
    [user, showToast]
  );

  const updatePriceCatalogItem = useCallback(
    async (item: PriceCatalogItem) => {
      setPriceCatalog((prev) => prev.map((p) => (p.id === item.id ? item : p)));
      if (user) {
        await apiRequest(`/api/price-items/${encodeURIComponent(item.id)}`, {
          method: 'PUT',
          body: JSON.stringify(item),
        });
      }
      showToast(`Partida ${item.code} actualizada`);
    },
    [user, showToast]
  );

  const deletePriceCatalogItem = useCallback(
    async (itemId: string) => {
      setPriceCatalog((prev) => prev.filter((p) => p.id !== itemId));
      if (user) {
        await apiRequest(`/api/price-items/${encodeURIComponent(itemId)}`, {
          method: 'DELETE',
        });
      }
      showToast('Partida eliminada de la base de precios');
    },
    [user, showToast]
  );

  const addExpenseTicket = useCallback(
    async (ticketInput: Omit<ExpenseTicket, 'id' | 'ownerId'>) => {
      const id = createUid('tic');
      const ownerId = user?.uid || 'demo-user';
      const next: ExpenseTicket = { id, ownerId, ...ticketInput };
      setTickets((prev) => [next, ...prev]);
      if (user) {
        await apiRequest(`/api/tickets/${encodeURIComponent(id)}`, {
          method: 'PUT',
          body: JSON.stringify(next),
        });
      }
      showToast(`Ticket de ${next.supplier} contabilizado`);
    },
    [user, showToast]
  );

  const deleteExpenseTicket = useCallback(
    async (ticketId: string) => {
      setTickets((prev) => prev.filter((t) => t.id !== ticketId));
      if (user) {
        await apiRequest(`/api/tickets/${encodeURIComponent(ticketId)}`, {
          method: 'DELETE',
        });
      }
      showToast('Gasto eliminado');
    },
    [user, showToast]
  );

  const addInvoice = useCallback(
    async (invoiceInput: Omit<Invoice, 'id' | 'ownerId'>) => {
      const id = createUid('fac');
      const ownerId = user?.uid || 'demo-user';
      const next: Invoice = { id, ownerId, ...invoiceInput };
      setInvoices((prev) => [next, ...prev]);
      if (user) {
        await apiRequest(`/api/invoices/${encodeURIComponent(id)}`, {
          method: 'PUT',
          body: JSON.stringify(next),
        });
      }
      showToast(`Factura ${next.code} emitida`);
    },
    [user, showToast]
  );

  const updateInvoiceStatus = useCallback(
    async (invoiceId: string, status: InvoiceStatus) => {
      const target = invoices.find((i) => i.id === invoiceId);
      if (!target) return;
      const updated = { ...target, status };
      setInvoices((prev) => prev.map((inv) => (inv.id === invoiceId ? updated : inv)));
      if (user) {
        await apiRequest(`/api/invoices/${encodeURIComponent(invoiceId)}`, {
          method: 'PUT',
          body: JSON.stringify(updated),
        });
      }
      showToast(`Factura marcada como ${status}`);
    },
    [invoices, user, showToast]
  );

  const deleteInvoice = useCallback(
    async (invoiceId: string) => {
      setInvoices((prev) => prev.filter((i) => i.id !== invoiceId));
      if (user) {
        await apiRequest(`/api/invoices/${encodeURIComponent(invoiceId)}`, {
          method: 'DELETE',
        });
      }
      showToast('Factura eliminada');
    },
    [user, showToast]
  );

  const addCalendarEvent = useCallback(
    async (evInput: Omit<CalendarEvent, 'id' | 'ownerId'>) => {
      const id = createUid('ev');
      const ownerId = user?.uid || 'demo-user';
      const next: CalendarEvent = { id, ownerId, ...evInput };
      setEvents((prev) => [...prev, next].sort((a, b) => a.date.localeCompare(b.date)));
      if (user) {
        await apiRequest(`/api/events/${encodeURIComponent(id)}`, {
          method: 'PUT',
          body: JSON.stringify(next),
        });
      }
      showToast(`Cita «${next.title}» añadida`);
    },
    [user, showToast]
  );

  const toggleCalendarEvent = useCallback(
    async (eventId: string) => {
      const target = events.find((e) => e.id === eventId);
      if (!target) return;
      const updated = { ...target, completed: !target.completed };
      setEvents((prev) => prev.map((e) => (e.id === eventId ? updated : e)));
      if (user) {
        await apiRequest(`/api/events/${encodeURIComponent(eventId)}`, {
          method: 'PUT',
          body: JSON.stringify(updated),
        });
      }
    },
    [events, user]
  );

  const deleteCalendarEvent = useCallback(
    async (eventId: string) => {
      setEvents((prev) => prev.filter((e) => e.id !== eventId));
      if (user) {
        await apiRequest(`/api/events/${encodeURIComponent(eventId)}`, {
          method: 'DELETE',
        });
      }
      showToast('Evento eliminado');
    },
    [user, showToast]
  );

  const seedCloudDemoData = useCallback(async () => {
    if (!user) return;
    setCloudLoading(true);
    try {
      const uid = user.uid;
      const demoBudgets = createSeedBudgets(uid);
      const demoClients = createSeedClients(uid);
      const demoWorks = createSeedWorks(uid);
      const demoCatalog = createSeedPriceCatalog(uid);

      await Promise.all([
        ...demoBudgets.map((b) =>
          apiRequest(`/api/budgets/${encodeURIComponent(b.id)}`, {
            method: 'PUT',
            body: JSON.stringify(b),
          })
        ),
        ...demoClients.map((c) =>
          apiRequest(`/api/clients/${encodeURIComponent(c.id)}`, {
            method: 'PUT',
            body: JSON.stringify(c),
          })
        ),
        ...demoWorks.map((w) =>
          apiRequest(`/api/works/${encodeURIComponent(w.id)}`, {
            method: 'PUT',
            body: JSON.stringify(w),
          })
        ),
        ...demoCatalog.map((p) =>
          apiRequest(`/api/price-items/${encodeURIComponent(p.id)}`, {
            method: 'PUT',
            body: JSON.stringify(p),
          })
        ),
      ]);

      await loadCloudWorkspace();
      showToast('Datos de demostración guardados en tu cuenta');
    } finally {
      setCloudLoading(false);
    }
  }, [user, loadCloudWorkspace, showToast]);

  const activeBudget = budgets.find((b) => b.id === activeBudgetId) || budgets[0] || null;

  return (
    <ObraFlowContext.Provider
      value={{
        route,
        portalToken,
        navigate,
        darkMode,
        toggleDarkMode,
        authReady,
        user,
        authModalOpen,
        closeAuthModal,
        loginWithEmail,
        registerWithEmail,
        cloudLoading,
        cloudError,
        signInWithGoogle,
        signOutUser,
        activeCompany: userSettings.activeCompany,
        setActiveCompany,
        userSettings,
        updateUserSettings,
        globalSearch,
        setGlobalSearch,
        budgets,
        activeBudget,
        activeBudgetId,
        setActiveBudgetId,
        clients,
        works,
        priceCatalog,
        tickets,
        invoices,
        events,
        saveBudget,
        createNewBudget,
        duplicateBudget,
        updateBudgetStatus,
        publishClientPortal,
        deleteBudget,
        addClient,
        updateClient,
        deleteClient,
        addWorkProject,
        convertBudgetToWork,
        updateWorkProject,
        updateWorkProgress,
        deleteWorkProject,
        addPriceCatalogItem,
        updatePriceCatalogItem,
        deletePriceCatalogItem,
        addExpenseTicket,
        deleteExpenseTicket,
        addInvoice,
        updateInvoiceStatus,
        deleteInvoice,
        addCalendarEvent,
        toggleCalendarEvent,
        deleteCalendarEvent,
        seedCloudDemoData,
        toastMessage,
        showToast,
      }}
    >
      {children}
    </ObraFlowContext.Provider>
  );
};

export function useObraFlow(): ObraFlowContextValue {
  const ctx = useContext(ObraFlowContext);
  if (!ctx) throw new Error('useObraFlow must be used inside ObraFlowProvider');
  return ctx;
}
