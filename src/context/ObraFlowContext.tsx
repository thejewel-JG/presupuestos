import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '@/src/lib/firebase';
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
  BudgetAttachment,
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

function formatFirestoreDate(ts: unknown, fallback = formatDateEs()): string {
  if (ts instanceof Timestamp) {
    return formatDateEs(ts.toDate());
  }
  if (ts && typeof ts === 'object' && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return formatDateEs((ts as { toDate: () => Date }).toDate());
  }
  return fallback;
}

function formatFirestoreIso(ts: unknown): string | undefined {
  if (ts instanceof Timestamp) {
    return ts.toDate().toISOString();
  }
  if (ts && typeof ts === 'object' && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate().toISOString();
  }
  return undefined;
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

interface ObraFlowContextValue {
  route: AppRoute;
  portalToken: string | null;
  navigate: (nextRoute: AppRoute, budgetId?: string) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  authReady: boolean;
  user: User | null;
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
  const [user, setUser] = useState<User | null>(null);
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

  const loadCloudWorkspace = useCallback(async (uid: string, authUser: User) => {
    setCloudLoading(true);
    setCloudError(null);
    try {
      const userRef = doc(db, 'users', uid);
      try {
        const userSnap = await getDoc(userRef);
        if (!userSnap.exists()) {
          const defaultCompany = authUser.displayName
            ? `Empresa de ${authUser.displayName}`
            : COMPANIES[0];
          await setDoc(userRef, {
            uid,
            displayName: (authUser.displayName || 'Profesional ObraFlow').slice(0, 100),
            email: (authUser.email || '').slice(0, 160),
            companyName: defaultCompany.slice(0, 120),
            activeCompany: defaultCompany.slice(0, 120),
            companies: [defaultCompany.slice(0, 120)],
            defaultVatRate: 10,
            nif: '',
            address: '',
            phone: '',
            subscriptionPlan: 'Plan Profesional',
            subscriptionStatus: 'activo',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setUserSettings({
            companies: [defaultCompany],
            activeCompany: defaultCompany,
            defaultVatRate: 10,
            nif: '',
            address: '',
            phone: '',
            subscriptionPlan: 'Plan Profesional',
            subscriptionStatus: 'activo',
          });
        } else {
          const data = userSnap.data();
          const activeComp = typeof data.activeCompany === 'string' ? data.activeCompany : COMPANIES[0];
          const compList = Array.isArray(data.companies) && data.companies.length > 0
            ? data.companies.map(String)
            : [activeComp];
          setUserSettings({
            companies: compList.includes(activeComp) ? compList : [activeComp, ...compList],
            activeCompany: activeComp,
            defaultVatRate: typeof data.defaultVatRate === 'number' ? data.defaultVatRate : 10,
            nif: typeof data.nif === 'string' ? data.nif : '',
            address: typeof data.address === 'string' ? data.address : '',
            phone: typeof data.phone === 'string' ? data.phone : '',
            subscriptionPlan:
              typeof data.subscriptionPlan === 'string' ? data.subscriptionPlan : 'Plan Profesional',
            subscriptionStatus:
              typeof data.subscriptionStatus === 'string' ? data.subscriptionStatus : 'activo',
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
      }

      let loadedBudgets: Budget[] = [];
      try {
        const bQuery = query(
          collection(db, 'budgets'),
          where('ownerId', '==', uid),
          limit(50)
        );
        const bSnap = await getDocs(bQuery);
        loadedBudgets = await Promise.all(
          bSnap.docs.map(async (bDoc) => {
            const bData = bDoc.data();
            const [chSnap, itemSnap] = await Promise.all([
              getDocs(
                query(
                  collection(db, 'budgets', bDoc.id, 'chapters'),
                  where('ownerId', '==', uid),
                  limit(80)
                )
              ),
              getDocs(
                query(
                  collection(db, 'budgets', bDoc.id, 'items'),
                  where('ownerId', '==', uid),
                  limit(250)
                )
              ),
            ]);

            const chapters: BudgetChapter[] = chSnap.docs
              .map((d) => ({
                id: d.id,
                budgetId: bDoc.id,
                ownerId: uid,
                code: String(d.data().code || '01'),
                name: String(d.data().name || 'General'),
                sortOrder: Number(d.data().sortOrder || 0),
              }))
              .sort((a, b) => a.sortOrder - b.sortOrder);

            const items: BudgetItem[] = itemSnap.docs
              .map((d) => ({
                id: d.id,
                budgetId: bDoc.id,
                ownerId: uid,
                chapterId: String(d.data().chapterId || ''),
                code: String(d.data().code || ''),
                title: String(d.data().title || ''),
                description: String(d.data().description || ''),
                unit: String(d.data().unit || 'ud'),
                quantity: Number(d.data().quantity || 0),
                laborCost: Number(d.data().laborCost || 0),
                materialCost: Number(d.data().materialCost || 0),
                unitPrice: Number(d.data().unitPrice || 0),
                vatRate: Number(d.data().vatRate ?? 10),
                isOptional: Boolean(d.data().isOptional),
                isAiEstimate: Boolean(d.data().isAiEstimate),
                sortOrder: Number(d.data().sortOrder || 0),
              }))
              .sort((a, b) => a.sortOrder - b.sortOrder);

            let status = (bData.status as BudgetStatus) || 'borrador';
            let clientSignedName = typeof bData.clientSignedName === 'string' ? bData.clientSignedName : undefined;
            let clientSignedAt = typeof bData.clientSignedAt === 'string' ? bData.clientSignedAt : undefined;
            const shareToken = typeof bData.shareToken === 'string' ? bData.shareToken : undefined;

            // Sync remote client acceptance from publicPortals if signed
            if (shareToken && status !== 'aceptado' && status !== 'finalizado') {
              try {
                const portalSnap = await getDoc(doc(db, 'publicPortals', shareToken));
                if (portalSnap.exists() && portalSnap.data().status === 'aceptado') {
                  status = 'aceptado';
                  clientSignedName = String(portalSnap.data().clientSignedName || '');
                  clientSignedAt = String(portalSnap.data().clientSignedAt || '');
                  await updateDoc(doc(db, 'budgets', bDoc.id), {
                    status: 'aceptado',
                    clientSignedName,
                    clientSignedAt,
                    updatedAt: serverTimestamp(),
                  });
                }
              } catch {
                // ignore portal sync error
              }
            }

            return {
              id: bDoc.id,
              ownerId: uid,
              code: String(bData.code || 'PRE-2026'),
              title: String(bData.title || ''),
              clientName: String(bData.clientName || ''),
              clientAddress: String(bData.clientAddress || ''),
              clientPhone: String(bData.clientPhone || ''),
              validityDate: String(bData.validityDate || ''),
              status,
              qualityTier: bData.qualityTier || 'estandar',
              ivaRate: Number(bData.ivaRate ?? 10),
              indirectRate: Number(bData.indirectRate ?? 5),
              transportCost: Number(bData.transportCost ?? 0),
              subcontractCost: Number(bData.subcontractCost ?? 0),
              totalLabor: Number(bData.totalLabor ?? 0),
              totalMaterial: Number(bData.totalMaterial ?? 0),
              totalCost: Number(bData.totalCost ?? 0),
              subtotal: Number(bData.subtotal ?? 0),
              totalWithVat: Number(bData.totalWithVat ?? 0),
              marginPercent: Number(bData.marginPercent ?? 0),
              aiGenerated: Boolean(bData.aiGenerated),
              aiSourceMethod: String(bData.aiSourceMethod || 'Manual'),
              aiPrompt: String(bData.aiPrompt || ''),
              versionLabel: String(bData.versionLabel || 'v1.0'),
              companyName: String(bData.companyName || COMPANIES[0]),
              notes: String(bData.notes || ''),
              dateLabel: formatFirestoreDate(bData.createdAt),
              createdAtIso: formatFirestoreIso(bData.createdAt),
              clientSignedName,
              clientSignedAt,
              shareToken,
              attachments: Array.isArray(bData.attachments)
                ? (bData.attachments as BudgetAttachment[])
                : [],
              chapters,
              items,
            };
          })
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'budgets');
      }

      const [cSnap, wSnap, pSnap, tSnap, iSnap, eSnap] = await Promise.all([
        getDocs(query(collection(db, 'clients'), where('ownerId', '==', uid), limit(100))).catch(
          (err) => handleFirestoreError(err, OperationType.LIST, 'clients')
        ),
        getDocs(query(collection(db, 'works'), where('ownerId', '==', uid), limit(100))).catch(
          (err) => handleFirestoreError(err, OperationType.LIST, 'works')
        ),
        getDocs(query(collection(db, 'priceItems'), where('ownerId', '==', uid), limit(100))).catch(
          (err) => handleFirestoreError(err, OperationType.LIST, 'priceItems')
        ),
        getDocs(query(collection(db, 'tickets'), where('ownerId', '==', uid), limit(100))).catch(
          () => ({ docs: [] })
        ),
        getDocs(query(collection(db, 'invoices'), where('ownerId', '==', uid), limit(100))).catch(
          () => ({ docs: [] })
        ),
        getDocs(query(collection(db, 'events'), where('ownerId', '==', uid), limit(100))).catch(
          () => ({ docs: [] })
        ),
      ]);

      setBudgets(loadedBudgets);
      setActiveBudgetId((prev) =>
        prev && loadedBudgets.some((b) => b.id === prev) ? prev : loadedBudgets[0]?.id || ''
      );

      setClients(
        cSnap.docs.map((d) => ({
          id: d.id,
          ownerId: uid,
          name: String(d.data().name || ''),
          email: String(d.data().email || ''),
          phone: String(d.data().phone || ''),
          address: String(d.data().address || ''),
          nif: String(d.data().nif || ''),
          notes: String(d.data().notes || ''),
        }))
      );

      setWorks(
        wSnap.docs.map((d) => ({
          id: d.id,
          ownerId: uid,
          budgetId: String(d.data().budgetId || ''),
          code: String(d.data().code || ''),
          title: String(d.data().title || ''),
          clientName: String(d.data().clientName || ''),
          address: String(d.data().address || ''),
          status: d.data().status || 'en_curso',
          progressPercent: Number(d.data().progressPercent || 0),
          plannedCost: Number(d.data().plannedCost || 0),
          actualCost: Number(d.data().actualCost || 0),
          quotedTotal: Number(d.data().quotedTotal || 0),
          startDate: String(d.data().startDate || ''),
          dueDate: String(d.data().dueDate || ''),
          alertNote: String(d.data().alertNote || ''),
        }))
      );

      setPriceCatalog(
        pSnap.docs.map((d) => ({
          id: d.id,
          ownerId: uid,
          code: String(d.data().code || ''),
          chapterName: String(d.data().chapterName || ''),
          title: String(d.data().title || ''),
          description: String(d.data().description || ''),
          unit: String(d.data().unit || 'ud'),
          laborCost: Number(d.data().laborCost || 0),
          materialCost: Number(d.data().materialCost || 0),
          unitPrice: Number(d.data().unitPrice || 0),
          vatRate: Number(d.data().vatRate ?? 10),
        }))
      );

      setTickets(
        tSnap.docs.map((d) => ({
          id: d.id,
          ownerId: uid,
          supplier: String(d.data().supplier || ''),
          date: String(d.data().date || ''),
          concept: String(d.data().concept || ''),
          category: String(d.data().category || ''),
          totalAmount: Number(d.data().totalAmount || 0),
          vatAmount: Number(d.data().vatAmount || 0),
          workId: typeof d.data().workId === 'string' ? d.data().workId : undefined,
          workCode: typeof d.data().workCode === 'string' ? d.data().workCode : undefined,
        }))
      );

      setInvoices(
        iSnap.docs.map((d) => ({
          id: d.id,
          ownerId: uid,
          code: String(d.data().code || ''),
          budgetId: typeof d.data().budgetId === 'string' ? d.data().budgetId : undefined,
          workId: typeof d.data().workId === 'string' ? d.data().workId : undefined,
          clientName: String(d.data().clientName || ''),
          clientNif: String(d.data().clientNif || ''),
          issueDate: String(d.data().issueDate || ''),
          dueDate: String(d.data().dueDate || ''),
          subtotal: Number(d.data().subtotal || 0),
          vatAmount: Number(d.data().vatAmount || 0),
          totalWithVat: Number(d.data().totalWithVat || 0),
          status: (d.data().status as InvoiceStatus) || 'pendiente',
          notes: String(d.data().notes || ''),
        }))
      );

      setEvents(
        eSnap.docs.map((d) => ({
          id: d.id,
          ownerId: uid,
          title: String(d.data().title || ''),
          date: String(d.data().date || ''),
          time: String(d.data().time || ''),
          type: d.data().type || 'visita',
          workId: typeof d.data().workId === 'string' ? d.data().workId : undefined,
          clientName: typeof d.data().clientName === 'string' ? d.data().clientName : undefined,
          address: typeof d.data().address === 'string' ? d.data().address : undefined,
          notes: typeof d.data().notes === 'string' ? d.data().notes : undefined,
          completed: Boolean(d.data().completed),
        }))
      );
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'Error cargando datos de Firestore.');
    } finally {
      setCloudLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser && firebaseUser.emailVerified) {
        void loadCloudWorkspace(firebaseUser.uid, firebaseUser);
      } else {
        const snap = loadLocalSnapshot();
        setBudgets(snap.budgets);
        setClients(snap.clients);
        setWorks(snap.works);
        setPriceCatalog(snap.priceCatalog);
        setTickets(snap.tickets);
        setInvoices(snap.invoices);
        setEvents(snap.events);
        setUserSettings(snap.settings);
        setActiveBudgetId((prev) => prev || snap.activeBudgetId);
      }
    });
    return unsub;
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

  const signInWithGoogle = useCallback(async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      showToast(`Sesión iniciada como ${cred.user.displayName || cred.user.email}`);
      if (route === 'landing') {
        navigate('dashboard');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo iniciar sesión con Google.';
      showToast(msg);
    }
  }, [route, navigate, showToast]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    showToast('Sesión cerrada. Modo demostración local activo.');
    navigate('landing');
  }, [navigate, showToast]);

  const updateUserSettings = useCallback(
    async (patch: Partial<UserCompanySettings>) => {
      setUserSettings((prev) => {
        const next = { ...prev, ...patch };
        if (next.activeCompany && !next.companies.includes(next.activeCompany)) {
          next.companies = [next.activeCompany, ...next.companies];
        }
        if (user && user.emailVerified) {
          const userRef = doc(db, 'users', user.uid);
          void updateDoc(userRef, {
            activeCompany: next.activeCompany.slice(0, 120),
            companyName: next.activeCompany.slice(0, 120),
            companies: next.companies.slice(0, 20),
            defaultVatRate: next.defaultVatRate,
            nif: next.nif.slice(0, 32),
            address: next.address.slice(0, 240),
            phone: next.phone.slice(0, 40),
            updatedAt: serverTimestamp(),
          }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`));
        }
        return next;
      });
    },
    [user]
  );

  const setActiveCompany = useCallback(
    (company: string) => {
      void updateUserSettings({ activeCompany: company });
    },
    [updateUserSettings]
  );

  const persistBudgetTreeToFirestore = useCallback(async (uid: string, budget: Budget) => {
    const financials = computeBudgetFinancials(
      budget.items,
      budget.transportCost,
      budget.subcontractCost,
      budget.indirectRate,
      budget.ivaRate
    );

    const budgetRef = doc(db, 'budgets', budget.id);
    const existingSnap = await getDoc(budgetRef).catch((err) =>
      handleFirestoreError(err, OperationType.GET, `budgets/${budget.id}`)
    );

    if (existingSnap.exists() && existingSnap.data().status === 'finalizado') {
      return;
    }

    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

    if (!existingSnap.exists()) {
      ops.push((batch) =>
        batch.set(budgetRef, {
          ownerId: uid,
          code: budget.code.slice(0, 32),
          title: budget.title.slice(0, 180),
          clientName: budget.clientName.slice(0, 120),
          clientAddress: budget.clientAddress.slice(0, 240),
          clientPhone: budget.clientPhone.slice(0, 40),
          validityDate: budget.validityDate.slice(0, 32),
          status: budget.status,
          qualityTier: budget.qualityTier,
          ivaRate: budget.ivaRate,
          indirectRate: budget.indirectRate,
          transportCost: Number(budget.transportCost.toFixed(2)),
          subcontractCost: Number(budget.subcontractCost.toFixed(2)),
          totalLabor: Number(financials.totalLabor.toFixed(2)),
          totalMaterial: Number(financials.totalMaterial.toFixed(2)),
          totalCost: Number(financials.totalCost.toFixed(2)),
          subtotal: Number(financials.subtotal.toFixed(2)),
          totalWithVat: Number(financials.totalWithVat.toFixed(2)),
          marginPercent: Number(financials.marginPercent.toFixed(2)),
          aiGenerated: budget.aiGenerated,
          aiSourceMethod: budget.aiSourceMethod.slice(0, 40),
          aiPrompt: budget.aiPrompt.slice(0, 4000),
          versionLabel: budget.versionLabel.slice(0, 32),
          companyName: budget.companyName.slice(0, 120),
          notes: budget.notes.slice(0, 2000),
          attachments: (budget.attachments || []).slice(0, 10),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      ops.push((batch) =>
        batch.update(budgetRef, {
          title: budget.title.slice(0, 180),
          clientName: budget.clientName.slice(0, 120),
          clientAddress: budget.clientAddress.slice(0, 240),
          clientPhone: budget.clientPhone.slice(0, 40),
          validityDate: budget.validityDate.slice(0, 32),
          qualityTier: budget.qualityTier,
          ivaRate: budget.ivaRate,
          indirectRate: budget.indirectRate,
          transportCost: Number(budget.transportCost.toFixed(2)),
          subcontractCost: Number(budget.subcontractCost.toFixed(2)),
          totalLabor: Number(financials.totalLabor.toFixed(2)),
          totalMaterial: Number(financials.totalMaterial.toFixed(2)),
          totalCost: Number(financials.totalCost.toFixed(2)),
          subtotal: Number(financials.subtotal.toFixed(2)),
          totalWithVat: Number(financials.totalWithVat.toFixed(2)),
          marginPercent: Number(financials.marginPercent.toFixed(2)),
          versionLabel: budget.versionLabel.slice(0, 32),
          companyName: budget.companyName.slice(0, 120),
          notes: budget.notes.slice(0, 2000),
          attachments: (budget.attachments || []).slice(0, 10),
          updatedAt: serverTimestamp(),
        })
      );
    }

    const existingChSnap = await getDocs(
      query(
        collection(db, 'budgets', budget.id, 'chapters'),
        where('ownerId', '==', uid),
        limit(100)
      )
    ).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, `budgets/${budget.id}/chapters`)
    );
    const nextChIds = new Set(budget.chapters.map((c) => c.id));
    for (const chDoc of existingChSnap.docs) {
      if (!nextChIds.has(chDoc.id)) {
        ops.push((batch) => batch.delete(chDoc.ref));
      }
    }
    const existingChIds = new Set(existingChSnap.docs.map((d) => d.id));
    for (const ch of budget.chapters) {
      const chRef = doc(db, 'budgets', budget.id, 'chapters', ch.id);
      if (existingChIds.has(ch.id)) {
        ops.push((batch) =>
          batch.update(chRef, {
            code: ch.code.slice(0, 16),
            name: ch.name.slice(0, 120),
            sortOrder: ch.sortOrder,
            updatedAt: serverTimestamp(),
          })
        );
      } else {
        ops.push((batch) =>
          batch.set(chRef, {
            budgetId: budget.id,
            ownerId: uid,
            code: ch.code.slice(0, 16),
            name: ch.name.slice(0, 120),
            sortOrder: ch.sortOrder,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      }
    }

    const existingItemSnap = await getDocs(
      query(
        collection(db, 'budgets', budget.id, 'items'),
        where('ownerId', '==', uid),
        limit(300)
      )
    ).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, `budgets/${budget.id}/items`)
    );
    const nextItemIds = new Set(budget.items.map((i) => i.id));
    for (const itDoc of existingItemSnap.docs) {
      if (!nextItemIds.has(itDoc.id)) {
        ops.push((batch) => batch.delete(itDoc.ref));
      }
    }
    const existingItemIds = new Set(existingItemSnap.docs.map((d) => d.id));
    for (const item of budget.items) {
      const itemRef = doc(db, 'budgets', budget.id, 'items', item.id);
      if (existingItemIds.has(item.id)) {
        ops.push((batch) =>
          batch.update(itemRef, {
            chapterId: item.chapterId,
            code: item.code.slice(0, 24),
            title: item.title.slice(0, 180),
            description: item.description.slice(0, 600),
            unit: item.unit.slice(0, 16),
            quantity: Number(item.quantity),
            laborCost: Number(item.laborCost),
            materialCost: Number(item.materialCost),
            unitPrice: Number(item.unitPrice),
            vatRate: Number(item.vatRate),
            isOptional: Boolean(item.isOptional),
            sortOrder: Number(item.sortOrder),
            updatedAt: serverTimestamp(),
          })
        );
      } else {
        ops.push((batch) =>
          batch.set(itemRef, {
            budgetId: budget.id,
            ownerId: uid,
            chapterId: item.chapterId,
            code: item.code.slice(0, 24),
            title: item.title.slice(0, 180),
            description: item.description.slice(0, 600),
            unit: item.unit.slice(0, 16),
            quantity: Number(item.quantity),
            laborCost: Number(item.laborCost),
            materialCost: Number(item.materialCost),
            unitPrice: Number(item.unitPrice),
            vatRate: Number(item.vatRate),
            isOptional: Boolean(item.isOptional),
            isAiEstimate: Boolean(item.isAiEstimate),
            sortOrder: Number(item.sortOrder),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      }
    }

    // Commit in chunks of 400 to stay safely below Firestore's 500-op batch limit
    for (let i = 0; i < ops.length; i += 400) {
      const batch = writeBatch(db);
      for (const op of ops.slice(i, i + 400)) {
        op(batch);
      }
      await batch.commit().catch((err) =>
        handleFirestoreError(err, OperationType.WRITE, `budgets/${budget.id}`)
      );
    }
  }, []);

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

      if (user && user.emailVerified) {
        await persistBudgetTreeToFirestore(user.uid, normalized);
      }
    },
    [user, persistBudgetTreeToFirestore]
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

      if (user && user.emailVerified) {
        await persistBudgetTreeToFirestore(user.uid, normalized);
      }
      showToast(`Presupuesto ${normalized.code} guardado`);
    },
    [user, persistBudgetTreeToFirestore, showToast]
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
      if (user && user.emailVerified) {
        const ref = doc(db, 'budgets', budgetId);
        await updateDoc(ref, {
          status,
          ...(signedName
            ? { clientSignedName: signedName.slice(0, 120), clientSignedAt: signedAt }
            : {}),
          updatedAt: serverTimestamp(),
        }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, `budgets/${budgetId}`));
      }
    },
    [user]
  );

  const publishClientPortal = useCallback(
    async (budget: Budget): Promise<string> => {
      const token = budget.shareToken || createUid('portal');
      const financials = computeBudgetFinancials(
        budget.items,
        budget.transportCost,
        budget.subcontractCost,
        budget.indirectRate,
        budget.ivaRate
      );
      const clientSafePayload = {
        ownerId: user?.uid || budget.ownerId,
        budgetId: budget.id,
        code: budget.code,
        title: budget.title,
        companyName: budget.companyName,
        clientName: budget.clientName,
        clientAddress: budget.clientAddress,
        clientPhone: budget.clientPhone,
        dateLabel: budget.dateLabel,
        validityDate: budget.validityDate,
        qualityTier: budget.qualityTier,
        ivaRate: budget.ivaRate,
        notes: budget.notes,
        status: budget.status === 'borrador' ? 'enviado' : budget.status,
        subtotal: Number(financials.subtotal.toFixed(2)),
        vatAmount: Number(financials.vatAmount.toFixed(2)),
        totalWithVat: Number(financials.totalWithVat.toFixed(2)),
        clientSignedName: budget.clientSignedName || '',
        clientSignedAt: budget.clientSignedAt || '',
        chapters: budget.chapters.map((c) => ({
          id: c.id,
          code: c.code,
          name: c.name,
          sortOrder: c.sortOrder,
        })),
        items: budget.items.map((it) => ({
          id: it.id,
          chapterId: it.chapterId,
          code: it.code,
          title: it.title,
          description: it.description,
          unit: it.unit,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          vatRate: it.vatRate,
          isOptional: it.isOptional,
        })),
      };

      setBudgets((prev) =>
        prev.map((b) =>
          b.id === budget.id
            ? { ...b, shareToken: token, status: b.status === 'borrador' ? 'enviado' : b.status }
            : b
        )
      );

      if (user && user.emailVerified) {
        const portalRef = doc(db, 'publicPortals', token);
        const existingPortal = await getDoc(portalRef).catch(() => null);
        if (!existingPortal || !existingPortal.exists()) {
          await setDoc(portalRef, {
            ...clientSafePayload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(portalRef, {
            ...clientSafePayload,
            updatedAt: serverTimestamp(),
          });
        }
        await updateDoc(doc(db, 'budgets', budget.id), {
          shareToken: token,
          status: budget.status === 'borrador' ? 'enviado' : budget.status,
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);
      }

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
      if (user && user.emailVerified) {
        const [chSnap, itSnap] = await Promise.all([
          getDocs(query(collection(db, 'budgets', budgetId, 'chapters'), where('ownerId', '==', user.uid))),
          getDocs(query(collection(db, 'budgets', budgetId, 'items'), where('ownerId', '==', user.uid))),
        ]);
        const batch = writeBatch(db);
        for (const d of chSnap.docs) batch.delete(d.ref);
        for (const d of itSnap.docs) batch.delete(d.ref);
        batch.delete(doc(db, 'budgets', budgetId));
        await batch.commit().catch((err) =>
          handleFirestoreError(err, OperationType.DELETE, `budgets/${budgetId}`)
        );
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
      if (user && user.emailVerified) {
        await setDoc(doc(db, 'clients', id), {
          ...next,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch((err) => handleFirestoreError(err, OperationType.CREATE, `clients/${id}`));
      }
      showToast(`Cliente ${next.name} añadido`);
    },
    [user, showToast]
  );

  const updateClient = useCallback(
    async (client: Client) => {
      setClients((prev) => prev.map((c) => (c.id === client.id ? client : c)));
      if (user && user.emailVerified) {
        await updateDoc(doc(db, 'clients', client.id), {
          name: client.name.slice(0, 120),
          email: client.email.slice(0, 160),
          phone: client.phone.slice(0, 40),
          address: client.address.slice(0, 240),
          nif: client.nif.slice(0, 32),
          notes: client.notes.slice(0, 1000),
          updatedAt: serverTimestamp(),
        }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, `clients/${client.id}`));
      }
      showToast(`Cliente ${client.name} actualizado`);
    },
    [user, showToast]
  );

  const deleteClient = useCallback(
    async (clientId: string) => {
      setClients((prev) => prev.filter((c) => c.id !== clientId));
      if (user && user.emailVerified) {
        await deleteDoc(doc(db, 'clients', clientId)).catch((err) =>
          handleFirestoreError(err, OperationType.DELETE, `clients/${clientId}`)
        );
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
      if (user && user.emailVerified) {
        await setDoc(doc(db, 'works', id), {
          ...next,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch((err) => handleFirestoreError(err, OperationType.CREATE, `works/${id}`));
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
      if (user && user.emailVerified) {
        await setDoc(doc(db, 'works', id), {
          ...newWork,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch((err) => handleFirestoreError(err, OperationType.CREATE, `works/${id}`));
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
      if (user && user.emailVerified) {
        await updateDoc(doc(db, 'works', work.id), {
          title: work.title.slice(0, 180),
          clientName: work.clientName.slice(0, 120),
          address: work.address.slice(0, 240),
          plannedCost: Number(work.plannedCost),
          quotedTotal: Number(work.quotedTotal),
          startDate: work.startDate.slice(0, 32),
          dueDate: work.dueDate.slice(0, 32),
          updatedAt: serverTimestamp(),
        }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, `works/${work.id}`));
      }
      showToast(`Obra ${work.code} actualizada`);
    },
    [user, showToast]
  );

  const updateWorkProgress = useCallback(
    async (workId: string, progressPercent: number, actualCost: number) => {
      const target = works.find((w) => w.id === workId);
      if (!target) return;
      const nextStatus =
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

      setWorks((prev) =>
        prev.map((w) =>
          w.id === workId
            ? { ...w, progressPercent, actualCost, status: nextStatus, alertNote: nextAlert }
            : w
        )
      );
      if (user && user.emailVerified) {
        await updateDoc(doc(db, 'works', workId), {
          progressPercent,
          actualCost,
          status: nextStatus,
          alertNote: nextAlert,
          updatedAt: serverTimestamp(),
        }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, `works/${workId}`));
      }
    },
    [works, user]
  );

  const deleteWorkProject = useCallback(
    async (workId: string) => {
      setWorks((prev) => prev.filter((w) => w.id !== workId));
      if (user && user.emailVerified) {
        await deleteDoc(doc(db, 'works', workId)).catch((err) =>
          handleFirestoreError(err, OperationType.DELETE, `works/${workId}`)
        );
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
      if (user && user.emailVerified) {
        await setDoc(doc(db, 'priceItems', id), {
          ...next,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch((err) => handleFirestoreError(err, OperationType.CREATE, `priceItems/${id}`));
      }
      showToast(`Partida ${next.code} añadida a tu base de precios`);
    },
    [user, showToast]
  );

  const updatePriceCatalogItem = useCallback(
    async (item: PriceCatalogItem) => {
      setPriceCatalog((prev) => prev.map((p) => (p.id === item.id ? item : p)));
      if (user && user.emailVerified) {
        await updateDoc(doc(db, 'priceItems', item.id), {
          code: item.code.slice(0, 24),
          chapterName: item.chapterName.slice(0, 120),
          title: item.title.slice(0, 180),
          description: item.description.slice(0, 600),
          unit: item.unit.slice(0, 16),
          laborCost: Number(item.laborCost),
          materialCost: Number(item.materialCost),
          unitPrice: Number(item.unitPrice),
          vatRate: Number(item.vatRate),
          updatedAt: serverTimestamp(),
        }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, `priceItems/${item.id}`));
      }
      showToast(`Partida ${item.code} actualizada`);
    },
    [user, showToast]
  );

  const deletePriceCatalogItem = useCallback(
    async (itemId: string) => {
      setPriceCatalog((prev) => prev.filter((p) => p.id !== itemId));
      if (user && user.emailVerified) {
        await deleteDoc(doc(db, 'priceItems', itemId)).catch((err) =>
          handleFirestoreError(err, OperationType.DELETE, `priceItems/${itemId}`)
        );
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
      if (user && user.emailVerified) {
        await setDoc(doc(db, 'tickets', id), {
          ...next,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch((err) => handleFirestoreError(err, OperationType.CREATE, `tickets/${id}`));
      }
      showToast(`Ticket de ${next.supplier} contabilizado`);
    },
    [user, showToast]
  );

  const deleteExpenseTicket = useCallback(
    async (ticketId: string) => {
      setTickets((prev) => prev.filter((t) => t.id !== ticketId));
      if (user && user.emailVerified) {
        await deleteDoc(doc(db, 'tickets', ticketId)).catch((err) =>
          handleFirestoreError(err, OperationType.DELETE, `tickets/${ticketId}`)
        );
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
      if (user && user.emailVerified) {
        await setDoc(doc(db, 'invoices', id), {
          ...next,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch((err) => handleFirestoreError(err, OperationType.CREATE, `invoices/${id}`));
      }
      showToast(`Factura ${next.code} emitida`);
    },
    [user, showToast]
  );

  const updateInvoiceStatus = useCallback(
    async (invoiceId: string, status: InvoiceStatus) => {
      setInvoices((prev) => prev.map((inv) => (inv.id === invoiceId ? { ...inv, status } : inv)));
      if (user && user.emailVerified) {
        const target = invoices.find((i) => i.id === invoiceId);
        if (target) {
          await updateDoc(doc(db, 'invoices', invoiceId), {
            status,
            updatedAt: serverTimestamp(),
          }).catch((err) =>
            handleFirestoreError(err, OperationType.UPDATE, `invoices/${invoiceId}`)
          );
        }
      }
      showToast(`Factura marcada como ${status}`);
    },
    [invoices, user, showToast]
  );

  const deleteInvoice = useCallback(
    async (invoiceId: string) => {
      setInvoices((prev) => prev.filter((i) => i.id !== invoiceId));
      if (user && user.emailVerified) {
        await deleteDoc(doc(db, 'invoices', invoiceId)).catch((err) =>
          handleFirestoreError(err, OperationType.DELETE, `invoices/${invoiceId}`)
        );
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
      if (user && user.emailVerified) {
        await setDoc(doc(db, 'events', id), {
          ...next,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch((err) => handleFirestoreError(err, OperationType.CREATE, `events/${id}`));
      }
      showToast(`Cita «${next.title}» añadida`);
    },
    [user, showToast]
  );

  const toggleCalendarEvent = useCallback(
    async (eventId: string) => {
      const target = events.find((e) => e.id === eventId);
      if (!target) return;
      const completed = !target.completed;
      setEvents((prev) => prev.map((e) => (e.id === eventId ? { ...e, completed } : e)));
      if (user && user.emailVerified) {
        await updateDoc(doc(db, 'events', eventId), {
          completed,
          updatedAt: serverTimestamp(),
        }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, `events/${eventId}`));
      }
    },
    [events, user]
  );

  const deleteCalendarEvent = useCallback(
    async (eventId: string) => {
      setEvents((prev) => prev.filter((e) => e.id !== eventId));
      if (user && user.emailVerified) {
        await deleteDoc(doc(db, 'events', eventId)).catch((err) =>
          handleFirestoreError(err, OperationType.DELETE, `events/${eventId}`)
        );
      }
      showToast('Evento eliminado');
    },
    [user, showToast]
  );

  const seedCloudDemoData = useCallback(async () => {
    if (!user || !user.emailVerified) return;
    setCloudLoading(true);
    try {
      const uid = user.uid;
      const demoBudgets = createSeedBudgets(uid);
      const demoClients = createSeedClients(uid);
      const demoWorks = createSeedWorks(uid);
      const demoCatalog = createSeedPriceCatalog(uid);

      for (const b of demoBudgets) {
        await persistBudgetTreeToFirestore(uid, b);
      }

      const batch = writeBatch(db);
      for (const c of demoClients) {
        batch.set(doc(db, 'clients', c.id), {
          ...c,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const w of demoWorks) {
        batch.set(doc(db, 'works', w.id), {
          ...w,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const p of demoCatalog) {
        batch.set(doc(db, 'priceItems', p.id), {
          ...p,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit().catch((err) =>
        handleFirestoreError(err, OperationType.WRITE, 'seedCloudDemoData')
      );

      await loadCloudWorkspace(uid, user);
      showToast('Datos de demostración guardados en tu cuenta');
    } finally {
      setCloudLoading(false);
    }
  }, [user, persistBudgetTreeToFirestore, loadCloudWorkspace, showToast]);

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
