import type { Budget, BudgetItem, QualityTier } from '@/src/types/obraflow';

export function formatEuro(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${safe.toLocaleString('es-ES', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} €`;
}

export function formatNumberEs(value: number, decimals = 2): string {
  const safe = Number.isFinite(value) ? value : 0;
  return safe.toLocaleString('es-ES', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatPercent(value: number, decimals = 1): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe.toLocaleString('es-ES', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })} %`;
}

export interface BudgetFinancialSummary {
  totalLabor: number;
  totalMaterial: number;
  directCost: number;
  indirectCost: number;
  totalCost: number;
  subtotal: number;
  vatAmount: number;
  totalWithVat: number;
  profit: number;
  marginPercent: number;
  optionalTotal: number;
}

export function computeBudgetFinancials(
  items: BudgetItem[],
  transportCost: number,
  subcontractCost: number,
  indirectRate: number,
  ivaRate: number
): BudgetFinancialSummary {
  let totalLabor = 0;
  let totalMaterial = 0;
  let subtotal = 0;
  let vatAmount = 0;
  let optionalTotal = 0;

  for (const item of items) {
    const qty = Number(item.quantity) || 0;
    const lineSale = qty * (Number(item.unitPrice) || 0);
    if (item.isOptional) {
      optionalTotal += lineSale;
      continue;
    }
    totalLabor += qty * (Number(item.laborCost) || 0);
    totalMaterial += qty * (Number(item.materialCost) || 0);
    subtotal += lineSale;
    const itemVat = Number.isFinite(item.vatRate) ? item.vatRate : ivaRate;
    vatAmount += lineSale * (itemVat / 100);
  }

  const directCost = totalLabor + totalMaterial + (Number(subcontractCost) || 0) + (Number(transportCost) || 0);
  const indirectCost = directCost * ((Number(indirectRate) || 0) / 100);
  const totalCost = directCost + indirectCost;
  const totalWithVat = subtotal + vatAmount;
  const profit = subtotal - totalCost;
  const marginPercent = subtotal > 0 ? (profit / subtotal) * 100 : 0;

  return {
    totalLabor,
    totalMaterial,
    directCost,
    indirectCost,
    totalCost,
    subtotal,
    vatAmount,
    totalWithVat,
    profit,
    marginPercent,
    optionalTotal,
  };
}

export function getTierMultiplier(tier: QualityTier): number {
  if (tier === 'economico') return 0.84;
  if (tier === 'premium') return 1.28;
  return 1;
}

export function applyQualityTierToBudget(budget: Budget, targetTier: QualityTier): Budget {
  const prevMult = getTierMultiplier(budget.qualityTier);
  const nextMult = getTierMultiplier(targetTier);
  const factor = nextMult / prevMult;

  const updatedItems = budget.items.map((item) => {
    const newMaterial = Number((item.materialCost * factor).toFixed(2));
    const newUnitPrice = Number((item.unitPrice * factor).toFixed(2));
    return {
      ...item,
      materialCost: newMaterial,
      unitPrice: newUnitPrice,
    };
  });

  const financials = computeBudgetFinancials(
    updatedItems,
    budget.transportCost,
    budget.subcontractCost,
    budget.indirectRate,
    budget.ivaRate
  );

  return {
    ...budget,
    qualityTier: targetTier,
    items: updatedItems,
    totalLabor: Number(financials.totalLabor.toFixed(2)),
    totalMaterial: Number(financials.totalMaterial.toFixed(2)),
    totalCost: Number(financials.totalCost.toFixed(2)),
    subtotal: Number(financials.subtotal.toFixed(2)),
    totalWithVat: Number(financials.totalWithVat.toFixed(2)),
    marginPercent: Number(financials.marginPercent.toFixed(2)),
  };
}

export const BUDGET_STATUS_LABELS: Record<Budget['status'], string> = {
  borrador: 'Borrador',
  enviado: 'Enviado',
  visualizado: 'Visualizado',
  aceptado: 'Aceptado',
  en_obra: 'En obra',
  desviacion: 'Desviación',
  finalizado: 'Finalizado',
};

export function formatDateEs(date: Date = new Date()): string {
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const y = date.getFullYear();
  return `${d}/${m}/${y}`;
}

export function addDaysDateEs(days: number, base: Date = new Date()): string {
  const copy = new Date(base.getTime());
  copy.setDate(copy.getDate() + days);
  return formatDateEs(copy);
}

export function formatMonthYearEs(date: Date = new Date()): string {
  const raw = date.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export function parseEsDate(str: string): Date | null {
  if (!str) return null;
  const parts = str.trim().split('/');
  if (parts.length === 3) {
    const [d, m, y] = parts.map(Number);
    if (d && m && y) return new Date(y, m - 1, d);
  }
  const iso = new Date(str);
  return Number.isNaN(iso.getTime()) ? null : iso;
}
