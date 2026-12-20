import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CloudUpload,
  FilePlus,
  Loader2,
  Mic,
  ScanLine,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { useObraFlow } from '@/src/context/ObraFlowContext';
import { getAuthHeaders } from '@/src/lib/firebase';
import {
  addDaysDateEs,
  BUDGET_STATUS_LABELS,
  formatDateEs,
  formatEuro,
  formatMonthYearEs,
  formatPercent,
  parseEsDate,
} from '@/src/lib/formatters';
import type { Budget, BudgetStatus } from '@/src/types/obraflow';

function statusBadgeClasses(status: BudgetStatus): string {
  switch (status) {
    case 'aceptado':
    case 'finalizado':
      return 'bg-success-container text-on-success-container';
    case 'visualizado':
    case 'enviado':
    case 'en_obra':
      return 'bg-warning-container text-on-warning-container';
    case 'desviacion':
      return 'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container';
    default:
      return 'bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant';
  }
}

export const DashboardView: React.FC = () => {
  const {
    budgets,
    works,
    tickets,
    invoices,
    globalSearch,
    navigate,
    createNewBudget,
    activeCompany,
    user,
    userSettings,
    cloudLoading,
    seedCloudDemoData,
    addExpenseTicket,
    showToast,
  } = useObraFlow();

  const [statusFilter, setStatusFilter] = useState<'all' | BudgetStatus>('all');
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);
  const [scanModalOpen, setScanModalOpen] = useState(false);
  const [scanLoading, setScanLoading] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scannedTicket, setScannedTicket] = useState<{
    supplier: string;
    date: string;
    concept: string;
    category: string;
    totalAmount: number;
    vatAmount: number;
  } | null>(null);

  const filteredBudgets = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return budgets.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (!q) return true;
      return (
        b.code.toLowerCase().includes(q) ||
        b.clientName.toLowerCase().includes(q) ||
        b.title.toLowerCase().includes(q)
      );
    });
  }, [budgets, globalSearch, statusFilter]);

  const acceptedBudgets = useMemo(
    () =>
      budgets.filter(
        (b) => b.status === 'aceptado' || b.status === 'en_obra' || b.status === 'finalizado'
      ),
    [budgets]
  );

  const acceptedTotal = useMemo(
    () => acceptedBudgets.reduce((sum, b) => sum + b.totalWithVat, 0),
    [acceptedBudgets]
  );

  const estimatedProfit = useMemo(
    () => acceptedBudgets.reduce((sum, b) => sum + (b.subtotal - b.totalCost), 0),
    [acceptedBudgets]
  );

  const avgMarginPercent = useMemo(() => {
    if (acceptedBudgets.length === 0) return 0;
    const totalSub = acceptedBudgets.reduce((s, b) => s + b.subtotal, 0);
    return totalSub > 0 ? (estimatedProfit / totalSub) * 100 : 0;
  }, [acceptedBudgets, estimatedProfit]);

  const collectedInvoicesTotal = useMemo(
    () => invoices.filter((i) => i.status === 'cobrada').reduce((s, i) => s + i.totalWithVat, 0),
    [invoices]
  );

  const pendingInvoicesTotal = useMemo(
    () => invoices.filter((i) => i.status !== 'cobrada').reduce((s, i) => s + i.totalWithVat, 0),
    [invoices]
  );

  const extraTicketsSum = useMemo(
    () => tickets.reduce((sum, t) => sum + t.totalAmount, 0),
    [tickets]
  );

  const activeWorks = useMemo(
    () => works.filter((w) => w.status !== 'finalizada'),
    [works]
  );

  const funnelStats = useMemo(() => {
    const sentStatuses = new Set<BudgetStatus>([
      'enviado',
      'visualizado',
      'aceptado',
      'en_obra',
      'desviacion',
      'finalizado',
    ]);
    const viewedStatuses = new Set<BudgetStatus>([
      'visualizado',
      'aceptado',
      'en_obra',
      'desviacion',
      'finalizado',
    ]);
    const acceptedStatuses = new Set<BudgetStatus>(['aceptado', 'en_obra', 'finalizado']);

    const sent = budgets.filter((b) => sentStatuses.has(b.status));
    const viewed = budgets.filter((b) => viewedStatuses.has(b.status));
    const accepted = budgets.filter((b) => acceptedStatuses.has(b.status));

    const sum = (list: Budget[]) => list.reduce((acc, b) => acc + b.totalWithVat, 0);
    return {
      sentCount: sent.length,
      sentTotal: sum(sent),
      viewedCount: viewed.length,
      viewedTotal: sum(viewed),
      acceptedCount: accepted.length,
      acceptedTotal: sum(accepted),
    };
  }, [budgets]);

  const monthlyChartData = useMemo(() => {
    const now = new Date();
    const months: Array<{ key: string; label: string; isCurrent: boolean; income: number; expense: number }> = [];
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const rawLabel = d.toLocaleDateString('es-ES', { month: 'short' }).replace('.', '');
      const label = rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1);
      months.push({ key, label, isCurrent: i === 0, income: 0, expense: 0 });
    }
    const byKey = new Map(months.map((m) => [m.key, m]));

    for (const inv of invoices) {
      const d = parseEsDate(inv.issueDate);
      if (!d) continue;
      const bucket = byKey.get(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
      if (bucket) bucket.income += inv.totalWithVat;
    }
    if (invoices.length === 0) {
      for (const b of acceptedBudgets) {
        const d = parseEsDate(b.dateLabel);
        if (!d) continue;
        const bucket = byKey.get(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
        if (bucket) bucket.income += b.totalWithVat;
      }
    }
    for (const t of tickets) {
      const d = parseEsDate(t.date);
      if (!d) continue;
      const bucket = byKey.get(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
      if (bucket) bucket.expense += t.totalAmount;
    }
    return months;
  }, [invoices, acceptedBudgets, tickets]);

  const chartMax = useMemo(
    () => Math.max(1000, ...monthlyChartData.flatMap((m) => [m.income, m.expense])),
    [monthlyChartData]
  );

  const topMarginBudgets = useMemo(
    () => [...budgets].sort((a, b) => b.marginPercent - a.marginPercent).slice(0, 3),
    [budgets]
  );

  const handleCreateManualBudget = async () => {
    const year = new Date().getFullYear();
    const num = 100 + budgets.length + 1;
    const id = `pre-${year}-${num}-${Date.now().toString().slice(-3)}`;
    const chId = `ch-${Date.now()}`;
    const itemId = `item-${Date.now()}`;
    const today = formatDateEs();
    const vatRate = userSettings.defaultVatRate ?? 10;
    const manualBudget: Budget = {
      id,
      ownerId: user?.uid || 'demo-user',
      code: `PRE-${year}-${num}`,
      title: 'Nuevo presupuesto de reforma',
      clientName: 'Cliente nuevo',
      clientAddress: 'Dirección de obra',
      clientPhone: '',
      validityDate: addDaysDateEs(15),
      status: 'borrador',
      qualityTier: 'estandar',
      ivaRate: vatRate,
      indirectRate: 5,
      transportCost: 0,
      subcontractCost: 0,
      totalLabor: 400,
      totalMaterial: 250,
      totalCost: 682.5,
      subtotal: 950,
      totalWithVat: Number((950 * (1 + vatRate / 100)).toFixed(2)),
      marginPercent: 28.16,
      aiGenerated: false,
      aiSourceMethod: 'Manual',
      aiPrompt: '',
      versionLabel: `v1.0 (${today})`,
      companyName: activeCompany,
      notes: '',
      dateLabel: today,
      chapters: [
        { id: chId, budgetId: id, ownerId: user?.uid || 'demo-user', code: '01', name: 'Trabajos previos', sortOrder: 1 },
      ],
      items: [
        {
          id: itemId,
          budgetId: id,
          ownerId: user?.uid || 'demo-user',
          chapterId: chId,
          code: 'PRE-001',
          title: 'Protección de zonas comunes y preparación',
          description: 'Cartón protector, plásticos y retirada inicial',
          unit: 'pa',
          quantity: 1,
          laborCost: 400,
          materialCost: 250,
          unitPrice: 950,
          vatRate: 10,
          isOptional: false,
          isAiEstimate: false,
          sortOrder: 1,
        },
      ],
    };
    await createNewBudget(manualBudget);
    navigate('editor', id);
  };

  const handleTicketFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanError(null);
    setScanLoading(true);
    setScannedTicket(null);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const res = String(reader.result || '');
          resolve(res.split(',')[1] || '');
        };
        reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
        reader.readAsDataURL(file);
      });

      const headers = await getAuthHeaders();
      const resp = await fetch('/api/ai/scan-ticket', {
        method: 'POST',
        headers,
        body: JSON.stringify({ mimeType: file.type || 'image/jpeg', data: base64 }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Error analizando el ticket.');
      }
      setScannedTicket(data);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Error procesando el ticket.');
    } finally {
      setScanLoading(false);
    }
  };

  const deviationWork = works.find(
    (w) =>
      w.status === 'desviacion' ||
      (w.plannedCost > 0 && w.actualCost > w.plannedCost * 1.08)
  );

  return (
    <main className="p-6 flex flex-col gap-6 max-w-[1440px] w-full mx-auto">
      {/* Cabecera de página + Accesos rápidos */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Panel de control
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Resumen financiero y operativo · {formatMonthYearEs()} · {activeCompany}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('ai-generator')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-label-md cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" /> Presupuesto con IA
          </button>
          <button
            type="button"
            onClick={() => navigate('ai-generator')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer whitespace-nowrap"
          >
            <Mic className="w-3.5 h-3.5" /> Dictar presupuesto
          </button>
          <button
            type="button"
            onClick={() => void handleCreateManualBudget()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer whitespace-nowrap"
          >
            <FilePlus className="w-3.5 h-3.5" /> Nuevo manual
          </button>
          <button
            type="button"
            onClick={() => setScanModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer whitespace-nowrap"
          >
            <ScanLine className="w-3.5 h-3.5" /> Escanear ticket
          </button>
        </div>
      </div>

      {/* Banner para inicializar cuenta en la nube si está vacía */}
      {user && budgets.length === 0 && !cloudLoading && (
        <div className="bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="font-title text-title-md">Tu espacio en la nube está listo</p>
            <p className="font-body text-body-sm opacity-90">
              Carga los 3 presupuestos, clientes, obras y base de precios de ejemplo o crea un presupuesto nuevo con IA.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void seedCloudDemoData()}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer whitespace-nowrap"
            >
              <CloudUpload className="w-4 h-4" />
              <span>Cargar datos de ejemplo</span>
            </button>
          </div>
        </div>
      )}

      {/* Alerta inteligente IA (solo visible si hay desviación real) */}
      {deviationWork && (
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="w-9 h-9 rounded bg-warning-container text-on-warning-container flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Alerta de desviación en obra ({deviationWork.code})
                </span>
                <span className="px-2 py-0.5 rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-label-sm">
                  +{Math.max(0, Math.round(((deviationWork.actualCost - deviationWork.plannedCost) / Math.max(1, deviationWork.plannedCost)) * 100))} %
                </span>
              </div>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                {deviationWork.alertNote || `${deviationWork.title} supera el coste previsto.`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                deviationWork.budgetId
                  ? navigate('editor', deviationWork.budgetId)
                  : navigate('works')
              }
              className="px-3.5 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-tertiary cursor-pointer whitespace-nowrap"
            >
              Revisar obra
            </button>
          </div>
        </article>
      )}

      {/* KPIs principales (calculados desde datos reales) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-4 shadow-sm">
          <p className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Facturación cobrada
          </p>
          <p className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums mt-1">
            {formatEuro(collectedInvoicesTotal)}
          </p>
          <p className="font-body text-body-sm text-success mt-1">
            {invoices.filter((i) => i.status === 'cobrada').length} facturas cobradas
          </p>
        </article>
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-4 shadow-sm">
          <p className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Beneficio neto est.
          </p>
          <p className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums mt-1">
            {formatEuro(estimatedProfit)}
          </p>
          <p className="font-body text-body-sm text-success mt-1">
            Margen medio: {formatPercent(avgMarginPercent, 1)}
          </p>
        </article>
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-4 shadow-sm">
          <p className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Presupuestos
          </p>
          <p className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums mt-1">
            {funnelStats.sentCount} env. / {funnelStats.acceptedCount} acep.
          </p>
          <p className="font-body text-body-sm text-light-primary dark:text-dark-primary mt-1">
            Cartera aceptada: {formatEuro(acceptedTotal)}
          </p>
        </article>
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-4 shadow-sm">
          <p className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Obras activas
          </p>
          <p className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums mt-1">
            {activeWorks.length} {activeWorks.length === 1 ? 'proyecto' : 'proyectos'}
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
            {works.filter((w) => w.status === 'desviacion').length} con desviación
          </p>
        </article>
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-4 shadow-sm">
          <p className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Cobros pendientes
          </p>
          <p className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums mt-1">
            {formatEuro(pendingInvoicesTotal)}
          </p>
          <p className="font-body text-body-sm text-warning mt-1 tabular-nums">
            Gastos reg.: {formatEuro(extraTicketsSum)}
          </p>
        </article>
      </div>

      {/* Gráficos y embudo reales */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-5 shadow-sm flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Ingresos frente a gastos (últimos 6 meses)
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Calculado según facturas/presupuestos aceptados y tickets registrados
              </p>
            </div>
            <div className="flex items-center gap-4 font-label text-label-sm">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-light-primary" /> Ingresos
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-light-surface-container-highest" /> Gastos
              </span>
            </div>
          </div>

          <div className="grid grid-cols-6 gap-4 items-end h-52 pt-6 border-b border-light-outline-variant dark:border-dark-outline-variant pb-2">
            {monthlyChartData.map((bar) => {
              const incHeight = bar.income > 0 ? Math.max(6, Math.round((bar.income / chartMax) * 144)) : 2;
              const expHeight = bar.expense > 0 ? Math.max(6, Math.round((bar.expense / chartMax) * 144)) : 2;
              const isHovered = hoveredMonth === bar.key;
              return (
                <div
                  key={bar.key}
                  onMouseEnter={() => setHoveredMonth(bar.key)}
                  onMouseLeave={() => setHoveredMonth(null)}
                  className="relative flex flex-col items-center gap-2 cursor-pointer"
                >
                  {isHovered && (
                    <div className="absolute -top-8 z-10 px-2 py-1 rounded bg-light-secondary text-light-on-secondary font-mono text-mono-sm whitespace-nowrap shadow">
                      {formatEuro(bar.income)} / {formatEuro(bar.expense)}
                    </div>
                  )}
                  <div className="w-full flex items-end justify-center gap-1.5 h-36">
                    <div
                      style={{ height: `${incHeight}px` }}
                      className="w-4 rounded-t bg-light-primary transition-opacity hover:opacity-85"
                    />
                    <div
                      style={{ height: `${expHeight}px` }}
                      className="w-4 rounded-t bg-light-surface-container-high dark:bg-dark-surface-container-highest transition-opacity hover:opacity-85"
                    />
                  </div>
                  <span
                    className={`font-label text-label-sm ${
                      bar.isCurrent
                        ? 'text-light-on-surface dark:text-dark-on-surface font-semibold'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {bar.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-4 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-5 shadow-sm flex flex-col gap-4">
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Embudo y presupuestos más rentables
          </h2>
          <div className="flex flex-col gap-3">
            <div>
              <div className="flex justify-between font-body text-body-sm mb-1">
                <span>Enviados ({funnelStats.sentCount})</span>
                <span className="tabular-nums">{formatEuro(funnelStats.sentTotal)}</span>
              </div>
              <div className="w-full h-2 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container overflow-hidden">
                <div
                  style={{ width: funnelStats.sentCount > 0 ? '100%' : '0%' }}
                  className="h-full bg-light-primary"
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between font-body text-body-sm mb-1">
                <span>Visualizados ({funnelStats.viewedCount})</span>
                <span className="tabular-nums">{formatEuro(funnelStats.viewedTotal)}</span>
              </div>
              <div className="w-full h-2 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container overflow-hidden">
                <div
                  style={{
                    width:
                      funnelStats.sentCount > 0
                        ? `${Math.round((funnelStats.viewedCount / funnelStats.sentCount) * 100)}%`
                        : '0%',
                  }}
                  className="h-full bg-light-primary"
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between font-body text-body-sm mb-1">
                <span>Aceptados ({funnelStats.acceptedCount})</span>
                <span className="tabular-nums text-success font-medium">
                  {formatEuro(funnelStats.acceptedTotal)}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container overflow-hidden">
                <div
                  style={{
                    width:
                      funnelStats.sentCount > 0
                        ? `${Math.round((funnelStats.acceptedCount / funnelStats.sentCount) * 100)}%`
                        : '0%',
                  }}
                  className="h-full bg-success"
                />
              </div>
            </div>
          </div>
          <div className="pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Ranking margen por presupuesto
            </span>
            {topMarginBudgets.length === 0 ? (
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Sin presupuestos registrados todavía.
              </p>
            ) : (
              topMarginBudgets.map((b, idx) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => navigate('editor', b.id)}
                  className="flex justify-between gap-2 font-body text-body-sm text-left hover:text-light-primary cursor-pointer"
                >
                  <span className="truncate">
                    {idx + 1}. {b.title}
                  </span>
                  <span className="font-mono text-success tabular-nums shrink-0">
                    {formatPercent(b.marginPercent, 1)}
                  </span>
                </button>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Tabla de presupuestos recientes */}
      <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg overflow-hidden shadow-sm">
        <div className="px-5 py-4 border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Presupuestos recientes
            </h2>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'aceptado', label: 'Aceptados' },
                  { id: 'visualizado', label: 'Visualizados' },
                  { id: 'desviacion', label: 'Con desviación' },
                  { id: 'borrador', label: 'Borradores' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-2.5 py-1 rounded font-label text-label-sm cursor-pointer whitespace-nowrap ${
                    statusFilter === tab.id
                      ? 'bg-light-surface-container-lowest dark:bg-dark-surface shadow-sm text-light-on-surface dark:text-dark-on-surface'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('editor')}
            className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline cursor-pointer whitespace-nowrap"
          >
            Abrir editor
          </button>
        </div>

        <div className="overflow-x-auto">
          {filteredBudgets.length === 0 ? (
            <div className="p-8 text-center flex flex-col items-center gap-3">
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                No hay presupuestos que coincidan con tu búsqueda o filtro.
              </p>
              <button
                type="button"
                onClick={() => navigate('ai-generator')}
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
              >
                Crear presupuesto con IA
              </button>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant">
                <tr>
                  <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Código
                  </th>
                  <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Cliente y proyecto
                  </th>
                  <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Fecha
                  </th>
                  <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-right">
                    Importe (IVA incl.)
                  </th>
                  <th className="px-4 py-3 font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Estado
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                {filteredBudgets.map((b) => (
                  <tr
                    key={b.id}
                    onClick={() => navigate('editor', b.id)}
                    className="hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors cursor-pointer"
                  >
                    <td className="px-4 py-3 font-mono text-mono-md tabular-nums text-light-primary dark:text-dark-primary">
                      {b.code}
                    </td>
                    <td className="px-4 py-3 font-body text-body-md">
                      {b.clientName} · {b.title}
                    </td>
                    <td className="px-4 py-3 font-body text-body-md tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {b.dateLabel}
                    </td>
                    <td className="px-4 py-3 font-body text-body-md tabular-nums text-right font-medium">
                      {formatEuro(b.totalWithVat)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full font-label text-label-sm ${statusBadgeClasses(
                          b.status
                        )}`}
                      >
                        {BUDGET_STATUS_LABELS[b.status]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Modal Escáner IA de Tickets / Albaranes */}
      {scanModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-6 shadow-lg flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                Escanear ticket o albarán con IA
              </h3>
              <button
                type="button"
                onClick={() => setScanModalOpen(false)}
                className="text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Sube la foto de un ticket de almacén o factura de proveedor para extraer proveedor, base e IVA automáticamente.
            </p>
            <label className="border-2 border-dashed border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary rounded-lg p-6 flex flex-col items-center justify-center gap-2 cursor-pointer text-center">
              {scanLoading ? (
                <>
                  <Loader2 className="w-6 h-6 text-light-primary animate-spin" />
                  <span className="font-label text-label-md">Analizando documento con Gemini...</span>
                </>
              ) : (
                <>
                  <Upload className="w-6 h-6 text-light-primary" />
                  <span className="font-label text-label-md">Seleccionar foto o PDF del ticket</span>
                </>
              )}
              <input
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => void handleTicketFileChange(e)}
                className="hidden"
              />
            </label>

            {scanError && (
              <p className="p-3 rounded-lg bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-body text-body-sm">
                {scanError}
              </p>
            )}

            {scannedTicket && (
              <div className="p-4 rounded-lg bg-light-background dark:bg-dark-background border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2 font-body text-body-sm">
                <div className="flex justify-between">
                  <span className="text-light-on-surface-variant">Proveedor:</span>
                  <span className="font-medium">{scannedTicket.supplier}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-light-on-surface-variant">Concepto:</span>
                  <span className="font-medium text-right">{scannedTicket.concept}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-light-on-surface-variant">Fecha / Categoría:</span>
                  <span>
                    {scannedTicket.date} · {scannedTicket.category}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-light-outline-variant dark:border-dark-outline-variant font-semibold">
                  <span>Importe total (IVA {formatEuro(scannedTicket.vatAmount)}):</span>
                  <span className="tabular-nums text-light-primary">
                    {formatEuro(scannedTicket.totalAmount)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void addExpenseTicket(scannedTicket);
                    setScanModalOpen(false);
                    setScannedTicket(null);
                  }}
                  className="mt-2 w-full py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
                >
                  Guardar gasto en contabilidad
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
};
