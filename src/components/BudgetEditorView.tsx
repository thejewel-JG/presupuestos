import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Database,
  Download,
  Eye,
  EyeOff,
  FolderPlus,
  HardHat,
  Link2,
  Lock,
  Paperclip,
  Plus,
  Redo2,
  Send,
  SunMoon,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { useObraFlow } from '@/src/context/ObraFlowContext';
import { ClientPortalModal } from '@/src/components/ClientPortalModal';
import { exportBudgetToBc3, exportBudgetToExcelCsv } from '@/src/lib/exportUtils';
import {
  applyQualityTierToBudget,
  computeBudgetFinancials,
  formatDateEs,
  formatEuro,
  formatNumberEs,
  formatPercent,
} from '@/src/lib/formatters';
import type { Budget, BudgetAttachment, BudgetChapter, BudgetItem, QualityTier } from '@/src/types/obraflow';

export const BudgetEditorView: React.FC = () => {
  const {
    activeBudget,
    budgets,
    setActiveBudgetId,
    saveBudget,
    duplicateBudget,
    updateBudgetStatus,
    publishClientPortal,
    convertBudgetToWork,
    priceCatalog,
    navigate,
    toggleDarkMode,
    showToast,
  } = useObraFlow();

  const [draft, setDraft] = useState<Budget | null>(activeBudget);
  const [history, setHistory] = useState<Budget[]>([]);
  const [future, setFuture] = useState<Budget[]>([]);
  const [selectedChapterId, setSelectedChapterId] = useState<string>('all');
  const [hideInternalCosts, setHideInternalCosts] = useState(false);
  const [savingState, setSavingState] = useState<'saved' | 'saving'>('saved');

  const [exportOpen, setExportOpen] = useState(false);
  const [portalOpen, setPortalOpen] = useState(false);
  const [tiersModalOpen, setTiersModalOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'catalog' | 'templates' | 'attachments' | null>(null);
  const [newChapterModal, setNewChapterModal] = useState(false);
  const [newChapterName, setNewChapterName] = useState('');

  const saveTimerRef = useRef<number | null>(null);
  const attachmentInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraft(activeBudget);
    setHistory([]);
    setFuture([]);
    setSelectedChapterId('all');
  }, [activeBudget?.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExportOpen(false);
        setDrawerTab(null);
        setTiersModalOpen(false);
        setNewChapterModal(false);
        setPortalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const isFinalized = draft?.status === 'finalizado';

  const scheduleSave = (nextBudget: Budget) => {
    if (nextBudget.status === 'finalizado') return;
    setSavingState('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void saveBudget(nextBudget).then(() => setSavingState('saved'));
    }, 650);
  };

  const commitChange = (updater: (curr: Budget) => Budget) => {
    if (!draft || draft.status === 'finalizado') {
      if (draft?.status === 'finalizado') {
        showToast('Presupuesto finalizado: duplica una copia para editarlo.');
      }
      return;
    }
    const next = updater(draft);
    setHistory((prev) => [...prev.slice(-24), draft]);
    setFuture([]);
    setDraft(next);
    scheduleSave(next);
  };

  const handleUndo = () => {
    if (history.length === 0 || !draft) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setFuture((f) => [draft, ...f]);
    setDraft(prev);
    scheduleSave(prev);
  };

  const handleRedo = () => {
    if (future.length === 0 || !draft) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setHistory((h) => [...h, draft]);
    setDraft(next);
    scheduleSave(next);
  };

  const financials = useMemo(() => {
    if (!draft) return null;
    return computeBudgetFinancials(
      draft.items,
      draft.transportCost,
      draft.subcontractCost,
      draft.indirectRate,
      draft.ivaRate
    );
  }, [draft]);

  if (!draft || !financials) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 gap-4">
        <p className="font-title text-title-md">No hay ningún presupuesto seleccionado.</p>
        <button
          type="button"
          onClick={() => navigate('dashboard')}
          className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
        >
          Volver al panel
        </button>
      </div>
    );
  }

  const visibleItems =
    selectedChapterId === 'all'
      ? draft.items
      : draft.items.filter((i) => i.chapterId === selectedChapterId);

  const handleAddChapter = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newChapterName.trim();
    if (!name) return;
    const code = String(draft.chapters.length + 1).padStart(2, '0');
    const newCh: BudgetChapter = {
      id: `ch-${Date.now()}`,
      budgetId: draft.id,
      ownerId: draft.ownerId,
      code,
      name,
      sortOrder: draft.chapters.length + 1,
    };
    commitChange((curr) => ({
      ...curr,
      chapters: [...curr.chapters, newCh],
    }));
    setSelectedChapterId(newCh.id);
    setNewChapterName('');
    setNewChapterModal(false);
    showToast(`Capítulo ${code}. ${name} añadido`);
  };

  const handleAddItem = (preset?: Partial<BudgetItem>) => {
    const targetChapter =
      selectedChapterId !== 'all'
        ? selectedChapterId
        : draft.chapters[0]?.id || 'ch-default';
    const nextItem: BudgetItem = {
      id: `item-${Date.now()}`,
      budgetId: draft.id,
      ownerId: draft.ownerId,
      chapterId: targetChapter,
      code: preset?.code || `PAR-${String(draft.items.length + 1).padStart(3, '0')}`,
      title: preset?.title || 'Nueva partida de obra',
      description: preset?.description || 'Descripción técnica y materiales incluidos',
      unit: preset?.unit || 'ud',
      quantity: preset?.quantity ?? 1,
      laborCost: preset?.laborCost ?? 120,
      materialCost: preset?.materialCost ?? 80,
      unitPrice: preset?.unitPrice ?? 285,
      vatRate: preset?.vatRate ?? draft.ivaRate,
      isOptional: false,
      isAiEstimate: false,
      sortOrder: draft.items.length + 1,
    };
    commitChange((curr) => ({
      ...curr,
      items: [...curr.items, nextItem],
    }));
  };

  const updateItemField = (
    itemId: string,
    field: keyof BudgetItem,
    value: string | number | boolean
  ) => {
    commitChange((curr) => ({
      ...curr,
      items: curr.items.map((it) => (it.id === itemId ? { ...it, [field]: value } : it)),
    }));
  };

  const handleApplyTier = (tier: QualityTier) => {
    const updated = applyQualityTierToBudget(draft, tier);
    commitChange(() => updated);
    setTiersModalOpen(false);
    showToast(`Calidad aplicada: ${tier.toUpperCase()}`);
  };

  return (
    <div className="bg-light-background dark:bg-dark-background text-light-on-background dark:text-dark-on-background font-body antialiased min-h-screen flex flex-col">
      {/* Barra superior del editor */}
      <header className="h-16 bg-light-surface-container-lowest dark:bg-dark-surface border-b border-light-outline-variant dark:border-dark-outline-variant px-4 lg:px-5 flex items-center justify-between gap-4 shrink-0 no-print">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            aria-label="Volver al panel"
            className="inline-flex items-center justify-center w-9 h-9 rounded border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <select
                aria-label="Cambiar presupuesto"
                value={draft.id}
                onChange={(e) => setActiveBudgetId(e.target.value)}
                className="font-mono text-mono-md text-light-primary dark:text-dark-primary bg-transparent border-0 p-0 focus:ring-0 cursor-pointer"
              >
                {budgets.map((b) => (
                  <option key={b.id} value={b.id} className="text-light-on-surface">
                    {b.code}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={draft.title}
                onChange={(e) =>
                  commitChange((curr) => ({ ...curr, title: e.target.value }))
                }
                aria-label="Título del presupuesto"
                className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface bg-transparent border border-transparent hover:border-light-outline-variant focus:border-light-primary rounded px-1.5 py-0.5 truncate min-w-[200px] sm:min-w-[320px] focus:outline-none"
              />
            </div>
            <p className="font-body text-body-sm text-success flex items-center gap-1">
              <Check className="w-3.5 h-3.5" />
              {savingState === 'saving'
                ? 'Guardando cambios...'
                : `Guardado automático · ${draft.versionLabel}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 relative">
          <button
            type="button"
            onClick={() => setHideInternalCosts((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded border font-label text-label-md cursor-pointer whitespace-nowrap ${
              hideInternalCosts
                ? 'border-light-primary bg-light-primary-container text-light-on-primary-container'
                : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
            }`}
          >
            {hideInternalCosts ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            <span className="hidden md:inline">
              {hideInternalCosts ? 'Mostrar costes internos' : 'Ocultar costes al cliente'}
            </span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setExportOpen((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low font-label text-label-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">PDF / Excel / BC3</span>
            </button>
            {exportOpen && (
              <div className="absolute right-0 top-11 z-40 w-52 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg shadow-lg p-1.5 flex flex-col">
                <button
                  type="button"
                  onClick={() => {
                    setExportOpen(false);
                    setPortalOpen(true);
                  }}
                  className="text-left px-3 py-2 rounded font-label text-label-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer"
                >
                  Vista previa / PDF A4
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExportOpen(false);
                    exportBudgetToExcelCsv(draft, !hideInternalCosts);
                    showToast('Archivo Excel (.csv) descargado');
                  }}
                  className="text-left px-3 py-2 rounded font-label text-label-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer"
                >
                  Exportar Excel (.csv)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExportOpen(false);
                    exportBudgetToBc3(draft);
                    showToast('Archivo FIEBDC-3 (.bc3) descargado');
                  }}
                  className="text-left px-3 py-2 rounded font-label text-label-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer"
                >
                  Exportar formato BC3
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label="Cambiar modo"
            className="w-9 h-9 rounded flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer"
          >
            <SunMoon className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              void (async () => {
                const url = await publishClientPortal(draft);
                setDraft((prev) =>
                  prev ? { ...prev, status: prev.status === 'borrador' ? 'enviado' : prev.status } : prev
                );
                try {
                  await navigator.clipboard.writeText(url);
                  showToast(`Enlace del portal copiado al portapapeles (${draft.code})`);
                } catch {
                  showToast(`Portal publicado para ${draft.code}`);
                }
                setPortalOpen(true);
              })();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-tertiary font-label text-label-md shadow-sm cursor-pointer whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            <span>Enviar al cliente</span>
          </button>
        </div>
      </header>

      {/* Cuerpo distribuido en tres zonas */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 no-print">
        {/* Panel izquierdo */}
        <aside className="lg:col-span-2 bg-light-surface-container-lowest dark:bg-dark-surface border-r border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-5">
          <div>
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              CLIENTE Y OBRA
            </span>
            <div className="mt-2 p-3 rounded-lg bg-light-background dark:bg-dark-background border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1.5">
              <input
                type="text"
                value={draft.clientName}
                onChange={(e) =>
                  commitChange((curr) => ({ ...curr, clientName: e.target.value }))
                }
                aria-label="Nombre del cliente"
                className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface bg-transparent border-b border-transparent focus:border-light-primary focus:outline-none"
              />
              <input
                type="text"
                value={draft.clientAddress}
                onChange={(e) =>
                  commitChange((curr) => ({ ...curr, clientAddress: e.target.value }))
                }
                aria-label="Dirección de obra"
                className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant bg-transparent border-b border-transparent focus:border-light-primary focus:outline-none"
              />
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Validez: {draft.validityDate}
              </p>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                CAPÍTULOS
              </span>
              <button
                type="button"
                onClick={() => setNewChapterModal(true)}
                className="text-light-primary dark:text-dark-primary font-label text-label-sm cursor-pointer"
              >
                + Añadir
              </button>
            </div>
            <ul className="flex flex-col gap-1 font-body text-body-sm">
              <li>
                <button
                  type="button"
                  onClick={() => setSelectedChapterId('all')}
                  className={`w-full px-2.5 py-1.5 rounded flex justify-between cursor-pointer ${
                    selectedChapterId === 'all'
                      ? 'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-medium'
                      : 'hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                  }`}
                >
                  <span>Todos los capítulos</span>
                  <span className="tabular-nums">{formatEuro(financials.subtotal)}</span>
                </button>
              </li>
              {draft.chapters.map((ch) => {
                const chSum = draft.items
                  .filter((i) => i.chapterId === ch.id && !i.isOptional)
                  .reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);
                const active = selectedChapterId === ch.id;
                return (
                  <li key={ch.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedChapterId(ch.id)}
                      className={`w-full px-2.5 py-1.5 rounded flex justify-between gap-2 text-left cursor-pointer ${
                        active
                          ? 'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-medium'
                          : 'hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                      }`}
                    >
                      <span className="truncate">
                        {ch.code}. {ch.name}
                      </span>
                      <span className="tabular-nums shrink-0">{formatEuro(chSum)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              RECURSOS
            </span>
            <button
              type="button"
              onClick={() => setDrawerTab('catalog')}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container font-label text-label-md text-left cursor-pointer"
            >
              <Database className="w-4 h-4 text-light-primary dark:text-dark-primary" /> Base de precios
            </button>
            <button
              type="button"
              onClick={() => setDrawerTab('templates')}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container font-label text-label-md text-left cursor-pointer"
            >
              <Copy className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant" />{' '}
              Plantillas
            </button>
            <button
              type="button"
              onClick={() => setDrawerTab('attachments')}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container font-label text-label-md text-left cursor-pointer"
            >
              <Paperclip className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant" />{' '}
              Adjuntos ({(draft.attachments || []).length})
            </button>
          </div>
        </aside>

        {/* Zona central: Tabla editable tipo hoja de cálculo */}
        <main className="lg:col-span-7 p-4 flex flex-col gap-4 overflow-x-auto">
          {isFinalized && (
            <div className="p-3 rounded-lg bg-warning-container text-on-warning-container flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-body text-body-sm">
                <Lock className="w-4 h-4 shrink-0" />
                <span>
                  Este presupuesto está <strong>finalizado</strong> (solo lectura). Duplícalo para crear una nueva versión editable.
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  void duplicateBudget(draft).then((clone) => setActiveBudgetId(clone.id));
                }}
                className="px-3 py-1 rounded bg-light-primary text-light-on-primary font-label text-label-sm cursor-pointer"
              >
                Duplicar como borrador
              </button>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleAddItem()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-primary text-light-on-primary hover:bg-light-tertiary font-label text-label-md cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" /> Nueva partida
              </button>
              <button
                type="button"
                onClick={() => setNewChapterModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low font-label text-label-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer whitespace-nowrap"
              >
                <FolderPlus className="w-4 h-4" /> Nuevo capítulo
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleUndo}
                disabled={history.length === 0}
                aria-label="Deshacer"
                className="p-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low disabled:opacity-40 cursor-pointer"
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={future.length === 0}
                aria-label="Rehacer"
                className="p-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low disabled:opacity-40 cursor-pointer"
              >
                <Redo2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg overflow-x-auto shadow-sm">
            <table className="w-full text-left border-collapse min-w-[920px]">
              <thead className="bg-light-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant">
                <tr>
                  <th className="px-3 py-2.5 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Código
                  </th>
                  <th className="px-3 py-2.5 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Partida y descripción
                  </th>
                  <th className="px-3 py-2.5 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Ud
                  </th>
                  <th className="px-3 py-2.5 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-right">
                    Cant.
                  </th>
                  {!hideInternalCosts && (
                    <>
                      <th className="px-3 py-2.5 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-right">
                        Coste
                      </th>
                      <th className="px-3 py-2.5 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-right">
                        M. Obra
                      </th>
                      <th className="px-3 py-2.5 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-right">
                        Mat.
                      </th>
                    </>
                  )}
                  <th className="px-3 py-2.5 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-right">
                    P. Unit.
                  </th>
                  {!hideInternalCosts && (
                    <th className="px-3 py-2.5 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-right">
                      Margen
                    </th>
                  )}
                  <th className="px-3 py-2.5 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-right">
                    IVA
                  </th>
                  <th className="px-3 py-2.5 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-right">
                    Total
                  </th>
                  <th className="px-2 py-2.5" aria-label="Acciones" />
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant font-body text-body-sm">
                {visibleItems.map((item) => {
                  const unitCost = item.laborCost + item.materialCost;
                  const marginPct =
                    item.unitPrice > 0 ? ((item.unitPrice - unitCost) / item.unitPrice) * 100 : 0;
                  const lineTotal = item.quantity * item.unitPrice;
                  return (
                    <tr
                      key={item.id}
                      className={
                        item.isOptional
                          ? 'bg-light-surface-container-low/70 dark:bg-dark-surface-container/60'
                          : 'hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                      }
                    >
                      <td className="px-3 py-2.5 font-mono text-mono-sm align-top">
                        <input
                          type="text"
                          value={item.code}
                          onChange={(e) => updateItemField(item.id, 'code', e.target.value)}
                          className="w-20 bg-transparent border border-transparent focus:border-light-primary rounded px-1 py-0.5 font-mono text-mono-sm focus:outline-none"
                        />
                      </td>
                      <td className="px-3 py-2.5 align-top">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            title="Marcar/desmarcar como partida opcional"
                            onClick={() => updateItemField(item.id, 'isOptional', !item.isOptional)}
                            className={`px-1.5 py-0.5 rounded font-label text-label-sm cursor-pointer shrink-0 ${
                              item.isOptional
                                ? 'bg-light-primary-container text-light-on-primary-container'
                                : 'bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant opacity-50 hover:opacity-100'
                            }`}
                          >
                            {item.isOptional ? 'Opcional' : 'Base'}
                          </button>
                          <input
                            type="text"
                            value={item.title}
                            onChange={(e) => updateItemField(item.id, 'title', e.target.value)}
                            className="w-full font-medium text-light-on-surface dark:text-dark-on-surface bg-transparent border border-transparent focus:border-light-primary rounded px-1 py-0.5 focus:outline-none"
                          />
                        </div>
                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) =>
                            updateItemField(item.id, 'description', e.target.value)
                          }
                          className="w-full text-light-on-surface-variant dark:text-dark-on-surface-variant bg-transparent border border-transparent focus:border-light-primary rounded px-1 py-0.5 mt-0.5 focus:outline-none"
                        />
                      </td>
                      <td className="px-3 py-2.5 align-top">
                        <input
                          type="text"
                          value={item.unit}
                          onChange={(e) => updateItemField(item.id, 'unit', e.target.value)}
                          className="w-12 bg-transparent border border-transparent focus:border-light-primary rounded px-1 py-0.5 focus:outline-none"
                        />
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums align-top">
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          value={item.quantity}
                          onChange={(e) =>
                            updateItemField(item.id, 'quantity', Number(e.target.value) || 0)
                          }
                          className="w-16 text-right tabular-nums bg-transparent border border-transparent focus:border-light-primary rounded px-1 py-0.5 focus:outline-none"
                        />
                      </td>
                      {!hideInternalCosts && (
                        <>
                          <td className="px-3 py-2.5 text-right tabular-nums align-top text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {formatEuro(unitCost)}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums align-top">
                            <input
                              type="number"
                              step="1"
                              min="0"
                              value={item.laborCost}
                              onChange={(e) =>
                                updateItemField(item.id, 'laborCost', Number(e.target.value) || 0)
                              }
                              className="w-16 text-right tabular-nums bg-transparent border border-transparent focus:border-light-primary rounded px-1 py-0.5 focus:outline-none"
                            />
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums align-top">
                            <input
                              type="number"
                              step="1"
                              min="0"
                              value={item.materialCost}
                              onChange={(e) =>
                                updateItemField(
                                  item.id,
                                  'materialCost',
                                  Number(e.target.value) || 0
                                )
                              }
                              className="w-16 text-right tabular-nums bg-transparent border border-transparent focus:border-light-primary rounded px-1 py-0.5 focus:outline-none"
                            />
                          </td>
                        </>
                      )}
                      <td className="px-3 py-2.5 text-right tabular-nums font-medium align-top">
                        <input
                          type="number"
                          step="1"
                          min="0"
                          value={Number(item.unitPrice.toFixed(2))}
                          onChange={(e) =>
                            updateItemField(item.id, 'unitPrice', Number(e.target.value) || 0)
                          }
                          className="w-20 text-right tabular-nums font-medium bg-transparent border border-transparent focus:border-light-primary rounded px-1 py-0.5 focus:outline-none"
                        />
                      </td>
                      {!hideInternalCosts && (
                        <td
                          className={`px-3 py-2.5 text-right tabular-nums align-top ${
                            marginPct >= 20 ? 'text-success' : 'text-warning'
                          }`}
                        >
                          {formatPercent(marginPct, 1)}
                        </td>
                      )}
                      <td className="px-3 py-2.5 text-right tabular-nums align-top">
                        <select
                          aria-label="Tipo de IVA"
                          value={item.vatRate}
                          onChange={(e) =>
                            updateItemField(item.id, 'vatRate', Number(e.target.value))
                          }
                          className="bg-transparent border-0 p-0 text-right font-body text-body-sm focus:ring-0 cursor-pointer"
                        >
                          <option value={10}>10 %</option>
                          <option value={21}>21 %</option>
                        </select>
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums font-semibold align-top">
                        {formatEuro(lineTotal)}
                      </td>
                      <td className="px-2 py-2.5 align-top">
                        <button
                          type="button"
                          onClick={() =>
                            commitChange((curr) => ({
                              ...curr,
                              items: curr.items.filter((x) => x.id !== item.id),
                            }))
                          }
                          aria-label="Eliminar partida"
                          className="p-1 text-light-on-surface-variant hover:text-light-error cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </main>

        {/* Panel derecho: Desglose de costes y rentabilidad */}
        <aside className="lg:col-span-3 bg-light-surface-container-lowest dark:bg-dark-surface border-l border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-col justify-between gap-5">
          <div className="flex flex-col gap-4">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Resumen económico
            </h2>

            <div className="flex flex-col gap-2 font-body text-body-sm pb-4 border-b border-light-outline-variant dark:border-dark-outline-variant">
              <div className="flex justify-between">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Mano de obra
                </span>
                <span className="tabular-nums">{formatEuro(financials.totalLabor)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Materiales
                </span>
                <span className="tabular-nums">{formatEuro(financials.totalMaterial)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Subcontrataciones
                </span>
                <input
                  type="number"
                  min="0"
                  step="10"
                  value={draft.subcontractCost}
                  onChange={(e) =>
                    commitChange((curr) => ({
                      ...curr,
                      subcontractCost: Number(e.target.value) || 0,
                    }))
                  }
                  className="w-24 text-right tabular-nums bg-transparent border border-light-outline-variant dark:border-dark-outline-variant rounded px-1.5 py-0.5 text-body-sm"
                />
              </div>
              <div className="flex justify-between items-center">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Transporte y vertedero
                </span>
                <input
                  type="number"
                  min="0"
                  step="10"
                  value={draft.transportCost}
                  onChange={(e) =>
                    commitChange((curr) => ({
                      ...curr,
                      transportCost: Number(e.target.value) || 0,
                    }))
                  }
                  className="w-24 text-right tabular-nums bg-transparent border border-light-outline-variant dark:border-dark-outline-variant rounded px-1.5 py-0.5 text-body-sm"
                />
              </div>
              <div className="flex justify-between">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Gastos indirectos ({draft.indirectRate} %)
                </span>
                <span className="tabular-nums">{formatEuro(financials.indirectCost)}</span>
              </div>
              <div className="flex justify-between font-medium pt-1">
                <span>Coste total previsto</span>
                <span className="tabular-nums">{formatEuro(financials.totalCost)}</span>
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-success-container text-on-success-container flex items-center justify-between">
              <div>
                <p className="font-label text-label-sm">Beneficio previsto</p>
                <p className="font-headline text-headline-md tabular-nums">
                  {formatEuro(financials.profit)}
                </p>
              </div>
              <div className="text-right">
                <p className="font-label text-label-sm">Margen</p>
                <p className="font-headline text-headline-md tabular-nums">
                  {formatNumberEs(financials.marginPercent, 2)} %
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2 font-body text-body-md pt-2">
              <div className="flex justify-between">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Base imponible
                </span>
                <span className="tabular-nums">{formatEuro(financials.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  IVA reducido ({draft.ivaRate} %)
                </span>
                <span className="tabular-nums">{formatEuro(financials.vatAmount)}</span>
              </div>
              <div className="flex justify-between font-headline text-headline-md pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant">
                <span>Total final</span>
                <span className="tabular-nums text-light-primary dark:text-dark-primary">
                  {formatEuro(financials.totalWithVat)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            {draft.status === 'aceptado' && (
              <button
                type="button"
                onClick={() => {
                  void convertBudgetToWork(draft).then(() => navigate('works'));
                }}
                className="w-full py-2.5 rounded bg-success text-white font-label text-label-md hover:opacity-95 cursor-pointer flex items-center justify-center gap-1.5"
              >
                <HardHat className="w-4 h-4" />
                <span>Convertir en obra</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setTiersModalOpen(true)}
              disabled={isFinalized}
              className="w-full py-2.5 rounded bg-light-secondary text-light-on-secondary font-label text-label-md hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              Generar 3 calidades (Eco / Est / Prem)
            </button>
            <button
              type="button"
              onClick={() => setPortalOpen(true)}
              className="w-full py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer"
            >
              Vista previa A4 y Portal Cliente
            </button>
            <button
              type="button"
              onClick={() => {
                void publishClientPortal(draft).then(async (url) => {
                  try {
                    await navigator.clipboard.writeText(url);
                    showToast('Enlace público del portal copiado');
                  } catch {
                    showToast(url);
                  }
                });
              }}
              className="w-full py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Link2 className="w-4 h-4" />
              <span>Copiar enlace portal cliente</span>
            </button>
          </div>
        </aside>
      </div>

      {/* Modal nuevo capítulo */}
      {newChapterModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleAddChapter}
            className="max-w-sm w-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-5 shadow-lg flex flex-col gap-4"
          >
            <h3 className="font-headline text-headline-sm">Añadir capítulo</h3>
            <input
              type="text"
              required
              autoFocus
              value={newChapterName}
              onChange={(e) => setNewChapterName(e.target.value)}
              placeholder="Ej. Electricidad e iluminación"
              className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewChapterModal(false)}
                className="px-3 py-1.5 rounded border border-light-outline-variant font-label text-label-md cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
              >
                Añadir
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Drawer Base de precios / Plantillas / Adjuntos */}
      {drawerTab && (
        <div className="fixed inset-0 z-50 bg-black/50 flex justify-end">
          <div className="w-full max-w-md bg-light-surface-container-lowest dark:bg-dark-surface border-l border-light-outline-variant dark:border-dark-outline-variant h-full p-6 flex flex-col gap-4 overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-headline-sm">
                {drawerTab === 'catalog'
                  ? 'Base de precios ObraFlow'
                  : drawerTab === 'templates'
                    ? 'Duplicar desde presupuestos'
                    : `Archivos adjuntos (${(draft.attachments || []).length})`}
              </h3>
              <button
                type="button"
                onClick={() => setDrawerTab(null)}
                className="p-1.5 rounded hover:bg-light-surface-container-low cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {drawerTab === 'catalog' && (
              <div className="flex flex-col gap-3">
                {priceCatalog.map((cat) => (
                  <div
                    key={cat.id}
                    className="p-3 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant flex items-start justify-between gap-3"
                  >
                    <div>
                      <p className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">
                        {cat.code} · {cat.chapterName}
                      </p>
                      <p className="font-body text-body-md font-medium">{cat.title}</p>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {formatEuro(cat.unitPrice)} / {cat.unit}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        handleAddItem({
                          code: cat.code,
                          title: cat.title,
                          description: cat.description,
                          unit: cat.unit,
                          laborCost: cat.laborCost,
                          materialCost: cat.materialCost,
                          unitPrice: cat.unitPrice,
                          vatRate: cat.vatRate,
                        });
                        showToast(`${cat.code} insertada en el presupuesto`);
                      }}
                      className="px-2.5 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm shrink-0 cursor-pointer"
                    >
                      + Insertar
                    </button>
                  </div>
                ))}
              </div>
            )}

            {drawerTab === 'templates' && (
              <div className="flex flex-col gap-3 font-body text-body-sm">
                <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Inserta las partidas de otro presupuesto existente en el presupuesto actual o duplícalo.
                </p>
                {budgets
                  .filter((b) => b.id !== draft.id)
                  .map((tpl) => (
                    <div
                      key={tpl.id}
                      className="p-3 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-medium truncate">{tpl.title}</p>
                        <p className="text-light-on-surface-variant tabular-nums">
                          {tpl.code} · {formatEuro(tpl.totalWithVat)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          for (const it of tpl.items) {
                            handleAddItem({
                              code: it.code,
                              title: it.title,
                              description: it.description,
                              unit: it.unit,
                              quantity: it.quantity,
                              laborCost: it.laborCost,
                              materialCost: it.materialCost,
                              unitPrice: it.unitPrice,
                              vatRate: it.vatRate,
                            });
                          }
                          setDrawerTab(null);
                          showToast(`${tpl.items.length} partidas importadas desde ${tpl.code}`);
                        }}
                        className="px-3 py-1.5 rounded border border-light-outline-variant font-label text-label-sm shrink-0 cursor-pointer"
                      >
                        Importar partidas
                      </button>
                    </div>
                  ))}
              </div>
            )}

            {drawerTab === 'attachments' && (
              <div className="flex flex-col gap-3 font-body text-body-sm">
                <button
                  type="button"
                  onClick={() => attachmentInputRef.current?.click()}
                  className="p-4 rounded-lg border border-dashed border-light-outline hover:border-light-primary flex items-center justify-center gap-2 font-label text-label-md cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>Adjuntar plano o foto (máx. 500 KB)</span>
                </button>
                <input
                  ref={attachmentInputRef}
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    if (file.size > 512 * 1024) {
                      showToast('El archivo supera 500 KB para almacenamiento directo.');
                      return;
                    }
                    const reader = new FileReader();
                    reader.onload = () => {
                      const nextAtt: BudgetAttachment = {
                        id: `att-${Date.now()}`,
                        name: file.name,
                        mimeType: file.type || 'application/octet-stream',
                        sizeLabel: `${Math.max(1, Math.round(file.size / 1024))} KB`,
                        addedAt: formatDateEs(),
                        dataUrl: String(reader.result || ''),
                      };
                      commitChange((curr) => ({
                        ...curr,
                        attachments: [...(curr.attachments || []), nextAtt],
                      }));
                      showToast(`Adjunto ${file.name} guardado`);
                    };
                    reader.readAsDataURL(file);
                  }}
                />
                {(draft.attachments || []).length === 0 ? (
                  <p className="text-light-on-surface-variant text-center py-4">
                    No hay archivos adjuntos en este presupuesto.
                  </p>
                ) : (
                  (draft.attachments || []).map((att) => (
                    <div
                      key={att.id}
                      className="p-3 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-medium truncate">{att.name}</p>
                        <p className="text-light-on-surface-variant">
                          {att.sizeLabel} · {att.addedAt}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          commitChange((curr) => ({
                            ...curr,
                            attachments: (curr.attachments || []).filter((a) => a.id !== att.id),
                          }))
                        }
                        aria-label="Eliminar adjunto"
                        className="p-1.5 text-light-on-surface-variant hover:text-light-error cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal 3 calidades (Eco / Est / Prem) */}
      {tiersModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="max-w-3xl w-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-6 shadow-xl flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-headline text-headline-sm">
                  Comparativa automática en 3 calidades
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Selecciona la gama que deseas aplicar al presupuesto {draft.code}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTiersModalOpen(false)}
                className="p-1.5 rounded hover:bg-light-surface-container-low cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(
                [
                  {
                    tier: 'economico' as QualityTier,
                    title: 'Económico',
                    desc: 'Materiales funcionales y gama de entrada garantizada (-16 %).',
                  },
                  {
                    tier: 'estandar' as QualityTier,
                    title: 'Estándar',
                    desc: 'Equilibrio profesional calidad-precio recomendado.',
                  },
                  {
                    tier: 'premium' as QualityTier,
                    title: 'Premium',
                    desc: 'Porcelánico rectificado de gran formato y grifería alta gama (+28 %).',
                  },
                ] as const
              ).map((card) => {
                const simulated = applyQualityTierToBudget(draft, card.tier);
                const isCurrent = draft.qualityTier === card.tier;
                return (
                  <div
                    key={card.tier}
                    className={`p-4 rounded-xl flex flex-col justify-between gap-4 ${
                      isCurrent
                        ? 'border-2 border-light-primary bg-light-primary-container/30 dark:bg-dark-primary-container/30'
                        : 'border border-light-outline-variant dark:border-dark-outline-variant'
                    }`}
                  >
                    <div>
                      <h4 className="font-title text-title-md">{card.title}</h4>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                        {card.desc}
                      </p>
                      <p className="font-headline text-headline-md tabular-nums mt-3 text-light-primary dark:text-dark-primary">
                        {formatEuro(simulated.totalWithVat)}
                      </p>
                      <p className="font-body text-body-sm text-success tabular-nums">
                        Margen: {formatNumberEs(simulated.marginPercent, 1)} %
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleApplyTier(card.tier)}
                      className={`w-full py-2 rounded font-label text-label-md cursor-pointer ${
                        isCurrent
                          ? 'bg-light-primary text-light-on-primary'
                          : 'border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low'
                      }`}
                    >
                      {isCurrent ? 'Calidad activa' : `Aplicar ${card.title}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {portalOpen && (
        <ClientPortalModal
          budget={draft}
          onClose={() => setPortalOpen(false)}
          onAcceptBudget={(signedName) => {
            void updateBudgetStatus(draft.id, 'aceptado', signedName);
            setDraft({
              ...draft,
              status: 'aceptado',
              clientSignedName: signedName,
              clientSignedAt: new Date().toISOString(),
            });
            showToast(`Presupuesto ${draft.code} firmado por ${signedName}`);
          }}
        />
      )}
    </div>
  );
};
