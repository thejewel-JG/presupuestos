import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  Map as MapIcon,
  Mic,
  ShieldAlert,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import { useObraFlow } from '@/src/context/ObraFlowContext';
import { BATHROOM_BEFORE_URL } from '@/src/data/seedData';
import { SafeImage } from '@/src/components/SafeImage';
import { formatEuro } from '@/src/lib/formatters';
import type {
  AiProposal,
  AiProposalItem,
  Budget,
  BudgetChapter,
  BudgetItem,
  QualityTier,
} from '@/src/types/obraflow';

const PRIMARY_METHODS = [
  { id: 'Con IA', label: 'Con IA', icon: Sparkles },
  { id: 'Dictado voz', label: 'Dictado voz', icon: Mic },
  { id: 'Subir fotos', label: 'Subir fotos', icon: Camera },
  { id: 'Subir vídeo', label: 'Subir vídeo', icon: Video },
  { id: 'Excel / BC3', label: 'Excel / BC3', icon: FileSpreadsheet },
  { id: 'Planos / PDF', label: 'Planos / PDF', icon: MapIcon },
];

const INITIAL_PROPOSAL: AiProposal = {
  title: 'Baño 6 m²',
  summary: 'Propuesta inicial generada para reforma integral de baño de 6 m².',
  chapters: [
    { code: '01', name: 'Demoliciones' },
    { code: '02', name: 'Fontanería' },
    { code: '03', name: 'Sanitarios' },
    { code: '04', name: 'Revestimientos' },
  ],
  items: [
    {
      tempId: 'ai-1',
      chapterCode: '01',
      chapterName: 'Demoliciones',
      code: 'DEM-001',
      title: 'Demolición de alicatados, pavimento y sanitarios',
      description: '24,00 m² paredes + 6,00 m² suelo · Incluye desescombro y contenedor',
      unit: 'm²',
      quantity: 30,
      laborCost: 16,
      materialCost: 6.33,
      unitPrice: 22.3333,
      vatRate: 10,
      isOptional: false,
      selected: true,
    },
    {
      tempId: 'ai-2',
      chapterCode: '02',
      chapterName: 'Fontanería',
      code: 'FON-014',
      title: 'Renovación completa de fontanería fría/caliente y desagües',
      description: '1,00 ud · Tubería multicapa PEX y desagües PVC hasta bajante',
      unit: 'ud',
      quantity: 1,
      laborCost: 690,
      materialCost: 420,
      unitPrice: 1110,
      vatRate: 10,
      isOptional: false,
      selected: true,
    },
    {
      tempId: 'ai-3',
      chapterCode: '03',
      chapterName: 'Sanitarios',
      code: 'BAN-008',
      title: 'Suministro e instalación de plato de ducha resina 120×80 + mampara',
      description: '1,00 ud · Incluye válvula gran caudal, sellado y grifería termostática',
      unit: 'ud',
      quantity: 1,
      laborCost: 340,
      materialCost: 890,
      unitPrice: 1230,
      vatRate: 10,
      isOptional: false,
      selected: true,
    },
    {
      tempId: 'ai-4',
      chapterCode: '04',
      chapterName: 'Revestimientos',
      code: 'REV-022',
      title: 'Alicatado de paramentos y solado porcelánico rectificado',
      description: '30,00 m² totales (+10 % desperdicio incluido) · Cemento cola C2TE',
      unit: 'm²',
      quantity: 30,
      laborCost: 35,
      materialCost: 32,
      unitPrice: 67,
      vatRate: 10,
      isOptional: false,
      selected: true,
    },
  ],
};

interface UploadedAttachment {
  id: string;
  name: string;
  mimeType: string;
  base64: string;
  previewUrl: string;
}

