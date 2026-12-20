import React, { useEffect, useState } from 'react';
import { doc, getDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { CheckCircle2, FileCheck2, Layers, Loader2, Printer } from 'lucide-react';
import { db } from '@/src/lib/firebase';
import { formatEuro, formatNumberEs } from '@/src/lib/formatters';
import { useObraFlow } from '@/src/context/ObraFlowContext';

interface PublicPortalData {
  ownerId: string;
  budgetId: string;
  code: string;
  title: string;
  companyName: string;
  clientName: string;
  clientAddress: string;
  clientPhone: string;
  dateLabel: string;
  validityDate: string;
  qualityTier: string;
  ivaRate: number;
  notes: string;
  status: string;
  subtotal: number;
  vatAmount: number;
  totalWithVat: number;
  clientSignedName?: string;
  clientSignedAt?: string;
  chapters: Array<{ id: string; code: string; name: string; sortOrder: number }>;
  items: Array<{
    id: string;
    chapterId: string;
    code: string;
    title: string;
    description: string;
    unit: string;
    quantity: number;
    unitPrice: number;
    vatRate: number;
    isOptional: boolean;
  }>;
}

export const PublicPortalView: React.FC = () => {
  const { portalToken, budgets, updateBudgetStatus, navigate, showToast } = useObraFlow();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [portal, setPortal] = useState<PublicPortalData | null>(null);
  const [signedName, setSignedName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    const loadPortal = async () => {
      if (!portalToken) {
        setError('Enlace de presupuesto no válido.');
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const snap = await getDoc(doc(db, 'publicPortals', portalToken));
        if (snap.exists()) {
          if (!active) return;
          setPortal(snap.data() as PublicPortalData);
          setLoading(false);
          return;
        }
      } catch {
        // Fallback to local session budget if testing in demo mode without cloud sync
      }

      const localMatch = budgets.find((b) => b.shareToken === portalToken);
      if (localMatch && active) {
        setPortal({
          ownerId: localMatch.ownerId,
          budgetId: localMatch.id,
          code: localMatch.code,
          title: localMatch.title,
          companyName: localMatch.companyName,
          clientName: localMatch.clientName,
          clientAddress: localMatch.clientAddress,
          clientPhone: localMatch.clientPhone,
          dateLabel: localMatch.dateLabel,
          validityDate: localMatch.validityDate,
          qualityTier: localMatch.qualityTier,
          ivaRate: localMatch.ivaRate,
          notes: localMatch.notes,
          status: localMatch.status,
          subtotal: localMatch.subtotal,
          vatAmount: Number((localMatch.totalWithVat - localMatch.subtotal).toFixed(2)),
          totalWithVat: localMatch.totalWithVat,
          clientSignedName: localMatch.clientSignedName,
          clientSignedAt: localMatch.clientSignedAt,
          chapters: localMatch.chapters,
          items: localMatch.items,
        });
      } else if (active) {
        setError('No hemos encontrado este presupuesto o el enlace ha caducado.');
      }
      if (active) setLoading(false);
    };
    void loadPortal();
    return () => {
      active = false;
    };
  }, [portalToken, budgets]);

  const handleSignAccept = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = signedName.trim();
    if (clean.length < 2 || !portal || !portalToken) return;
    setSubmitting(true);
    try {
      const signedAt = new Date().toISOString();
      try {
        await updateDoc(doc(db, 'publicPortals', portalToken), {
          status: 'aceptado',
          clientSignedName: clean.slice(0, 120),
          clientSignedAt: signedAt,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // local demo fallback
        await updateBudgetStatus(portal.budgetId, 'aceptado', clean);
      }
      setPortal({
        ...portal,
        status: 'aceptado',
        clientSignedName: clean,
        clientSignedAt: signedAt,
      });
      showToast('Presupuesto firmado y aceptado correctamente');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo registrar la firma.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-light-background dark:bg-dark-background">
        <div className="flex items-center gap-2 font-body text-body-md">
          <Loader2 className="w-5 h-5 animate-spin text-light-primary" />
          <span>Cargando presupuesto...</span>
        </div>
      </div>
    );
  }

  if (error || !portal) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 gap-4 bg-light-background dark:bg-dark-background">
        <p className="font-title text-title-md">{error || 'Presupuesto no disponible'}</p>
        <button
          type="button"
          onClick={() => navigate('landing')}
          className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
        >
          Ir a ObraFlow
        </button>
      </div>
    );
  }

  const isAccepted =
    portal.status === 'aceptado' || portal.status === 'en_obra' || portal.status === 'finalizado';

  return (
    <div className="min-h-screen bg-light-background dark:bg-dark-background text-light-on-background dark:text-dark-on-background p-4 md:p-8 flex flex-col items-center gap-6">
      <div className="max-w-4xl w-full flex items-center justify-between no-print">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded bg-light-primary flex items-center justify-center text-light-on-primary">
            <Layers className="w-4 h-4" />
          </span>
          <span className="font-headline text-headline-sm">Portal de Cliente · ObraFlow</span>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface font-label text-label-md cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          <span>Imprimir / PDF A4</span>
        </button>
      </div>

      <div className="max-w-4xl w-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl shadow-lg p-8 md:p-10 flex flex-col gap-6 print-only-sheet">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-light-outline-variant dark:border-dark-outline-variant">
          <div>
            <p className="font-headline text-headline-md text-light-primary dark:text-dark-primary">
              {portal.companyName}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Presupuesto de reforma y ejecución de obra
            </p>
            <h1 className="font-headline text-headline-sm mt-3">{portal.title}</h1>
          </div>
          <div className="text-left sm:text-right font-body text-body-sm flex flex-col gap-1">
            <p className="font-mono text-mono-md font-semibold">{portal.code}</p>
            <p>Fecha: {portal.dateLabel}</p>
            <p>Válido hasta: {portal.validityDate}</p>
            <p>
              Calidad: <span className="capitalize font-medium">{portal.qualityTier}</span>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-lg bg-light-background dark:bg-dark-background border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-sm">
          <div>
            <p className="font-label text-label-sm text-light-on-surface-variant">CLIENTE</p>
            <p className="font-medium text-body-md mt-0.5">{portal.clientName}</p>
            <p className="text-light-on-surface-variant">{portal.clientAddress}</p>
          </div>
          <div>
            <p className="font-label text-label-sm text-light-on-surface-variant">CONTACTO</p>
            <p className="mt-0.5">{portal.clientPhone || 'No especificado'}</p>
          </div>
        </div>

        <div className="flex flex-col gap-5">
          {portal.chapters.map((chapter) => {
            const chItems = portal.items.filter((i) => i.chapterId === chapter.id);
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
                  <span className="tabular-nums font-mono text-mono-md">{formatEuro(chTotal)}</span>
                </div>
                <table className="w-full text-left border-collapse font-body text-body-sm">
                  <thead>
                    <tr className="border-b border-light-outline-variant text-light-on-surface-variant">
                      <th className="py-2 px-2">Código</th>
                      <th className="py-2 px-2">Descripción</th>
                      <th className="py-2 px-2">Ud</th>
                      <th className="py-2 px-2 text-right">Cant.</th>
                      <th className="py-2 px-2 text-right">Precio ud.</th>
                      <th className="py-2 px-2 text-right">Importe</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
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
                            <p className="text-light-on-surface-variant">{it.description}</p>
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

        <div className="flex flex-col sm:flex-row justify-between gap-6 pt-4 border-t border-light-outline-variant">
          <div className="max-w-md font-body text-body-sm text-light-on-surface-variant">
            <p className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface mb-1">
              Notas y garantías
            </p>
            <p>{portal.notes || 'Presupuesto sujeto a inspección técnica previa.'}</p>
          </div>
          <div className="w-full sm:w-72 flex flex-col gap-2 font-body text-body-md">
            <div className="flex justify-between">
              <span className="text-light-on-surface-variant">Base imponible</span>
              <span className="tabular-nums">{formatEuro(portal.subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-light-on-surface-variant">IVA ({portal.ivaRate} %)</span>
              <span className="tabular-nums">{formatEuro(portal.vatAmount)}</span>
            </div>
            <div className="flex justify-between font-headline text-headline-md pt-2 border-t border-light-outline-variant">
              <span>Total final</span>
              <span className="tabular-nums text-light-primary">{formatEuro(portal.totalWithVat)}</span>
            </div>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-light-background dark:bg-dark-background border border-light-outline-variant no-print">
          {isAccepted ? (
            <div className="flex items-center gap-3 text-success">
              <CheckCircle2 className="w-6 h-6 shrink-0" />
              <div>
                <p className="font-title text-title-md">Presupuesto aceptado y firmado digitalmente</p>
                <p className="font-body text-body-sm">
                  Firmado por {portal.clientSignedName || portal.clientName}
                  {portal.clientSignedAt
                    ? ` el ${new Date(portal.clientSignedAt).toLocaleString('es-ES')}`
                    : ''}
                </p>
              </div>
            </div>
          ) : (
            <form
              onSubmit={(e) => void handleSignAccept(e)}
              className="flex flex-col sm:flex-row sm:items-end justify-between gap-3"
            >
              <label className="flex-1 flex flex-col gap-1">
                <span className="font-label text-label-md">
                  Firma digital de aceptación (Nombre completo y DNI/NIF)
                </span>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={signedName}
                  onChange={(e) => setSignedName(e.target.value)}
                  placeholder="Ej. Marta Ruiz · 48512903L"
                  className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface px-3 py-2 font-body text-body-md"
                />
              </label>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-success text-white font-label text-label-md hover:opacity-95 disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                <FileCheck2 className="w-4 h-4" />
                <span>{submitting ? 'Registrando...' : 'Aceptar presupuesto'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
