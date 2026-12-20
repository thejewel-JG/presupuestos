import React, { useState } from 'react';
import {
  AlertTriangle,
  Calendar as CalendarIcon,
  CheckCircle2,
  Database,
  Download,
  FilePlus,
  HardHat,
  Pencil,
  Plus,
  Receipt,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useObraFlow } from '@/src/context/ObraFlowContext';
import {
  addDaysDateEs,
  formatDateEs,
  formatEuro,
  formatPercent,
} from '@/src/lib/formatters';
import type {
  Budget,
  CalendarEventType,
  Client,
  InvoiceStatus,
  PriceCatalogItem,
} from '@/src/types/obraflow';

export const ClientsView: React.FC = () => {
  const {
    clients,
    addClient,
    updateClient,
    deleteClient,
    createNewBudget,
    navigate,
    activeCompany,
    user,
    userSettings,
    globalSearch,
  } = useObraFlow();

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [nif, setNif] = useState('');
  const [notes, setNotes] = useState('');

  const filtered = clients.filter((c) =>
    `${c.name} ${c.email} ${c.address} ${c.nif}`.toLowerCase().includes(globalSearch.toLowerCase())
  );

  const resetForm = () => {
    setName('');
    setEmail('');
    setPhone('');
    setAddress('');
    setNif('');
    setNotes('');
    setEditingId(null);
    setShowForm(false);
  };

  const startEdit = (c: Client) => {
    setEditingId(c.id);
    setName(c.name);
    setEmail(c.email);
    setPhone(c.phone);
    setAddress(c.address);
    setNif(c.nif);
    setNotes(c.notes);
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (editingId) {
      const target = clients.find((c) => c.id === editingId);
      if (target) {
        await updateClient({ ...target, name, email, phone, address, nif, notes });
      }
    } else {
      await addClient({ name, email, phone, address, nif, notes });
    }
    resetForm();
  };

  const handleBudgetForClient = async (c: Client) => {
    const year = new Date().getFullYear();
    const id = `pre-${year}-${Date.now().toString().slice(-4)}`;
    const chId = `ch-${Date.now()}`;
    const today = formatDateEs();
    const vat = userSettings.defaultVatRate ?? 10;
    const budget: Budget = {
      id,
      ownerId: user?.uid || 'demo-user',
      code: `PRE-${year}-${Date.now().toString().slice(-3)}`,
      title: `Presupuesto reforma — ${c.name}`,
      clientName: c.name,
      clientAddress: c.address || 'Dirección por confirmar',
      clientPhone: c.phone,
      validityDate: addDaysDateEs(15),
      status: 'borrador',
      qualityTier: 'estandar',
      ivaRate: vat,
      indirectRate: 5,
      transportCost: 0,
      subcontractCost: 0,
      totalLabor: 0,
      totalMaterial: 0,
      totalCost: 0,
      subtotal: 0,
      totalWithVat: 0,
      marginPercent: 0,
      aiGenerated: false,
      aiSourceMethod: 'Manual',
      aiPrompt: '',
      versionLabel: `v1.0 (${today})`,
      companyName: activeCompany,
      notes: '',
      dateLabel: today,
      chapters: [{ id: chId, budgetId: id, ownerId: user?.uid || 'demo-user', code: '01', name: 'Trabajos previos', sortOrder: 1 }],
      items: [],
    };
    await createNewBudget(budget);
    navigate('editor', id);
  };

  return (
    <main className="p-6 flex flex-col gap-6 max-w-[1440px] w-full mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg">Clientes</h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Directorio de propietarios, comunidades y empresas
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (showForm) resetForm();
            else setShowForm(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{showForm ? 'Cerrar formulario' : 'Nuevo cliente'}</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          <input
            type="text"
            required
            placeholder="Nombre completo o razón social"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md"
          />
          <input
            type="email"
            placeholder="Correo electrónico"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md"
          />
          <input
            type="text"
            placeholder="Teléfono"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md"
          />
          <input
            type="text"
            placeholder="Dirección de la obra / fiscal"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md md:col-span-2"
          />
          <input
            type="text"
            placeholder="NIF / CIF"
            value={nif}
            onChange={(e) => setNif(e.target.value)}
            className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md"
          />
          <input
            type="text"
            placeholder="Notas internas (preferencias, horario, observaciones)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md md:col-span-2"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2 rounded border border-light-outline-variant font-label text-label-md cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
            >
              {editingId ? 'Actualizar' : 'Guardar'}
            </button>
          </div>
        </form>
      )}

      {filtered.length === 0 ? (
        <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-8 text-center">
          <p className="font-body text-body-md text-light-on-surface-variant">
            No hay clientes registrados que coincidan con la búsqueda.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {filtered.map((c) => (
            <div
              key={c.id}
              className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-5 flex flex-col justify-between gap-3"
            >
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-title text-title-md truncate">{c.name}</h2>
                  <Users className="w-4 h-4 text-light-primary dark:text-dark-primary shrink-0" />
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {c.address || 'Sin dirección'}
                </p>
                <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {c.phone || 'Sin teléfono'} {c.nif ? `· ${c.nif}` : ''}
                </p>
                {c.email && <p className="font-body text-body-sm text-light-primary">{c.email}</p>}
                {c.notes && (
                  <p className="font-body text-body-sm text-light-on-surface-variant italic pt-1">
                    {c.notes}
                  </p>
                )}
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant">
                <button
                  type="button"
                  onClick={() => void handleBudgetForClient(c)}
                  className="inline-flex items-center gap-1 font-label text-label-sm text-light-primary hover:underline cursor-pointer"
                >
                  <FilePlus className="w-3.5 h-3.5" /> Nuevo presupuesto
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEdit(c)}
                    aria-label="Editar cliente"
                    className="p-1.5 rounded hover:bg-light-surface-container-low text-light-on-surface-variant cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteClient(c.id)}
                    aria-label="Eliminar cliente"
                    className="p-1.5 rounded hover:bg-light-error-container text-light-on-surface-variant hover:text-light-error cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
};

export const WorksView: React.FC = () => {
  const {
    works,
    budgets,
    addWorkProject,
    convertBudgetToWork,
    updateWorkProgress,
    deleteWorkProject,
    navigate,
    globalSearch,
  } = useObraFlow();

  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState('');
  const [clientName, setClientName] = useState('');
  const [address, setAddress] = useState('');
  const [plannedCost, setPlannedCost] = useState(5000);
  const [quotedTotal, setQuotedTotal] = useState(7500);
  const [dueDate, setDueDate] = useState(addDaysDateEs(30));

  const acceptedWithoutWork = budgets.filter(
    (b) => b.status === 'aceptado' && !works.some((w) => w.budgetId === b.id)
  );

  const filtered = works.filter((w) =>
    `${w.code} ${w.title} ${w.clientName} ${w.address}`
      .toLowerCase()
      .includes(globalSearch.toLowerCase())
  );

  const handleCreateWork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !clientName.trim()) return;
    await addWorkProject({
      budgetId: '',
      code: `OB-${new Date().getFullYear()}-${String(works.length + 1).padStart(3, '0')}`,
      title,
      clientName,
      address,
      status: 'en_curso',
      progressPercent: 0,
      plannedCost,
      actualCost: 0,
      quotedTotal,
      startDate: formatDateEs(),
      dueDate,
      alertNote: 'Obra creada manualmente.',
    });
    setTitle('');
    setClientName('');
    setAddress('');
    setShowNew(false);
  };

  return (
    <main className="p-6 flex flex-col gap-6 max-w-[1440px] w-full mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg">Mis obras y control de costes</h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Comparativa en vivo de coste previsto frente a coste real y progreso por certificación.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNew((p) => !p)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{showNew ? 'Cerrar' : 'Nueva obra'}</span>
        </button>
      </div>

      {acceptedWithoutWork.length > 0 && (
        <div className="bg-success-container text-on-success-container rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="font-body text-body-sm font-medium">
            Tienes {acceptedWithoutWork.length} presupuesto(s) aceptado(s) listos para iniciar obra:
          </p>
          <div className="flex flex-wrap gap-2">
            {acceptedWithoutWork.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => void convertBudgetToWork(b)}
                className="px-3 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm cursor-pointer"
              >
                Iniciar {b.code} ({b.clientName})
              </button>
            ))}
          </div>
        </div>
      )}

      {showNew && (
        <form
          onSubmit={(e) => void handleCreateWork(e)}
          className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          <input
            type="text"
            required
            placeholder="Título de la obra"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md"
          />
          <input
            type="text"
            required
            placeholder="Cliente"
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
            className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md"
          />
          <input
            type="text"
            placeholder="Dirección de la obra"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md"
          />
          <label className="flex flex-col gap-1 font-label text-label-sm">
            Coste previsto (€)
            <input
              type="number"
              min="0"
              value={plannedCost}
              onChange={(e) => setPlannedCost(Number(e.target.value) || 0)}
              className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-mono text-mono-sm"
            />
          </label>
          <label className="flex flex-col gap-1 font-label text-label-sm">
            Importe presupuestado (€)
            <input
              type="number"
              min="0"
              value={quotedTotal}
              onChange={(e) => setQuotedTotal(Number(e.target.value) || 0)}
              className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-mono text-mono-sm"
            />
          </label>
          <div className="flex items-end gap-2">
            <label className="flex-1 flex flex-col gap-1 font-label text-label-sm">
              Entrega prevista
              <input
                type="text"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md"
              />
            </label>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
            >
              Crear
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {filtered.map((work) => {
          const deviationPct =
            work.plannedCost > 0
              ? ((work.actualCost - work.plannedCost) / work.plannedCost) * 100
              : 0;
          const isAlert = work.status === 'desviacion' || deviationPct > 8;
          return (
            <article
              key={work.id}
              className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-5 flex flex-col justify-between gap-4 shadow-sm"
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">
                    {work.code}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                        isAlert
                          ? 'bg-light-error-container text-light-on-error-container'
                          : work.status === 'finalizada'
                            ? 'bg-success-container text-on-success-container'
                            : 'bg-light-primary-container text-light-on-primary-container'
                      }`}
                    >
                      {isAlert ? <AlertTriangle className="w-3 h-3" /> : <HardHat className="w-3 h-3" />}
                      {isAlert ? 'Desviación' : work.status === 'finalizada' ? 'Finalizada' : 'En curso'}
                    </span>
                    <button
                      type="button"
                      onClick={() => void deleteWorkProject(work.id)}
                      aria-label="Eliminar obra"
                      className="p-1 text-light-on-surface-variant hover:text-light-error cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <h2 className="font-title text-title-md">{work.title}</h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {work.address} · Entrega: {work.dueDate}
                </p>
              </div>

              <div className="flex flex-col gap-2 text-body-sm">
                <div className="flex justify-between">
                  <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Avance de obra
                  </span>
                  <span className="font-mono tabular-nums">{work.progressPercent} %</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={work.progressPercent}
                  onChange={(e) =>
                    void updateWorkProgress(work.id, Number(e.target.value), work.actualCost)
                  }
                  className="w-full accent-light-primary cursor-pointer"
                />
                <div className="flex justify-between items-center pt-2 gap-2">
                  <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Previsto: {formatEuro(work.plannedCost)}
                  </span>
                  <label className="flex items-center gap-1">
                    <span className="text-light-on-surface-variant">Real €:</span>
                    <input
                      type="number"
                      min="0"
                      step="50"
                      value={work.actualCost}
                      onChange={(e) =>
                        void updateWorkProgress(
                          work.id,
                          work.progressPercent,
                          Number(e.target.value) || 0
                        )
                      }
                      className="w-24 text-right font-mono text-mono-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-1.5 py-0.5"
                    />
                  </label>
                </div>
                <div className="flex justify-between">
                  <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Desviación
                  </span>
                  <span
                    className={`font-mono tabular-nums font-semibold ${
                      deviationPct > 5 ? 'text-light-error' : 'text-success'
                    }`}
                  >
                    {deviationPct >= 0 ? '+' : ''}
                    {formatPercent(deviationPct, 1)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant">
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate pr-2">
                  {work.alertNote}
                </p>
                {work.budgetId && (
                  <button
                    type="button"
                    onClick={() => navigate('editor', work.budgetId)}
                    className="font-label text-label-sm text-light-primary hover:underline shrink-0 cursor-pointer"
                  >
                    Ver presupuesto
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </main>
  );
};

export const PriceBaseView: React.FC = () => {
  const {
    priceCatalog,
    addPriceCatalogItem,
    updatePriceCatalogItem,
    deletePriceCatalogItem,
    globalSearch,
  } = useObraFlow();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [chapterName, setChapterName] = useState('Albañilería');
  const [unit, setUnit] = useState('m²');
  const [laborCost, setLaborCost] = useState(20);
  const [materialCost, setMaterialCost] = useState(12);
  const [unitPrice, setUnitPrice] = useState(45);

  const filtered = priceCatalog.filter((p) =>
    `${p.code} ${p.title} ${p.chapterName}`.toLowerCase().includes(globalSearch.toLowerCase())
  );

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setCode('');
    setChapterName('Albañilería');
    setUnit('m²');
    setLaborCost(20);
    setMaterialCost(12);
    setUnitPrice(45);
  };

  const startEdit = (item: PriceCatalogItem) => {
    setEditingId(item.id);
    setCode(item.code);
    setChapterName(item.chapterName);
    setTitle(item.title);
    setUnit(item.unit);
    setLaborCost(item.laborCost);
    setMaterialCost(item.materialCost);
    setUnitPrice(item.unitPrice);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !code.trim()) return;
    if (editingId) {
      const target = priceCatalog.find((p) => p.id === editingId);
      if (target) {
        await updatePriceCatalogItem({
          ...target,
          code,
          chapterName,
          title,
          unit,
          laborCost,
          materialCost,
          unitPrice,
        });
      }
    } else {
      await addPriceCatalogItem({
        code,
        chapterName,
        title,
        description: 'Partida personalizada de empresa',
        unit,
        laborCost,
        materialCost,
        unitPrice,
        vatRate: 10,
      });
    }
    resetForm();
  };

  return (
    <main className="p-6 flex flex-col gap-6 max-w-[1440px] w-full mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-headline text-headline-lg">Base de precios</h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Partidas descompuestas listas para insertar en cualquier presupuesto.
          </p>
        </div>
        <Database className="w-6 h-6 text-light-primary" />
      </div>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-4 grid grid-cols-1 sm:grid-cols-8 gap-3"
      >
        <input
          type="text"
          required
          placeholder="Código (ALB-09)"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-mono text-mono-sm"
        />
        <input
          type="text"
          required
          placeholder="Título de la partida"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="sm:col-span-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md"
        />
        <input
          type="text"
          value={chapterName}
          onChange={(e) => setChapterName(e.target.value)}
          placeholder="Capítulo"
          className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md"
        />
        <input
          type="text"
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          placeholder="Ud"
          className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-2 py-2 font-body text-body-md"
        />
        <input
          type="number"
          min="0"
          step="0.5"
          title="Mano de obra (€)"
          value={laborCost}
          onChange={(e) => setLaborCost(Number(e.target.value) || 0)}
          className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-2 py-2 font-mono text-mono-sm"
        />
        <input
          type="number"
          min="0"
          step="0.5"
          title="Material (€)"
          value={materialCost}
          onChange={(e) => setMaterialCost(Number(e.target.value) || 0)}
          className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-2 py-2 font-mono text-mono-sm"
        />
        <div className="flex gap-1.5">
          <input
            type="number"
            min="0"
            step="0.5"
            title="Precio venta (€)"
            value={unitPrice}
            onChange={(e) => setUnitPrice(Number(e.target.value) || 0)}
            className="w-20 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-2 py-2 font-mono text-mono-sm"
          />
          <button
            type="submit"
            className="flex-1 rounded-lg bg-light-primary text-light-on-primary font-label text-label-md px-3 py-2 cursor-pointer"
          >
            {editingId ? 'Guardar' : '+ Añadir'}
          </button>
        </div>
      </form>

      <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-light-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant">
            <tr>
              <th className="px-4 py-3 font-label text-label-md">Código</th>
              <th className="px-4 py-3 font-label text-label-md">Capítulo</th>
              <th className="px-4 py-3 font-label text-label-md">Partida</th>
              <th className="px-4 py-3 font-label text-label-md">Ud</th>
              <th className="px-4 py-3 font-label text-label-md text-right">M. Obra</th>
              <th className="px-4 py-3 font-label text-label-md text-right">Mat.</th>
              <th className="px-4 py-3 font-label text-label-md text-right">P. Venta</th>
              <th className="px-4 py-3 font-label text-label-md text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant font-body text-body-sm">
            {filtered.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3 font-mono text-mono-sm text-light-primary">{p.code}</td>
                <td className="px-4 py-3">{p.chapterName}</td>
                <td className="px-4 py-3 font-medium">{p.title}</td>
                <td className="px-4 py-3">{p.unit}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatEuro(p.laborCost)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatEuro(p.materialCost)}</td>
                <td className="px-4 py-3 text-right tabular-nums font-semibold">
                  {formatEuro(p.unitPrice)}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => startEdit(p)}
                      aria-label="Editar partida"
                      className="p-1.5 rounded hover:bg-light-surface-container-low text-light-on-surface-variant cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void deletePriceCatalogItem(p.id)}
                      aria-label="Eliminar partida"
                      className="p-1.5 rounded hover:bg-light-error-container text-light-on-surface-variant hover:text-light-error cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
};

export const FinanceView: React.FC = () => {
  const {
    tickets,
    works,
    budgets,
    invoices,
    addExpenseTicket,
    deleteExpenseTicket,
    addInvoice,
    updateInvoiceStatus,
    deleteInvoice,
    showToast,
  } = useObraFlow();

  const [tab, setTab] = useState<'invoices' | 'expenses'>('invoices');
  const [invClient, setInvClient] = useState('');
  const [invNif, setInvNif] = useState('');
  const [invSubtotal, setInvSubtotal] = useState(1000);
  const [invVatRate, setInvVatRate] = useState(10);
  const [invNotes, setInvNotes] = useState('');

  const [sup, setSup] = useState('');
  const [concept, setConcept] = useState('');
  const [category, setCategory] = useState('Materiales');
  const [totalAmount, setTotalAmount] = useState(121);
  const [vatAmount, setVatAmount] = useState(21);

  const totalQuoted = works.reduce((s, w) => s + w.quotedTotal, 0);
  const totalCollected = invoices
    .filter((i) => i.status === 'cobrada')
    .reduce((s, i) => s + i.totalWithVat, 0);
  const totalPending = invoices
    .filter((i) => i.status !== 'cobrada')
    .reduce((s, i) => s + i.totalWithVat, 0);
  const totalExpenses = tickets.reduce((s, t) => s + t.totalAmount, 0);

  const handleAddInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invClient.trim()) return;
    const vat = Number((invSubtotal * (invVatRate / 100)).toFixed(2));
    const total = Number((invSubtotal + vat).toFixed(2));
    const code = `FAC-${new Date().getFullYear()}-${String(invoices.length + 1).padStart(3, '0')}`;
    await addInvoice({
      code,
      clientName: invClient,
      clientNif: invNif,
      issueDate: formatDateEs(),
      dueDate: addDaysDateEs(15),
      subtotal: invSubtotal,
      vatAmount: vat,
      totalWithVat: total,
      status: 'pendiente',
      notes: invNotes || 'Factura emitida desde ObraFlow',
    });
    setInvClient('');
    setInvNif('');
    setInvNotes('');
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sup.trim() || !concept.trim()) return;
    await addExpenseTicket({
      supplier: sup,
      date: formatDateEs(),
      concept,
      category,
      totalAmount,
      vatAmount,
    });
    setSup('');
    setConcept('');
  };

  const handleExportAccountingCsv = () => {
    const lines = [
      'Tipo;Fecha;Código/Proveedor;Cliente/Concepto;Base/Cat;IVA;Total;Estado',
      ...invoices.map(
        (i) =>
          `Factura;${i.issueDate};${i.code};${i.clientName};${i.subtotal.toFixed(2)};${i.vatAmount.toFixed(2)};${i.totalWithVat.toFixed(2)};${i.status}`
      ),
      ...tickets.map(
        (t) =>
          `Gasto;${t.date};${t.supplier};${t.concept};${t.category};${t.vatAmount.toFixed(2)};${t.totalAmount.toFixed(2)};contabilizado`
      ),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ObraFlow_Contabilidad_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exportación para gestoría descargada (.csv)');
  };

  return (
    <main className="p-6 flex flex-col gap-6 max-w-[1440px] w-full mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg">Facturas, gastos y rentabilidad</h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Emisión de facturas, cobros pendientes, tickets de proveedores y exportación contable.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportAccountingCsv}
          className="inline-flex items-center gap-2 px-4 py-2 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low font-label text-label-md hover:bg-light-surface-container-low cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Exportar gestoría (.csv)</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-5">
          <p className="font-label text-label-md text-light-on-surface-variant">Cartera obras</p>
          <p className="font-headline text-headline-md tabular-nums mt-1">{formatEuro(totalQuoted)}</p>
        </div>
        <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-5">
          <p className="font-label text-label-md text-light-on-surface-variant">Facturas cobradas</p>
          <p className="font-headline text-headline-md text-success tabular-nums mt-1">
            {formatEuro(totalCollected)}
          </p>
        </div>
        <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-5">
          <p className="font-label text-label-md text-light-on-surface-variant">Pendiente de cobro</p>
          <p className="font-headline text-headline-md text-warning tabular-nums mt-1">
            {formatEuro(totalPending)}
          </p>
        </div>
        <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-5">
          <p className="font-label text-label-md text-light-on-surface-variant">Gastos / Tickets</p>
          <p className="font-headline text-headline-md tabular-nums mt-1">{formatEuro(totalExpenses)}</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setTab('invoices')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded font-label text-label-md cursor-pointer ${
            tab === 'invoices'
              ? 'bg-light-primary text-light-on-primary'
              : 'bg-light-surface-container-low dark:bg-dark-surface-container'
          }`}
        >
          <Receipt className="w-4 h-4" /> Facturas ({invoices.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('expenses')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded font-label text-label-md cursor-pointer ${
            tab === 'expenses'
              ? 'bg-light-primary text-light-on-primary'
              : 'bg-light-surface-container-low dark:bg-dark-surface-container'
          }`}
        >
          <TrendingUp className="w-4 h-4" /> Gastos y Tickets ({tickets.length})
        </button>
      </div>

      {tab === 'invoices' ? (
        <>
          <form
            onSubmit={(e) => void handleAddInvoice(e)}
            className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-4 grid grid-cols-1 sm:grid-cols-6 gap-3"
          >
            <input
              type="text"
              required
              placeholder="Cliente"
              value={invClient}
              onChange={(e) => setInvClient(e.target.value)}
              className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md"
            />
            <input
              type="text"
              placeholder="NIF / CIF"
              value={invNif}
              onChange={(e) => setInvNif(e.target.value)}
              className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md"
            />
            <input
              type="number"
              min="1"
              step="10"
              placeholder="Base €"
              value={invSubtotal}
              onChange={(e) => setInvSubtotal(Number(e.target.value) || 0)}
              className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-mono text-mono-sm"
            />
            <select
              value={invVatRate}
              onChange={(e) => setInvVatRate(Number(e.target.value))}
              className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md"
            >
              <option value={10}>10 % IVA</option>
              <option value={21}>21 % IVA</option>
            </select>
            <input
              type="text"
              placeholder="Concepto / Notas"
              value={invNotes}
              onChange={(e) => setInvNotes(e.target.value)}
              className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md"
            />
            <button
              type="submit"
              className="rounded-lg bg-light-primary text-light-on-primary font-label text-label-md py-2 cursor-pointer"
            >
              + Emitir factura
            </button>
          </form>

          {budgets.filter((b) => b.status === 'aceptado' || b.status === 'en_obra').length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-body-sm">
              <span className="text-light-on-surface-variant">Facturar presupuesto aceptado:</span>
              {budgets
                .filter((b) => b.status === 'aceptado' || b.status === 'en_obra')
                .slice(0, 4)
                .map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() =>
                      void addInvoice({
                        code: `FAC-${new Date().getFullYear()}-${String(invoices.length + 1).padStart(3, '0')}`,
                        budgetId: b.id,
                        clientName: b.clientName,
                        clientNif: '',
                        issueDate: formatDateEs(),
                        dueDate: addDaysDateEs(15),
                        subtotal: b.subtotal,
                        vatAmount: Number((b.totalWithVat - b.subtotal).toFixed(2)),
                        totalWithVat: b.totalWithVat,
                        status: 'pendiente',
                        notes: `Facturación de ${b.code} · ${b.title}`,
                      })
                    }
                    className="px-2.5 py-1 rounded border border-light-outline-variant hover:border-light-primary font-label text-label-sm cursor-pointer"
                  >
                    {b.code} ({formatEuro(b.totalWithVat)})
                  </button>
                ))}
            </div>
          )}

          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant">
                <tr>
                  <th className="px-4 py-3 font-label text-label-md">Factura</th>
                  <th className="px-4 py-3 font-label text-label-md">Cliente</th>
                  <th className="px-4 py-3 font-label text-label-md">Emisión / Vto.</th>
                  <th className="px-4 py-3 font-label text-label-md text-right">Total</th>
                  <th className="px-4 py-3 font-label text-label-md">Estado</th>
                  <th className="px-4 py-3 font-label text-label-md text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant font-body text-body-sm">
                {invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td className="px-4 py-3 font-mono text-mono-sm text-light-primary">{inv.code}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{inv.clientName}</p>
                      <p className="text-light-on-surface-variant">{inv.notes}</p>
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {inv.issueDate} → {inv.dueDate}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold">
                      {formatEuro(inv.totalWithVat)}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={inv.status}
                        onChange={(e) =>
                          void updateInvoiceStatus(inv.id, e.target.value as InvoiceStatus)
                        }
                        className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-2 py-1 font-label text-label-sm cursor-pointer"
                      >
                        <option value="pendiente">Pendiente</option>
                        <option value="cobrada">Cobrada</option>
                        <option value="vencida">Vencida</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => void deleteInvoice(inv.id)}
                        aria-label="Eliminar factura"
                        className="p-1.5 rounded hover:bg-light-error-container text-light-on-surface-variant hover:text-light-error cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <>
          <form
            onSubmit={(e) => void handleAddExpense(e)}
            className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-4 grid grid-cols-1 sm:grid-cols-6 gap-3"
          >
            <input
              type="text"
              required
              placeholder="Proveedor"
              value={sup}
              onChange={(e) => setSup(e.target.value)}
              className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md"
            />
            <input
              type="text"
              required
              placeholder="Concepto / Albarán"
              value={concept}
              onChange={(e) => setConcept(e.target.value)}
              className="sm:col-span-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md"
            />
            <input
              type="text"
              placeholder="Categoría"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md"
            />
            <div className="flex gap-1.5">
              <input
                type="number"
                min="0"
                step="0.5"
                title="IVA (€)"
                value={vatAmount}
                onChange={(e) => setVatAmount(Number(e.target.value) || 0)}
                className="w-20 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-2 py-2 font-mono text-mono-sm"
              />
              <input
                type="number"
                min="0"
                step="0.5"
                title="Total (€)"
                value={totalAmount}
                onChange={(e) => setTotalAmount(Number(e.target.value) || 0)}
                className="flex-1 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-2 py-2 font-mono text-mono-sm"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-light-primary text-light-on-primary font-label text-label-md py-2 cursor-pointer"
            >
              + Registrar gasto
            </button>
          </form>

          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant">
                <tr>
                  <th className="px-4 py-3 font-label text-label-md">Fecha</th>
                  <th className="px-4 py-3 font-label text-label-md">Proveedor</th>
                  <th className="px-4 py-3 font-label text-label-md">Concepto</th>
                  <th className="px-4 py-3 font-label text-label-md">Categoría</th>
                  <th className="px-4 py-3 font-label text-label-md text-right">IVA</th>
                  <th className="px-4 py-3 font-label text-label-md text-right">Total</th>
                  <th className="px-4 py-3 font-label text-label-md text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant font-body text-body-sm">
                {tickets.map((t) => (
                  <tr key={t.id}>
                    <td className="px-4 py-3 tabular-nums">{t.date}</td>
                    <td className="px-4 py-3 font-medium">{t.supplier}</td>
                    <td className="px-4 py-3">{t.concept}</td>
                    <td className="px-4 py-3">{t.category}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatEuro(t.vatAmount)}</td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold">
                      {formatEuro(t.totalAmount)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => void deleteExpenseTicket(t.id)}
                        aria-label="Eliminar gasto"
                        className="p-1.5 rounded hover:bg-light-error-container text-light-on-surface-variant hover:text-light-error cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </main>
  );
};

export const CalendarView: React.FC = () => {
  const { works, events, addCalendarEvent, toggleCalendarEvent, deleteCalendarEvent } = useObraFlow();
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState('10:00');
  const [type, setType] = useState<CalendarEventType>('visita');
  const [address, setAddress] = useState('');

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await addCalendarEvent({
      title,
      date,
      time,
      type,
      address,
      completed: false,
    });
    setTitle('');
    setAddress('');
  };

  return (
    <main className="p-6 flex flex-col gap-6 max-w-[1440px] w-full mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-headline text-headline-lg">Planificación y calendario de obras</h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Agenda de visitas técnicas, entregas previstas e hitos de obra.
          </p>
        </div>
        <CalendarIcon className="w-6 h-6 text-light-primary" />
      </div>

      <form
        onSubmit={(e) => void handleAddEvent(e)}
        className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-4 grid grid-cols-1 sm:grid-cols-6 gap-3"
      >
        <input
          type="text"
          required
          placeholder="Nueva visita técnica o hito..."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="sm:col-span-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md"
        />
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md"
        />
        <input
          type="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
          className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md"
        />
        <select
          value={type}
          onChange={(e) => setType(e.target.value as CalendarEventType)}
          className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md"
        >
          <option value="visita">Visita técnica</option>
          <option value="hito">Hito de obra</option>
          <option value="entrega">Entrega final</option>
          <option value="otro">Otro</option>
        </select>
        <button
          type="submit"
          className="rounded-lg bg-light-primary text-light-on-primary font-label text-label-md py-2 cursor-pointer"
        >
          + Añadir cita
        </button>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="flex flex-col gap-3">
          <h2 className="font-title text-title-md">Agenda de citas y visitas ({events.length})</h2>
          {events.length === 0 ? (
            <p className="font-body text-body-sm text-light-on-surface-variant">
              No hay citas programadas.
            </p>
          ) : (
            events.map((ev) => (
              <div
                key={ev.id}
                className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-4 flex items-center justify-between gap-3"
              >
                <label className="flex items-start gap-3 cursor-pointer flex-1 min-w-0">
                  <input
                    type="checkbox"
                    checked={ev.completed}
                    onChange={() => void toggleCalendarEvent(ev.id)}
                    className="mt-1 rounded border-light-outline text-light-primary cursor-pointer"
                  />
                  <div className="min-w-0">
                    <p
                      className={`font-title text-title-md truncate ${
                        ev.completed ? 'line-through opacity-60' : ''
                      }`}
                    >
                      {ev.title}
                    </p>
                    <p className="font-mono text-mono-sm text-light-primary">
                      {ev.date} · {ev.time} · {ev.type}
                    </p>
                    {ev.address && (
                      <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                        {ev.address}
                      </p>
                    )}
                  </div>
                </label>
                <button
                  type="button"
                  onClick={() => void deleteCalendarEvent(ev.id)}
                  aria-label="Eliminar cita"
                  className="p-1.5 rounded hover:bg-light-error-container text-light-on-surface-variant hover:text-light-error cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-title text-title-md">Cronograma de obras activas ({works.length})</h2>
          {works.map((w) => (
            <div
              key={w.id}
              className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div>
                <p className="font-mono text-mono-sm text-light-primary">
                  {w.code} · {w.startDate} → {w.dueDate}
                </p>
                <h3 className="font-title text-title-md mt-0.5">{w.title}</h3>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {w.address}
                </p>
              </div>
              <div className="w-full sm:w-44">
                <div className="flex justify-between font-label text-label-sm mb-1">
                  <span>Progreso</span>
                  <span className="tabular-nums">{w.progressPercent} %</span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container overflow-hidden">
                  <div
                    style={{ width: `${w.progressPercent}%` }}
                    className={`h-full ${w.status === 'desviacion' ? 'bg-warning' : 'bg-light-primary'}`}
                  />
                </div>
              </div>
            </div>
          ))}
        </section>
      </div>
    </main>
  );
};

export const SettingsView: React.FC = () => {
  const {
    userSettings,
    updateUserSettings,
    user,
    signInWithGoogle,
    showToast,
  } = useObraFlow();

  const [companyInput, setCompanyInput] = useState(userSettings.activeCompany);
  const [nif, setNif] = useState(userSettings.nif);
  const [address, setAddress] = useState(userSettings.address);
  const [phone, setPhone] = useState(userSettings.phone);
  const [newCompany, setNewCompany] = useState('');

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateUserSettings({
      activeCompany: companyInput.trim() || userSettings.activeCompany,
      nif,
      address,
      phone,
    });
    showToast('Configuración de empresa guardada');
  };

  const handleAddCompany = async () => {
    const clean = newCompany.trim();
    if (!clean) return;
    if (!userSettings.companies.includes(clean)) {
      await updateUserSettings({
        companies: [...userSettings.companies, clean],
        activeCompany: clean,
      });
      setCompanyInput(clean);
      setNewCompany('');
      showToast(`Empresa «${clean}» añadida`);
    }
  };

  return (
    <main className="p-6 flex flex-col gap-6 max-w-3xl w-full mx-auto">
      <div>
        <h1 className="font-headline text-headline-lg">Mi empresa y Plan</h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Configuración fiscal, multiempresa y sincronización en la nube.
        </p>
      </div>

      <form
        onSubmit={(e) => void handleSaveProfile(e)}
        className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-6 flex flex-col gap-4"
      >
        <h2 className="font-title text-title-md">Datos fiscales y de facturación</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md">Empresa activa</span>
            <input
              type="text"
              value={companyInput}
              onChange={(e) => setCompanyInput(e.target.value)}
              className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md">CIF / NIF</span>
            <input
              type="text"
              value={nif}
              onChange={(e) => setNif(e.target.value)}
              placeholder="Ej. B98765432"
              className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md">Dirección fiscal</span>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Calle, número, ciudad"
              className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md">Teléfono</span>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="600 000 000"
              className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-md">IVA por defecto en reformas de vivienda (%)</span>
          <select
            value={userSettings.defaultVatRate}
            onChange={(e) => {
              void updateUserSettings({ defaultVatRate: Number(e.target.value) });
              showToast('IVA por defecto actualizado');
            }}
            className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md"
          >
            <option value={10}>10 % — IVA reducido reformas de vivienda</option>
            <option value={21}>21 % — IVA general</option>
          </select>
        </label>

        <div className="flex justify-end">
          <button
            type="submit"
            className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
          >
            Guardar datos de empresa
          </button>
        </div>
      </form>

      <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-6 flex flex-col gap-3">
        <h2 className="font-title text-title-md">Empresas configuradas ({userSettings.companies.length})</h2>
        <div className="flex gap-2">
          <input
            type="text"
            value={newCompany}
            onChange={(e) => setNewCompany(e.target.value)}
            placeholder="Añadir nueva razón social..."
            className="flex-1 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md"
          />
          <button
            type="button"
            onClick={() => void handleAddCompany()}
            className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
          >
            Añadir
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {userSettings.companies.map((c) => (
            <span
              key={c}
              className={`px-3 py-1 rounded-full font-label text-label-sm ${
                c === userSettings.activeCompany
                  ? 'bg-light-primary-container text-light-on-primary-container'
                  : 'bg-light-surface-container-low dark:bg-dark-surface-container'
              }`}
            >
              {c}
            </span>
          ))}
        </div>
      </section>

      <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-6 flex items-center justify-between gap-4">
        <div>
          <h2 className="font-title text-title-md">{userSettings.subscriptionPlan} · ObraFlow</h2>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {user
              ? `Sincronizado en MySQL con ${user.email}`
              : 'Modo demostración local activo. Inicia sesión o regístrate para guardar en tu base de datos.'}
          </p>
        </div>
        {user ? (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
            <CheckCircle2 className="w-4 h-4" /> Activo
          </span>
        ) : (
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
          >
            Iniciar sesión
          </button>
        )}
      </section>
    </main>
  );
};
