import type { Budget } from '@/src/types/obraflow';
import { computeBudgetFinancials } from '@/src/lib/formatters';

function downloadFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function exportBudgetToExcelCsv(budget: Budget, includeInternalCosts: boolean) {
  const chapterMap = new Map(budget.chapters.map((c) => [c.id, `${c.code} ${c.name}`]));
  const headers = includeInternalCosts
    ? ['Capítulo', 'Código', 'Partida', 'Descripción', 'Ud', 'Cantidad', 'M. Obra (€)', 'Materiales (€)', 'Coste Unit. (€)', 'P. Unit. (€)', 'IVA (%)', 'Opcional', 'Total (€)']
    : ['Capítulo', 'Código', 'Partida', 'Descripción', 'Ud', 'Cantidad', 'P. Unit. (€)', 'IVA (%)', 'Opcional', 'Total (€)'];

  const escape = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;

  const rows = budget.items.map((item) => {
    const lineTotal = (item.quantity * item.unitPrice).toFixed(2).replace('.', ',');
    const unitCost = (item.laborCost + item.materialCost).toFixed(2).replace('.', ',');
    const commonStart = [
      chapterMap.get(item.chapterId) ?? 'General',
      item.code,
      item.title,
      item.description,
      item.unit,
      item.quantity.toFixed(2).replace('.', ','),
    ];
    const internal = includeInternalCosts
      ? [
          item.laborCost.toFixed(2).replace('.', ','),
          item.materialCost.toFixed(2).replace('.', ','),
          unitCost,
        ]
      : [];
    const commonEnd = [
      item.unitPrice.toFixed(2).replace('.', ','),
      `${item.vatRate}`,
      item.isOptional ? 'Sí' : 'No',
      lineTotal,
    ];
    return [...commonStart, ...internal, ...commonEnd].map(escape).join(';');
  });

  const financials = computeBudgetFinancials(
    budget.items,
    budget.transportCost,
    budget.subcontractCost,
    budget.indirectRate,
    budget.ivaRate
  );

  rows.push('');
  rows.push(['Base imponible', financials.subtotal.toFixed(2).replace('.', ',')].map(escape).join(';'));
  rows.push([`IVA (${budget.ivaRate}%)`, financials.vatAmount.toFixed(2).replace('.', ',')].map(escape).join(';'));
  rows.push(['Total final', financials.totalWithVat.toFixed(2).replace('.', ',')].map(escape).join(';'));

  const csv = '\uFEFF' + [headers.map(escape).join(';'), ...rows].join('\n');
  downloadFile(`${budget.code}_ObraFlow.csv`, csv, 'text/csv;charset=utf-8;');
}

export function exportBudgetToBc3(budget: Budget) {
  const lines: string[] = [
    '~V|FIEBDC-3/2020|ObraFlow||UTF-8|',
    `~K|\\2\\2\\3\\2\\2\\2\\2\\EUR\\|0|`,
    `~C|${budget.code}##||${budget.title}|0|${new Date().toISOString().slice(0, 10)}|`,
  ];

  const chapterCodes = budget.chapters.map((c) => `${c.code}#\\1\\1\\`).join('');
  lines.push(`~D|${budget.code}##|${chapterCodes}|`);

  for (const ch of budget.chapters) {
    const chItems = budget.items.filter((i) => i.chapterId === ch.id);
    const chSum = chItems
      .filter((i) => !i.isOptional)
      .reduce((acc, i) => acc + i.quantity * i.unitPrice, 0);
    lines.push(`~C|${ch.code}#||${ch.name}|${chSum.toFixed(2)}||`);
    const childDesc = chItems
      .map((i) => `${i.code}\\1\\${i.quantity.toFixed(2)}\\`)
      .join('');
    lines.push(`~D|${ch.code}#|${childDesc}|`);
  }

  for (const item of budget.items) {
    lines.push(`~C|${item.code}|${item.unit}|${item.title}|${item.unitPrice.toFixed(2)}||`);
    if (item.description) {
      lines.push(`~T|${item.code}|${item.description}|`);
    }
  }

  downloadFile(`${budget.code}_ObraFlow.bc3`, lines.join('\n'), 'text/plain;charset=utf-8;');
}