export const AiGeneratorView: React.FC = () => {
  const {
    budgets,
    createNewBudget,
    navigate,
    activeCompany,
    user,
    showToast,
  } = useObraFlow();

  const [selectedMethod, setSelectedMethod] = useState('Con IA');
  const [qualityTier, setQualityTier] = useState<QualityTier>('estandar');
  const [prompt, setPrompt] = useState(
    'Necesito reformar completamente un baño de 6 metros cuadrados, cambiar la fontanería, instalar plato de ducha, sustituir el suelo y alicatar las paredes.'
  );
  const [clientName, setClientName] = useState('Nuevo Cliente');
  const [proposal, setProposal] = useState<AiProposal>(INITIAL_PROPOSAL);
  const [attachments, setAttachments] = useState<UploadedAttachment[]>([]);

  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(24);
  const [transcribing, setTranscribing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [templatePickerOpen, setTemplatePickerOpen] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bc3InputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const selectedItems = useMemo(
    () => proposal.items.filter((it) => it.selected),
    [proposal.items]
  );

  const subtotalEstimate = useMemo(
    () =>
      selectedItems.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0),
    [selectedItems]
  );

  const totalWithVat = subtotalEstimate * 1.1;

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60)
      .toString()
      .padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const transcribeAudioBlob = async (blob: Blob, mimeType: string) => {
    setTranscribing(true);
    setErrorMsg(null);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const str = String(reader.result || '');
          resolve(str.split(',')[1] || '');
        };
        reader.onerror = () => reject(new Error('Error leyendo el audio grabado.'));
        reader.readAsDataURL(blob);
      });

      const resp = await fetch('/api/ai/transcribe-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mimeType, data: base64 }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'No se pudo transcribir el dictado.');
      }
      setPrompt(data.transcript);
      showToast('Audio transcrito correctamente');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error transcribiendo audio.');
    } finally {
      setTranscribing(false);
    }
  };

  const toggleRecording = async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    setErrorMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        if (blob.size > 0) {
          void transcribeAudioBlob(blob, mimeType);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((prev) => prev + 1);
      }, 1000);
    } catch {
      setErrorMsg(
        'No pudimos acceder al micrófono del navegador. Puedes escribir la descripción o subir un archivo.'
      );
    }
  };

  const handleAttachmentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const nextList: UploadedAttachment[] = [];
    for (const file of Array.from(files).slice(0, 3)) {
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.readAsDataURL(file);
      });
      nextList.push({
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        mimeType: file.type || 'image/jpeg',
        base64: dataUrl.split(',')[1] || '',
        previewUrl: dataUrl,
      });
    }
    setAttachments((prev) => [...prev, ...nextList].slice(0, 3));
    showToast(`${nextList.length} archivo(s) adjuntado(s) para análisis IA`);
  };

  const handleBc3OrCsvImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const importedItems: AiProposalItem[] = [];

    if (file.name.toLowerCase().endsWith('.bc3')) {
      for (const line of lines) {
        if (line.startsWith('~C|')) {
          const parts = line.split('|');
          const code = parts[1] || '';
          const unit = parts[2] || 'ud';
          const title = parts[3] || '';
          const unitPrice = Number(parts[4] || 0);
          if (code && !code.includes('#') && title && unitPrice > 0) {
            importedItems.push({
              tempId: `bc3-${importedItems.length + 1}`,
              chapterCode: '01',
              chapterName: 'Importado BC3',
              code,
              title,
              description: `Importado de ${file.name}`,
              unit,
              quantity: 1,
              laborCost: Number((unitPrice * 0.45).toFixed(2)),
              materialCost: Number((unitPrice * 0.3).toFixed(2)),
              unitPrice,
              vatRate: 10,
              isOptional: false,
              selected: true,
            });
          }
        }
      }
    } else {
      for (const line of lines.slice(1, 20)) {
        const cols = line.split(/[;,]/).map((c) => c.replace(/^"|"$/g, '').trim());
        if (cols.length >= 4 && cols[1]) {
          const unitPrice = Number((cols[5] || cols[3] || '100').replace(',', '.')) || 100;
          importedItems.push({
            tempId: `csv-${importedItems.length + 1}`,
            chapterCode: '01',
            chapterName: 'Importado Excel/CSV',
            code: cols[1].slice(0, 20),
            title: cols[2] || cols[1],
            description: cols[3] || `Importado desde ${file.name}`,
            unit: cols[4] || 'ud',
            quantity: Number((cols[5] || '1').replace(',', '.')) || 1,
            laborCost: Number((unitPrice * 0.4).toFixed(2)),
            materialCost: Number((unitPrice * 0.3).toFixed(2)),
            unitPrice,
            vatRate: 10,
            isOptional: false,
            selected: true,
          });
        }
      }
    }

    if (importedItems.length > 0) {
      setProposal({
        title: `Importación ${file.name}`,
        summary: `${importedItems.length} partidas importadas desde archivo`,
        chapters: [{ code: '01', name: importedItems[0].chapterName }],
        items: importedItems,
      });
      showToast(`${importedItems.length} partidas importadas de ${file.name}`);
    } else {
      setErrorMsg('No se encontraron partidas válidas en el archivo. Prueba describirlo con IA.');
    }
  };

  const handleGenerateWithAi = async () => {
    setErrorMsg(null);
    setGenerating(true);
    try {
      const resp = await fetch('/api/ai/generate-budget', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          method: selectedMethod,
          qualityTier,
          ivaRate: 10,
          images: attachments.map((a) => ({ mimeType: a.mimeType, data: a.base64 })),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Error generando el presupuesto con Gemini.');
      }

      const chapterMap = new Map<string, string>(
        (data.chapters || []).map((c: { code: string; name: string }) => [c.code, c.name])
      );

      const mappedItems: AiProposalItem[] = (data.items || []).map(
        (
          it: {
            chapterCode: string;
            code: string;
            title: string;
            description: string;
            unit: string;
            quantity: number;
            laborCost: number;
            materialCost: number;
            unitPrice: number;
            vatRate: number;
            isOptional: boolean;
          },
          idx: number
        ) => ({
          tempId: `ai-gen-${Date.now()}-${idx}`,
          chapterCode: it.chapterCode || '01',
          chapterName: chapterMap.get(it.chapterCode) || 'General',
          code: it.code || `PAR-${idx + 1}`,
          title: it.title,
          description: it.description,
          unit: it.unit || 'ud',
          quantity: Number(it.quantity) || 1,
          laborCost: Number(it.laborCost) || 0,
          materialCost: Number(it.materialCost) || 0,
          unitPrice: Number(it.unitPrice) || 0,
          vatRate: Number(it.vatRate) || 10,
          isOptional: Boolean(it.isOptional),
          selected: true,
        })
      );

      setProposal({
        title: data.title || 'Propuesta de reforma',
        summary: data.summary || '',
        chapters: data.chapters || [{ code: '01', name: 'General' }],
        items: mappedItems,
      });
      showToast('Propuesta técnica generada con IA');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error generando el presupuesto.');
    } finally {
      setGenerating(false);
    }
  };

  const handleConfirmAndOpenEditor = async () => {
    if (selectedItems.length === 0) {
      setErrorMsg('Selecciona al menos una partida para abrir el presupuesto en el editor.');
      return;
    }

    const num = 109 + budgets.length;
    const budgetId = `pre-2026-${num}-${Date.now().toString().slice(-3)}`;
    const ownerId = user?.uid || 'demo-user';

    const usedChapterCodes = Array.from(new Set(selectedItems.map((i) => i.chapterCode)));
    const chapters: BudgetChapter[] = usedChapterCodes.map((chCode, idx) => {
      const chInfo = proposal.chapters.find((c) => c.code === chCode);
      return {
        id: `ch-${budgetId}-${chCode}`,
        budgetId,
        ownerId,
        code: chCode,
        name: chInfo?.name || selectedItems.find((i) => i.chapterCode === chCode)?.chapterName || 'General',
        sortOrder: idx + 1,
      };
    });

    const items: BudgetItem[] = selectedItems.map((it, idx) => ({
      id: `item-${budgetId}-${idx + 1}`,
      budgetId,
      ownerId,
      chapterId: `ch-${budgetId}-${it.chapterCode}`,
      code: it.code,
      title: it.title,
      description: it.description,
      unit: it.unit,
      quantity: it.quantity,
      laborCost: it.laborCost,
      materialCost: it.materialCost,
      unitPrice: it.unitPrice,
      vatRate: it.vatRate,
      isOptional: it.isOptional,
      isAiEstimate: true,
      sortOrder: idx + 1,
    }));

    const newBudget: Budget = {
      id: budgetId,
      ownerId,
      code: `PRE-2026-${num}`,
      title: proposal.title,
      clientName: clientName.trim() || 'Cliente por definir',
      clientAddress: 'Pendiente de confirmar dirección',
      clientPhone: '',
      validityDate: '23/12/2026',
      status: 'borrador',
      qualityTier,
      ivaRate: 10,
      indirectRate: 5,
      transportCost: 0,
      subcontractCost: 0,
      totalLabor: 0,
      totalMaterial: 0,
      totalCost: 0,
      subtotal: 0,
      totalWithVat: 0,
      marginPercent: 0,
      aiGenerated: true,
      aiSourceMethod: selectedMethod,
      aiPrompt: prompt,
      versionLabel: 'v1.0 (08/12/2026)',
      companyName: activeCompany,
      notes: 'Estimación generada con asistente IA de ObraFlow y validada en editor.',
      dateLabel: '08/12/2026',
      chapters,
      items,
    };

    await createNewBudget(newBudget);
    navigate('editor', budgetId);
  };

  const applyTemplateOrDuplicate = (source: 'plantilla' | 'duplicar' | 'solicitud') => {
    setTemplatePickerOpen(false);
    if (source === 'plantilla') {
      setPrompt(
        'Reforma de cocina de 12 m² con renovación de fontanería, cuadro eléctrico, alicatado porcelánico y mobiliario laminado estándar.'
      );
      setProposal({
        ...INITIAL_PROPOSAL,
        title: 'Plantilla · Reforma cocina 12 m²',
      });
      showToast('Plantilla cargada en el generador');
    } else if (source === 'duplicar' && budgets[0]) {
      const b = budgets[0];
      setPrompt(b.aiPrompt || b.title);
      setClientName(`${b.clientName} (Copia)`);
      setProposal({
        title: `${b.title} (Copia)`,
        summary: 'Duplicado desde presupuesto existente',
        chapters: b.chapters.map((c) => ({ code: c.code, name: c.name })),
        items: b.items.map((it, idx) => {
          const ch = b.chapters.find((c) => c.id === it.chapterId);
          return {
            tempId: `dup-${idx}`,
            chapterCode: ch?.code || '01',
            chapterName: ch?.name || 'General',
            code: it.code,
            title: it.title,
            description: it.description,
            unit: it.unit,
            quantity: it.quantity,
            laborCost: it.laborCost,
            materialCost: it.materialCost,
            unitPrice: it.unitPrice,
            vatRate: it.vatRate,
            isOptional: it.isOptional,
            selected: true,
          };
        }),
      });
      showToast(`Partidas cargadas desde ${b.code}`);
    } else {
      setClientName('Lucía Fernández');
      setPrompt(
        'Solicitud de cliente: Pintura completa de piso de 85 m² en blanco roto mate, alisado de gotelé en salón y pasillo, y colocación de tarima flotante AC5.'
      );
      showToast('Solicitud de cliente cargada. Pulsa Regenerar partidas con IA.');
    }
  };

  return (
    <main className="p-6 flex flex-col gap-6 max-w-[1440px] w-full mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Generador inteligente de presupuestos
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Elige el método de entrada o describe la obra para generar partidas técnicas listas para validar.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm shrink-0">
          <ShieldAlert className="w-3.5 h-3.5" />
          Estimaciones IA pendientes de validación profesional
        </span>
      </div>

      {/* Métodos de creación */}
      <section aria-label="Métodos de creación">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {PRIMARY_METHODS.map((m) => {
            const Icon = m.icon;
            const active = selectedMethod === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setSelectedMethod(m.id);
                  if (m.id === 'Excel / BC3') {
                    bc3InputRef.current?.click();
                  } else if (m.id === 'Subir fotos' || m.id === 'Planos / PDF') {
                    fileInputRef.current?.click();
                  }
                }}
                className={`p-3 rounded-lg text-left flex items-center gap-2.5 cursor-pointer transition-colors ${
                  active
                    ? 'border-2 border-light-primary bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container'
                    : 'border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low hover:border-light-primary'
                }`}
              >
                <Icon className="w-4 h-4 text-light-primary dark:text-dark-primary shrink-0" />
                <span className="font-label text-label-md whitespace-nowrap">{m.label}</span>
              </button>
            );
          })}
        </div>

        <input
          ref={bc3InputRef}
          type="file"
          accept=".bc3,.csv,.txt"
          onChange={(e) => void handleBc3OrCsvImport(e)}
          className="hidden"
        />

        <div className="mt-2.5 flex flex-wrap items-center gap-2 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant relative">
          <span>Otros métodos:</span>
          <button
            type="button"
            onClick={() => navigate('editor')}
            className="px-2.5 py-1 rounded bg-light-surface-container-low dark:bg-dark-surface-container-low hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
          >
            Manual
          </button>
          <button
            type="button"
            onClick={() => applyTemplateOrDuplicate('plantilla')}
            className="px-2.5 py-1 rounded bg-light-surface-container-low dark:bg-dark-surface-container-low hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
          >
            Desde plantilla
          </button>
          <button
            type="button"
            onClick={() => applyTemplateOrDuplicate('duplicar')}
            className="px-2.5 py-1 rounded bg-light-surface-container-low dark:bg-dark-surface-container-low hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
          >
            Duplicar anterior
          </button>
          <button
            type="button"
            onClick={() => applyTemplateOrDuplicate('solicitud')}
            className="px-2.5 py-1 rounded bg-light-surface-container-low dark:bg-dark-surface-container-low hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
          >
            Desde solicitud de cliente
          </button>
          {templatePickerOpen && <span className="sr-only">Selector</span>}
        </div>
      </section>

      {errorMsg && (
        <div className="p-3.5 rounded-lg bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-body text-body-md">
          {errorMsg}
        </div>
      )}

      {/* Workspace dividido */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Columna izquierda */}
        <section className="lg:col-span-5 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-5 shadow-sm flex flex-col gap-5">
          <div>
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface mb-1">
              Describe la reforma o dicta por voz
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Incluye metros cuadrados, calidades o adjunta fotografías de la vivienda.
            </p>
          </div>

          {/* Grabación de voz con ondas */}
          <div className="p-3.5 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => void toggleRecording()}
              disabled={transcribing}
              aria-label={isRecording ? 'Detener grabación' : 'Grabar dictado por voz'}
              className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer ${
                isRecording
                  ? 'bg-light-error text-light-on-error'
                  : 'bg-light-primary text-light-on-primary'
              }`}
            >
              {transcribing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isRecording ? (
                <Square className="w-3.5 h-3.5" />
              ) : (
                <Mic className="w-4 h-4" />
              )}
            </button>
            <div className="flex-1 flex items-center gap-1 h-7" aria-label="Ondas de audio">
              {[3, 5, 7, 4, 6, 3, 5, 7, 4, 2, 5, 4].map((h, i) => (
                <span
                  key={i}
                  style={{ height: `${h * 4}px` }}
                  className={`w-1 rounded-full ${
                    isRecording
                      ? 'bg-light-error animate-pulse'
                      : 'bg-light-primary dark:bg-dark-primary'
                  }`}
                />
              ))}
            </div>
            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {transcribing ? 'Transcribiendo...' : formatTimer(recordSeconds)}
            </span>
          </div>

          {/* Cliente y Gama */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Nombre del cliente
              </span>
              <input
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-3 py-2 font-body text-body-md focus:border-light-primary focus:outline-none"
              />
            </label>
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Gama de materiales
              </span>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container">
                {(['economico', 'estandar', 'premium'] as const).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setQualityTier(tier)}
                    className={`py-1.5 rounded font-label text-label-sm cursor-pointer ${
                      qualityTier === tier
                        ? 'bg-light-surface-container-lowest dark:bg-dark-surface text-light-primary dark:text-dark-primary shadow-sm'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {tier === 'economico' ? 'Eco' : tier === 'estandar' ? 'Estándar' : 'Premium'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Transcripción editable */}
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Transcripción / Descripción de la obra
            </span>
            <textarea
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="w-full rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-3 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none"
            />
          </label>

          {/* Fotografía adjunta del estado actual */}
          <div className="flex flex-col gap-2">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Fotografías adjuntas (Estado previo)
            </span>
            <div className="grid grid-cols-2 gap-3">
              {attachments.length === 0 ? (
                <div className="relative rounded-lg overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant">
                  <SafeImage
                    src={BATHROOM_BEFORE_URL}
                    alt="Baño actual antes de reforma"
                    fallbackLabel="Baño actual"
                    className="w-full h-28 object-cover"
                  />
                  <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded bg-light-secondary text-light-on-secondary font-label text-label-sm">
                    Baño actual
                  </span>
                </div>
              ) : (
                attachments.map((att) => (
                  <div
                    key={att.id}
                    className="relative rounded-lg overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant"
                  >
                    <SafeImage
                      src={att.previewUrl}
                      alt={att.name}
                      fallbackLabel={att.name}
                      className="w-full h-28 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setAttachments((prev) => prev.filter((a) => a.id !== att.id))
                      }
                      aria-label="Quitar adjunto"
                      className="absolute top-1.5 right-1.5 p-1 rounded bg-black/70 text-white cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded bg-light-secondary text-light-on-secondary font-label text-label-sm max-w-[140px] truncate">
                      {att.name}
                    </span>
                  </div>
                ))
              )}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="h-28 rounded-lg border border-dashed border-light-outline hover:border-light-primary flex flex-col items-center justify-center gap-1.5 text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer"
              >
                <Upload className="w-5 h-5" />
                <span className="font-label text-label-sm">Añadir foto / plano</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.pdf"
                multiple
                onChange={(e) => void handleAttachmentUpload(e)}
                className="hidden"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={generating}
            onClick={() => void handleGenerateWithAi()}
            className="w-full py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-tertiary disabled:opacity-60 font-label text-label-lg flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Generando partidas con Gemini...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Regenerar partidas con IA</span>
              </>
            )}
          </button>
        </section>

        {/* Columna derecha: Propuesta de partidas */}
        <section className="lg:col-span-7 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl shadow-sm overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Propuesta generada · {proposal.title}
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Revisa y confirma cada partida antes de pasarla al editor definitivo.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm">
              Pendiente de validación
            </span>
          </div>

          <div className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
            {proposal.items.map((item) => {
              const lineTotal = item.quantity * item.unitPrice;
              const laborTotal = item.quantity * item.laborCost;
              const matTotal = item.quantity * item.materialCost;
              return (
                <div
                  key={item.tempId}
                  className="p-4 flex items-start justify-between gap-4 hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors"
                >
                  <label className="flex items-start gap-3 cursor-pointer flex-1">
                    <input
                      type="checkbox"
                      checked={item.selected}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setProposal((prev) => ({
                          ...prev,
                          items: prev.items.map((x) =>
                            x.tempId === item.tempId ? { ...x, selected: checked } : x
                          ),
                        }));
                      }}
                      className="mt-1 rounded border-light-outline text-light-primary focus:ring-light-primary cursor-pointer"
                    />
                    <div>
                      <p className="font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface">
                        {item.code} · {item.title}
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {item.quantity.toLocaleString('es-ES', { minimumFractionDigits: 2 })}{' '}
                        {item.unit} · {item.description}
                      </p>
                      <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1 tabular-nums">
                        Mano de obra: {formatEuro(laborTotal)} · Materiales:{' '}
                        {formatEuro(matTotal)}
                      </p>
                    </div>
                  </label>
                  <div className="text-right shrink-0">
                    <p className="font-body text-body-md font-semibold tabular-nums">
                      {formatEuro(lineTotal)}
                    </p>
                    <span className="font-label text-label-sm text-on-warning-container dark:text-warning">
                      Est. IA
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-5 bg-light-surface-container-low dark:bg-dark-surface-container border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Base imponible estimada ({selectedItems.length} partidas seleccionadas)
              </p>
              <p className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {formatEuro(subtotalEstimate)}{' '}
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  + 10 % IVA ({formatEuro(totalWithVat)})
                </span>
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => void handleConfirmAndOpenEditor()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-tertiary font-label text-label-lg shadow-sm cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Confirmar y abrir en editor</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
};
