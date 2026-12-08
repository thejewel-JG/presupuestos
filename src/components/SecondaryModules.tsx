import React, { useState } from 'react';
import {
  AlertTriangle,
  Calendar as CalendarIcon,
  CheckCircle2,
  Database,
  HardHat,
  Plus,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useObraFlow } from '@/src/context/ObraFlowContext';
import { formatEuro, formatPercent } from '@/src/lib/formatters';

export const ClientsView: React.FC = () => {
  const { clients, addClient, globalSearch } = useObraFlow();
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [nif, setNif] = useState('');

  const filtered = clients.filter((c) =>
    `${c.name} ${c.email} ${c.address}`.toLowerCase().includes(globalSearch.toLowerCase())
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await addClient({ name, email, phone, address, nif, notes: '' });
    setName('');
    setEmail('');
    setPhone('');
    setAddress('');
    setNif('');
    setShowForm(false);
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
          onClick={() => setShowForm((p) => !p)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Nuevo cliente</span>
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
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="NIF / CIF"
              value={nif}
              onChange={(e) => setNif(e.target.value)}
              className="flex-1 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
            >
              Guardar
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {filtered.map((c) => (
          <div
            key={c.id}
            className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-5 flex flex-col gap-2"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-md">{c.name}</h2>
              <Users className="w-4 h-4 text-light-primary dark:text-dark-primary" />
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {c.address}
            </p>
            <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {c.phone} · {c.nif}
            </p>
            {c.email && <p className="font-body text-body-sm text-light-primary">{c.email}</p>}
          </div>
        ))}
      </div>
    </main>
  );
};

export const WorksView: React.FC = () => {
  const { works, updateWorkProgress, navigate } = useObraFlow();

  return (
    <main className="p-6 flex flex-col gap-6 max-w-[1440px] w-full mx-auto">
      <div>
        <h1 className="font-headline text-headline-lg">Mis obras y control de costes</h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Comparativa en vivo de coste previsto frente a coste real y progreso por certificación.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {works.map((work) => {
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
                <div className="flex justify-between pt-2">
                  <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Coste previsto / real
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatEuro(work.plannedCost)} / {formatEuro(work.actualCost)}
                  </span>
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
  const { priceCatalog, addPriceCatalogItem, globalSearch } = useObraFlow();
  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [chapterName, setChapterName] = useState('Albañilería');
  const [unit, setUnit] = useState('m²');
  const [unitPrice, setUnitPrice] = useState(45);

  const filtered = priceCatalog.filter((p) =>
    `${p.code} ${p.title} ${p.chapterName}`.toLowerCase().includes(globalSearch.toLowerCase())
  );

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !code.trim()) return;
    await addPriceCatalogItem({
      code,
      chapterName,
      title,
      description: 'Partida personalizada de empresa',
      unit,
      laborCost: Number((unitPrice * 0.45).toFixed(2)),
      materialCost: Number((unitPrice * 0.25).toFixed(2)),
      unitPrice,
      vatRate: 10,
    });
    setTitle('');
    setCode('');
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
        onSubmit={(e) => void handleAdd(e)}
        className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-4 grid grid-cols-1 sm:grid-cols-6 gap-3"
      >
        <input
          type="text"
          required
          placeholder="Código (ej. ALB-09)"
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
        <div className="flex gap-2">
          <input
            type="text"
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            className="w-16 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-2 py-2 font-body text-body-md"
          />
          <input
            type="number"
            min="1"
            value={unitPrice}
            onChange={(e) => setUnitPrice(Number(e.target.value))}
            className="flex-1 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-2 py-2 font-mono text-mono-sm"
          />
        </div>
        <button
          type="submit"
          className="rounded-lg bg-light-primary text-light-on-primary font-label text-label-md py-2 cursor-pointer"
        >
          + Añadir
        </button>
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
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
};

export const FinanceView: React.FC = () => {
  const { tickets, works } = useObraFlow();
  const totalQuoted = works.reduce((s, w) => s + w.quotedTotal, 0);
  const totalActual = works.reduce((s, w) => s + w.actualCost, 0);

  return (
    <main className="p-6 flex flex-col gap-6 max-w-[1440px] w-full mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-headline text-headline-lg">Facturas, gastos y rentabilidad</h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Control de tickets escaneados, márgenes por obra y flujo de caja.
          </p>
        </div>
        <TrendingUp className="w-6 h-6 text-success" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-5">
          <p className="font-label text-label-md text-light-on-surface-variant">Cartera en curso</p>
          <p className="font-headline text-headline-md tabular-nums mt-1">{formatEuro(totalQuoted)}</p>
        </div>
        <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-5">
          <p className="font-label text-label-md text-light-on-surface-variant">Coste real acumulado</p>
          <p className="font-headline text-headline-md tabular-nums mt-1">{formatEuro(totalActual)}</p>
        </div>
        <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-5">
          <p className="font-label text-label-md text-light-on-surface-variant">Tickets registrados</p>
          <p className="font-headline text-headline-md tabular-nums mt-1">{tickets.length}</p>
        </div>
      </div>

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
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
};

export const CalendarView: React.FC = () => {
  const { works } = useObraFlow();
  return (
    <main className="p-6 flex flex-col gap-6 max-w-[1440px] w-full mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-headline text-headline-lg">Planificación y calendario de obras</h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Hitos semanales, entregas previstas y visitas técnicas.
          </p>
        </div>
        <CalendarIcon className="w-6 h-6 text-light-primary" />
      </div>

      <div className="flex flex-col gap-3">
        {works.map((w) => (
          <div
            key={w.id}
            className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div>
              <p className="font-mono text-mono-sm text-light-primary">
                {w.code} · {w.startDate} → {w.dueDate}
              </p>
              <h2 className="font-title text-title-md mt-0.5">{w.title}</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {w.address}
              </p>
            </div>
            <div className="w-full sm:w-56">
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
      </div>
    </main>
  );
};

export const SettingsView: React.FC = () => {
  const { activeCompany, setActiveCompany, user, signInWithGoogle, showToast } = useObraFlow();
  const [ivaDefault, setIvaDefault] = useState(10);

  return (
    <main className="p-6 flex flex-col gap-6 max-w-3xl w-full mx-auto">
      <div>
        <h1 className="font-headline text-headline-lg">Mi empresa y Plan</h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Configuración fiscal, empresas activas y sincronización en la nube.
        </p>
      </div>

      <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-6 flex flex-col gap-4">
        <h2 className="font-title text-title-md">Datos de facturación</h2>
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-md">Empresa activa</span>
          <input
            type="text"
            value={activeCompany}
            onChange={(e) => setActiveCompany(e.target.value)}
            className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-md">IVA por defecto en reformas de vivienda (%)</span>
          <select
            value={ivaDefault}
            onChange={(e) => {
              setIvaDefault(Number(e.target.value));
              showToast('Preferencia fiscal actualizada');
            }}
            className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md"
          >
            <option value={10}>10 % — IVA reducido reformas de vivienda</option>
            <option value={21}>21 % — IVA general</option>
          </select>
        </label>
      </section>

      <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-6 flex items-center justify-between gap-4">
        <div>
          <h2 className="font-title text-title-md">Plan Profesional · ObraFlow</h2>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {user
              ? `Sincronizado en la nube con ${user.email}`
              : 'Modo demostración local activo. Conecta tu cuenta Google para guardar en la nube.'}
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
            Conectar Google
          </button>
        )}
      </section>
    </main>
  );
};
