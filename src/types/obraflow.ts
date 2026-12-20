export type BudgetStatus =
  | 'borrador'
  | 'enviado'
  | 'visualizado'
  | 'aceptado'
  | 'en_obra'
  | 'desviacion'
  | 'finalizado';

export type QualityTier = 'economico' | 'estandar' | 'premium';

export type WorkStatus = 'planificada' | 'en_curso' | 'desviacion' | 'finalizada';

export type AppRoute =
  | 'landing'
  | 'dashboard'
  | 'ai-generator'
  | 'editor'
  | 'clients'
  | 'works'
  | 'price-base'
  | 'finance'
  | 'calendar'
  | 'settings'
  | 'portal';

export interface BudgetAttachment {
  id: string;
  name: string;
  mimeType: string;
  sizeLabel: string;
  addedAt: string;
  dataUrl?: string;
}

export interface BudgetChapter {
  id: string;
  budgetId: string;
  ownerId: string;
  code: string;
  name: string;
  sortOrder: number;
}

export interface BudgetItem {
  id: string;
  budgetId: string;
  ownerId: string;
  chapterId: string;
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
  isAiEstimate: boolean;
  sortOrder: number;
}

export interface Budget {
  id: string;
  ownerId: string;
  code: string;
  title: string;
  clientName: string;
  clientAddress: string;
  clientPhone: string;
  validityDate: string;
  status: BudgetStatus;
  qualityTier: QualityTier;
  ivaRate: number;
  indirectRate: number;
  transportCost: number;
  subcontractCost: number;
  totalLabor: number;
  totalMaterial: number;
  totalCost: number;
  subtotal: number;
  totalWithVat: number;
  marginPercent: number;
  aiGenerated: boolean;
  aiSourceMethod: string;
  aiPrompt: string;
  versionLabel: string;
  companyName: string;
  notes: string;
  dateLabel: string;
  createdAtIso?: string;
  clientSignedName?: string;
  clientSignedAt?: string;
  shareToken?: string;
  attachments?: BudgetAttachment[];
  chapters: BudgetChapter[];
  items: BudgetItem[];
}

export interface Client {
  id: string;
  ownerId: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  nif: string;
  notes: string;
}

export interface WorkProject {
  id: string;
  ownerId: string;
  budgetId: string;
  code: string;
  title: string;
  clientName: string;
  address: string;
  status: WorkStatus;
  progressPercent: number;
  plannedCost: number;
  actualCost: number;
  quotedTotal: number;
  startDate: string;
  dueDate: string;
  alertNote: string;
}

export interface PriceCatalogItem {
  id: string;
  ownerId: string;
  code: string;
  chapterName: string;
  title: string;
  description: string;
  unit: string;
  laborCost: number;
  materialCost: number;
  unitPrice: number;
  vatRate: number;
}

export interface ExpenseTicket {
  id: string;
  ownerId: string;
  supplier: string;
  date: string;
  concept: string;
  category: string;
  totalAmount: number;
  vatAmount: number;
  workId?: string;
  workCode?: string;
}

export type InvoiceStatus = 'pendiente' | 'cobrada' | 'vencida';

export interface Invoice {
  id: string;
  ownerId: string;
  code: string;
  budgetId?: string;
  workId?: string;
  clientName: string;
  clientNif: string;
  issueDate: string;
  dueDate: string;
  subtotal: number;
  vatAmount: number;
  totalWithVat: number;
  status: InvoiceStatus;
  notes: string;
}

export type CalendarEventType = 'visita' | 'hito' | 'entrega' | 'otro';

export interface CalendarEvent {
  id: string;
  ownerId: string;
  title: string;
  date: string;
  time: string;
  type: CalendarEventType;
  workId?: string;
  clientName?: string;
  address?: string;
  notes?: string;
  completed: boolean;
}

export interface UserCompanySettings {
  companies: string[];
  activeCompany: string;
  defaultVatRate: number;
  nif: string;
  address: string;
  phone: string;
  subscriptionPlan: string;
  subscriptionStatus: string;
}

export interface AiProposalItem {
  tempId: string;
  chapterCode: string;
  chapterName: string;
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
  selected: boolean;
}

export interface AiProposal {
  title: string;
  summary: string;
  chapters: Array<{ code: string; name: string }>;
  items: AiProposalItem[];
}
