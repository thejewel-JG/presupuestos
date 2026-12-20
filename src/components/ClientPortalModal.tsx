import React, { useState } from 'react';
import { CheckCircle2, FileCheck2, Printer, X } from 'lucide-react';
import { computeBudgetFinancials, formatEuro, formatNumberEs } from '@/src/lib/formatters';
import type { Budget } from '@/src/types/obraflow';

interface ClientPortalModalProps {
  budget: Budget;
  onClose: () => void;
  onAcceptBudget: (signedName: string) => void;
}

export const ClientPortalModal: React.FC<ClientPortalModalProps> = ({
  budget,
  onClose,
  onAcceptBudget,
}) => {
  const [signedName, setSignedName] = useState(budget.clientSignedName || '');
  const [accepted, setAccepted] = useState(
    budget.status === 'aceptado' || budget.status === 'en_obra' || budget.status === 'finalizado'
  );

  const financials = computeBudgetFinancials(
    budget.items,
    budget.transportCost,
    budget.subcontractCost,
    budget.indirectRate,
    budget.ivaRate
  );

  const handleAccept = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = signedName.trim();
    if (!clean) return;
    setAccepted(true);
    onAcceptBudget(clean);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 overflow-y-auto p-4 md:p-8 flex justify-center items-start">
      <div className="max-w-4xl w-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant rounded-xl shadow-2xl overflow-hidden print-only-sheet">
        {/* Top bar (no-print) */}
        <div className="px-6 py-4 border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container flex flex-wrap items-center justify-between gap-3 no-print">
          <div>
            <p className="font-title text-title-md">
              Vista previa A4 y Portal privado del cliente
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Los costes internos y márgenes permanecen ocultos al cliente.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface font-label text-label-md hover:bg-light-surface-container-low cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir / PDF A4</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar vista previa"
              className="p-2 rounded hover:bg-light-surface-container dark:hover:bg-dark-surface cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Documento A4 */}
        <div className="p-8 md:p-10 flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-light-outline-variant dark:border-dark-outline-variant">
            <div>
              <p className="font-headline text-headline-md text-light-primary dark:text-dark-primary">
                {budget.companyName}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Presupuesto de reforma y ejecución de obra
              </p>
              <h2 className="font-headline text-headline-sm mt-3">{budget.title}</h2>
            </div>
            <div className="text-left sm:text-right font-body text-body-sm flex flex-col gap-1">
              <p className="font-mono text-mono-md font-semibold">{budget.code}</p>
              <p>Fecha: {budget.dateLabel}</p>
              <p>Válido hasta: {budget.validityDate}</p>
              <p>
                Calidad:{' '}
                <span className="capitalize font-medium">{budget.qualityTier}</span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-lg bg-light-background dark:bg-dark-background border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-sm">
            <div>
              <p className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                CLIENTE
              </p>
              <p className="font-medium text-body-md mt-0.5">{budget.clientName}</p>
              <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {budget.clientAddress}
              </p>
            </div>
            <div>
              <p className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                TELÉFONO Y CONDICIONES
              </p>
              <p className="mt-0.5">{budget.clientPhone || 'No especificado'}</p>
              <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Forma de pago: 40 % inicio · 40 % avance · 20 % entrega
              </p>
            </div>
          </div>

          {/* Capítulos y partidas sin costes internos */}
          <div className="flex flex-col gap-5">
            {budget.chapters.map((chapter) => {
              const chItems = budget.items.filter((i) => i.chapterId === chapter.id);
              if (chItems.length === 0) return null;
              const chTotal = chItems
                .filter((i) => !i.isOptional)
                .reduce((acc, i) => acc + i.quantity * i.unitPrice, 0);

              return (
                <div key={chapter.id} className="flex flex-col gap-2">
                  <div className="flex items-center justify-between px-3 py-2 rounded bg-light-surface-container-low dark:bg-dark-surface-container font-title text-title-md">
                    <span>
                      {chapter.code}. {chapter.name}
                    </span>
                    <span className="tabular-nums font-mono text-mono-md">
                      {formatEuro(chTotal)}
                    </span>
                  </div>
                  <table className="w-full text-left border-collapse font-body text-body-sm">
                    <thead>
                      <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        <th className="py-2 px-2">Código</th>
                        <th className="py-2 px-2">Descripción</th>
                        <th className="py-2 px-2">Ud</th>
                        <th className="py-2 px-2 text-right">Cant.</th>
                        <th className="py-2 px-2 text-right">Precio ud.</th>
                        <th className="py-2 px-2 text-right">Importe</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                      {chItems.map((it) => (
                        <tr key={it.id}>
                          <td className="py-2 px-2 font-mono text-mono-sm">{it.code}</td>
                          <td className="py-2 px-2">
                            <p className="font-medium">
                              {it.isOptional && (
                                <span className="mr-1.5 px-1.5 py-0.5 rounded bg-light-primary-container text-light-on-primary-container font-label text-label-sm">
                                  Opcional
                                </span>
                              )}
                              {it.title}
                            </p>
                            {it.description && (
                              <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                {it.description}
                              </p>
                            )}
                          </td>
                          <td className="py-2 px-2">{it.unit}</td>
                          <td className="py-2 px-2 text-right tabular-nums">
                            {formatNumberEs(it.quantity)}
                          </td>
                          <td className="py-2 px-2 text-right tabular-nums">
                            {formatEuro(it.unitPrice)}
                          </td>
                          <td className="py-2 px-2 text-right tabular-nums font-semibold">
                            {formatEuro(it.quantity * it.unitPrice)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })}
          </div>

          {/* Totales finales */}
          <div className="flex flex-col sm:flex-row justify-between gap-6 pt-4 border-t border-light-outline-variant dark:border-dark-outline-variant">
            <div className="max-w-md font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <p className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface mb-1">
                Notas y garantías
              </p>
              <p>
                {budget.notes ||
                  'Presupuesto sujeto a inspección técnica previa. Partidas opcionales no incluidas en la base imponible salvo aceptación expresa.'}
              </p>
            </div>
            <div className="w-full sm:w-72 flex flex-col gap-2 font-body text-body-md">
              <div className="flex justify-between">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Base imponible
                </span>
                <span className="tabular-nums">{formatEuro(financials.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  IVA ({budget.ivaRate} %)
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

          {/* Firma digital en Portal Cliente */}
          <div className="p-5 rounded-xl bg-light-background dark:bg-dark-background border border-light-outline-variant dark:border-dark-outline-variant no-print">
            {accepted ? (
              <div className="flex items-center gap-3 text-success">
                <CheckCircle2 className="w-6 h-6 shrink-0" />
                <div>
                  <p className="font-title text-title-md">
                    Presupuesto aceptado y firmado digitalmente
                  </p>
                  <p className="font-body text-body-sm">
                    Registrado en ObraFlow {signedName ? `por ${signedName}` : ''} · Listo para convertir en obra.
                  </p>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleAccept}
                className="flex flex-col sm:flex-row sm:items-end justify-between gap-3"
              >
                <label className="flex-1 flex flex-col gap-1">
                  <span className="font-label text-label-md">
                    Firma digital de aceptación (Nombre y apellidos o DNI)
                  </span>
                  <input
                    type="text"
                    required
                    value={signedName}
                    onChange={(e) => setSignedName(e.target.value)}
                    placeholder="Ej. Marta Ruiz · 48512903L"
                    className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface px-3 py-2 font-body text-body-md"
                  />
                </label>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-success text-white font-label text-label-md hover:opacity-95 cursor-pointer whitespace-nowrap"
                >
                  <FileCheck2 className="w-4 h-4" />
                  <span>Aceptar presupuesto</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
