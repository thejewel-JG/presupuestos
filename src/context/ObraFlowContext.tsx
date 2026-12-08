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
  createSeedClients,
  createSeedPriceCatalog,
  createSeedWorks,
} from '@/src/data/seedData';
import { computeBudgetFinancials } from '@/src/lib/formatters';
import type {
  AppRoute,
  Budget,
  BudgetChapter,
  BudgetItem,
  BudgetStatus,
  Client,
  ExpenseTicket,
  PriceCatalogItem,
  WorkProject,
} from '@/src/types/obraflow';

const LOCAL_STORAGE_KEY = 'obraflow_workspace_v1';

interface LocalWorkspaceSnapshot {
  budgets: Budget[];
  clients: Client[];
  works: WorkProject[];
  priceCatalog: PriceCatalogItem[];
  tickets: ExpenseTicket[];
  activeCompany: string;
  activeBudgetId: string;
}

function loadLocalSnapshot(): LocalWorkspaceSnapshot {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalWorkspaceSnapshot>;
      if (Array.isArray(parsed.budgets) && parsed.budgets.length > 0) {
        return {
          budgets: parsed.budgets,
          clients: Array.isArray(parsed.clients) ? parsed.clients : createSeedClients(),
          works: Array.isArray(parsed.works) ? parsed.works : createSeedWorks(),
          priceCatalog: Array.isArray(parsed.priceCatalog)
            ? parsed.priceCatalog
            : createSeedPriceCatalog(),
          tickets: Array.isArray(parsed.tickets) ? parsed.tickets : INITIAL_EXPENSE_TICKETS,
          activeCompany: parsed.activeCompany || COMPANIES[0],
          activeBudgetId: parsed.activeBudgetId || parsed.budgets[0].id,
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
    activeCompany: COMPANIES[0],
    activeBudgetId: initialBudgets[0].id,
  };
}

interface ObraFlowContextValue {
  route: AppRoute;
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
  saveBudget: (updated: Budget) => Promise<void>;
  createNewBudget: (newBudget: Budget) => Promise<void>;
  updateBudgetStatus: (budgetId: string, status: BudgetStatus) => Promise<void>;
  deleteBudget: (budgetId: string) => Promise<void>;
  addClient: (client: Omit<Client, 'id' | 'ownerId'>) => Promise<void>;
  addWorkProject: (work: Omit<WorkProject, 'id' | 'ownerId'>) => Promise<void>;
  updateWorkProgress: (workId: string, progressPercent: number, actualCost: number) => Promise<void>;
  addPriceCatalogItem: (item: Omit<PriceCatalogItem, 'id' | 'ownerId'>) => Promise<void>;
  addExpenseTicket: (ticket: Omit<ExpenseTicket, 'id'>) => void;
  seedCloudDemoData: () => Promise<void>;
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const ObraFlowContext = createContext<ObraFlowContextValue | null>(null);

export const ObraFlowProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialSnapshot = useState<LocalWorkspaceSnapshot>(() => loadLocalSnapshot())[0];

  const [route, setRoute] = useState<AppRoute>('landing');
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

  const [activeCompany, setActiveCompanyState] = useState(initialSnapshot.activeCompany);
  const [globalSearch, setGlobalSearch] = useState('');
  const [budgets, setBudgets] = useState<Budget[]>(initialSnapshot.budgets);
  const [activeBudgetId, setActiveBudgetId] = useState(initialSnapshot.activeBudgetId);
  const [clients, setClients] = useState<Client[]>(initialSnapshot.clients);
  const [works, setWorks] = useState<WorkProject[]>(initialSnapshot.works);
  const [priceCatalog, setPriceCatalog] = useState<PriceCatalogItem[]>(initialSnapshot.priceCatalog);
  const [tickets, setTickets] = useState<ExpenseTicket[]>(initialSnapshot.tickets);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3500);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  // Sync dark mode class on <html>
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

  // Persist local demo state when not signed in
  useEffect(() => {
    if (user) return;
    try {
      const snap: LocalWorkspaceSnapshot = {
        budgets,
        clients,
        works,
        priceCatalog,
        tickets,
        activeCompany,
        activeBudgetId,
      };
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(snap));
    } catch {
      // ignore storage quota
    }
  }, [user, budgets, clients, works, priceCatalog, tickets, activeCompany, activeBudgetId]);

  const loadCloudWorkspace = useCallback(async (uid: string, authUser: User) => {
    setCloudLoading(true);
    setCloudError(null);
    try {
      // Ensure user profile exists
      const userRef = doc(db, 'users', uid);
      try {
        const userSnap = await getDoc(userRef);
        if (!userSnap.exists()) {
          await setDoc(userRef, {
            uid,
            displayName: (authUser.displayName || 'Profesional ObraFlow').slice(0, 100),
            email: (authUser.email || '').slice(0, 160),
            companyName: COMPANIES[0],
            activeCompany: COMPANIES[0],
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          const data = userSnap.data();
          if (typeof data.activeCompany === 'string') {
            setActiveCompanyState(data.activeCompany);
          }
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
      }

      // Load budgets + chapters + items
      let loadedBudgets: Budget[] = [];
      try {
        const bQuery = query(
          collection(db, 'budgets'),
          where('ownerId', '==', uid),
          limit(30)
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
                  limit(50)
                )
              ),
              getDocs(
                query(
                  collection(db, 'budgets', bDoc.id, 'items'),
                  where('ownerId', '==', uid),
                  limit(100)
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

            return {
              id: bDoc.id,
              ownerId: uid,
              code: String(bData.code || 'PRE-2026'),
              title: String(bData.title || ''),
              clientName: String(bData.clientName || ''),
              clientAddress: String(bData.clientAddress || ''),
              clientPhone: String(bData.clientPhone || ''),
              validityDate: String(bData.validityDate || ''),
              status: (bData.status as BudgetStatus) || 'borrador',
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
              dateLabel: '08/12/2026',
              chapters,
              items,
            };
          })
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'budgets');
      }

      // Load clients, works, priceItems
      const [cSnap, wSnap, pSnap] = await Promise.all([
        getDocs(query(collection(db, 'clients'), where('ownerId', '==', uid), limit(50))).catch(
          (err) => handleFirestoreError(err, OperationType.LIST, 'clients')
        ),
        getDocs(query(collection(db, 'works'), where('ownerId', '==', uid), limit(50))).catch(
          (err) => handleFirestoreError(err, OperationType.LIST, 'works')
        ),
        getDocs(query(collection(db, 'priceItems'), where('ownerId', '==', uid), limit(50))).catch(
          (err) => handleFirestoreError(err, OperationType.LIST, 'priceItems')
        ),
      ]);

      setBudgets(loadedBudgets);
      if (loadedBudgets.length > 0) {
        setActiveBudgetId(loadedBudgets[0].id);
      } else {
        setActiveBudgetId('');
      }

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
        setActiveBudgetId(snap.activeBudgetId);
      }
    });
    return unsub;
  }, [loadCloudWorkspace]);

  const navigate = useCallback((nextRoute: AppRoute, budgetId?: string) => {
    if (budgetId) {
      setActiveBudgetId(budgetId);
    }
    setRoute(nextRoute);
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
        setRoute('dashboard');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo iniciar sesión con Google.';
      showToast(msg);
    }
  }, [route, showToast]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    showToast('Sesión cerrada. Modo demostración local activo.');
    setRoute('landing');
  }, [showToast]);

  const setActiveCompany = useCallback(
    (company: string) => {
      setActiveCompanyState(company);
      if (user && user.emailVerified) {
        const userRef = doc(db, 'users', user.uid);
        void updateDoc(userRef, {
          activeCompany: company.slice(0, 120),
          updatedAt: serverTimestamp(),
        }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`));
      }
    },
    [user]
  );

  const persistBudgetTreeToFirestore = useCallback(
    async (uid: string, budget: Budget) => {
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

      const batch = writeBatch(db);
      if (!existingSnap.exists()) {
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
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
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
          updatedAt: serverTimestamp(),
        });
      }

      // Sync chapters
      const existingChSnap = await getDocs(
        query(
          collection(db, 'budgets', budget.id, 'chapters'),
          where('ownerId', '==', uid),
          limit(50)
        )
      ).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, `budgets/${budget.id}/chapters`)
      );
      const nextChIds = new Set(budget.chapters.map((c) => c.id));
      for (const chDoc of existingChSnap.docs) {
        if (!nextChIds.has(chDoc.id)) {
          batch.delete(chDoc.ref);
        }
      }
      const existingChIds = new Set(existingChSnap.docs.map((d) => d.id));
      for (const ch of budget.chapters) {
        const chRef = doc(db, 'budgets', budget.id, 'chapters', ch.id);
        if (existingChIds.has(ch.id)) {
          batch.update(chRef, {
            code: ch.code.slice(0, 16),
            name: ch.name.slice(0, 120),
            sortOrder: ch.sortOrder,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(chRef, {
            budgetId: budget.id,
            ownerId: uid,
            code: ch.code.slice(0, 16),
            name: ch.name.slice(0, 120),
            sortOrder: ch.sortOrder,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }

      // Sync items
      const existingItemSnap = await getDocs(
        query(
          collection(db, 'budgets', budget.id, 'items'),
          where('ownerId', '==', uid),
          limit(100)
        )
      ).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, `budgets/${budget.id}/items`)
      );
      const nextItemIds = new Set(budget.items.map((i) => i.id));
      for (const itDoc of existingItemSnap.docs) {
        if (!nextItemIds.has(itDoc.id)) {
          batch.delete(itDoc.ref);
        }
      }
      const existingItemIds = new Set(existingItemSnap.docs.map((d) => d.id));
      for (const item of budget.items) {
        const itemRef = doc(db, 'budgets', budget.id, 'items', item.id);
        if (existingItemIds.has(item.id)) {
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
          });
        } else {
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
          });
        }
      }

      await batch.commit().catch((err) =>
        handleFirestoreError(err, OperationType.WRITE, `budgets/${budget.id}`)
      );
    },
    []
  );

  const saveBudget = useCallback(
    async (updated: Budget) => {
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
      const normalized: Budget = {
        ...newBudget,
        ownerId,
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

  const updateBudgetStatus = useCallback(
    async (budgetId: string, status: BudgetStatus) => {
      setBudgets((prev) => prev.map((b) => (b.id === budgetId ? { ...b, status } : b)));
      if (user && user.emailVerified) {
        const ref = doc(db, 'budgets', budgetId);
        await updateDoc(ref, {
          status,
          updatedAt: serverTimestamp(),
        }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, `budgets/${budgetId}`));
      }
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
        await deleteDoc(doc(db, 'budgets', budgetId)).catch((err) =>
          handleFirestoreError(err, OperationType.DELETE, `budgets/${budgetId}`)
        );
      }
      showToast('Presupuesto eliminado');
    },
    [activeBudgetId, user, showToast]
  );

  const addClient = useCallback(
    async (clientInput: Omit<Client, 'id' | 'ownerId'>) => {
      const id = `cli-${Date.now()}`;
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

  const addWorkProject = useCallback(
    async (workInput: Omit<WorkProject, 'id' | 'ownerId'>) => {
      const id = `ob-${Date.now()}`;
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

  const addPriceCatalogItem = useCallback(
    async (itemInput: Omit<PriceCatalogItem, 'id' | 'ownerId'>) => {
      const id = `cat-${Date.now()}`;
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

  const addExpenseTicket = useCallback(
    (ticketInput: Omit<ExpenseTicket, 'id'>) => {
      const next: ExpenseTicket = { id: `tic-${Date.now()}`, ...ticketInput };
      setTickets((prev) => [next, ...prev]);
      showToast(`Ticket de ${next.supplier} contabilizado`);
    },
    [showToast]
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
        navigate,
        darkMode,
        toggleDarkMode,
        authReady,
        user,
        cloudLoading,
        cloudError,
        signInWithGoogle,
        signOutUser,
        activeCompany,
        setActiveCompany,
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
        saveBudget,
        createNewBudget,
        updateBudgetStatus,
        deleteBudget,
        addClient,
        addWorkProject,
        updateWorkProgress,
        addPriceCatalogItem,
        addExpenseTicket,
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
