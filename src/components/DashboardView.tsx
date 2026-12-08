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
import { MONTHLY_CHART_DATA } from '@/src/data/seedData';
import { BUDGET_STATUS_LABELS, formatEuro } from '@/src/lib/formatters';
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
    globalSearch,
    navigate,
    createNewBudget,
    activeCompany,
    user,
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

  const acceptedTotal = useMemo(
    () =>
      budgets
        .filter((b) => b.status === 'aceptado' || b.status === 'en_obra' || b.status === 'finalizado')
        .reduce((sum, b) => sum + b.totalWithVat, 0),
    [budgets]
  );

  const extraTicketsSum = useMemo(
    () => tickets.reduce((sum, t) => sum + t.totalAmount, 0),
    [tickets]
  );

  const handleCreateManualBudget = async () => {
    const num = 109 + budgets.length;
    const id = `pre-2026-${num}-${Date.now().toString().slice(-3)}`;
    const chId = `ch-${Date.now()}`;
    const itemId = `item-${Date.now()}`;
    const manualBudget: Budget = {
      id,
      ownerId: user?.uid || 'demo-user',
      code: `PRE-2026-${num}`,
      title: 'Nuevo presupuesto de reforma',
      clientName: 'Cliente nuevo',
      clientAddress: 'Dirección de obra',
      clientPhone: '',
      validityDate: '23/12/2026',
      status: 'borrador',
      qualityTier: 'estandar',
      ivaRate: 10,
      indirectRate: 5,
      transportCost: 0,
      subcontractCost: 0,
      totalLabor: 400,
      totalMaterial: 250,
      totalCost: 682.5,
      subtotal: 950,
      totalWithVat: 1045,
      marginPercent: 28.16,
      aiGenerated: false,
      aiSourceMethod: 'Manual',
      aiPrompt: '',
      versionLabel: 'v1.0 (08/12/2026)',
      companyName: activeCompany,
      notes: '',
      dateLabel: '08/12/2026',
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

      const resp = await fetch('/api/ai/scan-ticket', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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

  const deviationWork = works.find((w) => w.status === 'desviacion');

  return (
    <main className="p-6 flex flex-col gap-6 max-w-[1440px] w-full mx-auto">
      {/* Cabecera de página + Accesos rápidos */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Panel de control
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Resumen financiero y operativo · Diciembre 2026 · {activeCompany}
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

      {/* Alerta inteligente IA */}
      <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="w-9 h-9 rounded bg-warning-container text-on-warning-container flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Recomendación inteligente IA
              </span>
              <span className="px-2 py-0.5 rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-label-sm">
                Desviación +12 %
              </span>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
              {deviationWork?.alertNote ||
                '«La reforma de cocina de Antonio García está superando en un 12 % el coste previsto. Revisa los gastos de materiales.»'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navigate('editor', 'pre-2026-105')}
            className="px-3.5 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-tertiary cursor-pointer whitespace-nowrap"
          >
            Revisar obra
          </button>
        </div>
      </article>

      {/* KPIs principales */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-4 shadow-sm">
          <p className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Facturación mensual
          </p>
          <p className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums mt-1">
            48.320,00 €
          </p>
          <p className="font-body text-body-sm text-success mt-1">+14,2 % vs noviembre</p>
        </article>
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-4 shadow-sm">
          <p className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Beneficio neto est.
          </p>
          <p className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums mt-1">
            13.720,00 €
          </p>
          <p className="font-body text-body-sm text-success mt-1">Margen medio: 28,4 %</p>
        </article>
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-4 shadow-sm">
          <p className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Presupuestos (Mes)
          </p>
          <p className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums mt-1">
            {42 + Math.max(0, budgets.length - 3)} env. / {18 + Math.max(0, budgets.filter((b) => b.status === 'aceptado').length - 1)} acep.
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
            {Math.max(7, works.length)} proyectos
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
            2 finalizan esta semana
          </p>
        </article>
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-4 shadow-sm">
          <p className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Cobros pendientes
          </p>
          <p className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums mt-1">
            11.480,00 €
          </p>
          <p className="font-body text-body-sm text-warning mt-1 tabular-nums">
            Gastos mes: {formatEuro(32989.72 + extraTicketsSum)}
          </p>
        </article>
      </div>

      {/* Gráficos y embudo */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-5 shadow-sm flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Ingresos frente a gastos (2026)
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Evolución mensual en miles de euros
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
            {MONTHLY_CHART_DATA.map((bar) => {
              const incHeight = Math.round((bar.income / 50000) * 144);
              const expHeight = Math.round((bar.expense / 50000) * 144);
              const isHovered = hoveredMonth === bar.month;
              return (
                <div
                  key={bar.month}
                  onMouseEnter={() => setHoveredMonth(bar.month)}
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
                      bar.month === 'Dic'
                        ? 'text-light-on-surface dark:text-dark-on-surface font-semibold'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {bar.month}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-4 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-5 shadow-sm flex flex-col gap-4">
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Embudo y servicios rentables
          </h2>
          <div className="flex flex-col gap-3">
            <div>
              <div className="flex justify-between font-body text-body-sm mb-1">
                <span>Enviados (42)</span>
                <span className="tabular-nums">186.400 €</span>
              </div>
              <div className="w-full h-2 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container overflow-hidden">
                <div className="h-full bg-light-primary w-full" />
              </div>
            </div>
            <div>
              <div className="flex justify-between font-body text-body-sm mb-1">
                <span>Visualizados (34)</span>
                <span className="tabular-nums">152.100 €</span>
              </div>
              <div className="w-full h-2 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container overflow-hidden">
                <div className="h-full bg-light-primary w-4/5" />
              </div>
            </div>
            <div>
              <div className="flex justify-between font-body text-body-sm mb-1">
                <span>Aceptados (18)</span>
                <span className="tabular-nums text-success font-medium">84.900 €</span>
              </div>
              <div className="w-full h-2 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container overflow-hidden">
                <div className="h-full bg-success w-2/5" />
              </div>
            </div>
          </div>
          <div className="pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-2">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Ranking margen por servicio
            </span>
            <div className="flex justify-between font-body text-body-sm">
              <span>1. Reforma de baños</span>
              <span className="font-mono text-success tabular-nums">34,2 %</span>
            </div>
            <div className="flex justify-between font-body text-body-sm">
              <span>2. Cocinas completas</span>
              <span className="font-mono text-success tabular-nums">29,8 %</span>
            </div>
            <div className="flex justify-between font-body text-body-sm">
              <span>3. Climatización aerotermia</span>
              <span className="font-mono text-light-primary dark:text-dark-primary tabular-nums">
                24,5 %
              </span>
            </div>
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
                    addExpenseTicket(scannedTicket);
                    setScanModalOpen(false);
                    setScannedTicket(null);
                    showToast('Gasto registrado en Finanzas');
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
