import React, { useState } from 'react';
import {
  ArrowRight,
  Bot,
  FileSpreadsheet,
  HardHat,
  Layers,
  LayoutDashboard,
  Mic,
  Ruler,
  Sparkles,
  SunMoon,
  TrendingUp,
} from 'lucide-react';
import { useObraFlow } from '@/src/context/ObraFlowContext';

const PRICING_PLANS = [
  {
    name: 'Plan Básico',
    monthly: '19,90',
    annual: '15,90',
    popular: false,
    cta: 'Probar gratis',
    features: ['Presupuestos manuales', 'Gestión de clientes', 'Plantillas y exportación PDF'],
  },
  {
    name: 'Plan Profesional',
    monthly: '39,90',
    annual: '31,90',
    popular: true,
    cta: 'Empezar prueba gratis',
    features: ['Presupuestos con IA y voz', 'Base de precios y firma digital', 'Facturación y gestión de obras'],
  },
  {
    name: 'Plan Empresa',
    monthly: '79,90',
    annual: '63,90',
    popular: false,
    cta: 'Probar gratis',
    features: ['Trabajadores e inventario', 'Proveedores y rentabilidad', 'Portal privado de clientes'],
  },
  {
    name: 'Plan Premium',
    monthly: '129,90',
    annual: '103,90',
    popular: false,
    cta: 'Solicitar demo',
    features: ['Mediciones sobre planos', 'Visualizador reformas IA', 'Multiempresa e informes avanzados'],
  },
];

export const LandingPage: React.FC = () => {
  const { navigate, toggleDarkMode, signInWithGoogle, user, showToast } = useObraFlow();
  const [monthlyBudgets, setMonthlyBudgets] = useState(12);
  const [billing, setBilling] = useState<'mensual' | 'anual'>('mensual');
  const [legalModal, setLegalModal] = useState<string | null>(null);

  const savedHours = Math.round(monthlyBudgets * 2.5);
  const savedEuros = savedHours * 35;

  return (
    <div className="bg-light-background dark:bg-dark-background text-light-on-background dark:text-dark-on-background font-body antialiased min-h-screen">
      {/* Cabecera */}
      <header className="sticky top-0 z-40 bg-light-surface-container-lowest dark:bg-dark-surface border-b border-light-outline-variant dark:border-dark-outline-variant">
        <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a href="#inicio" className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <span className="w-8 h-8 rounded bg-light-primary flex items-center justify-center text-light-on-primary">
              <Layers className="w-4 h-4" />
            </span>
            <span className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
              ObraFlow
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-7" aria-label="Navegación principal">
            <a
              href="#funcionalidades"
              className="font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors whitespace-nowrap shrink-0"
            >
              Funcionalidades
            </a>
            <a
              href="#sectores"
              className="font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors whitespace-nowrap shrink-0"
            >
              Sectores
            </a>
            <a
              href="#precios"
              className="font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors whitespace-nowrap shrink-0"
            >
              Precios
            </a>
            <a
              href="#faq"
              className="font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors whitespace-nowrap shrink-0"
            >
              Preguntas frecuentes
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label="Cambiar tema"
              className="inline-flex items-center justify-center w-9 h-9 rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low cursor-pointer"
            >
              <SunMoon className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => (user ? navigate('dashboard') : void signInWithGoogle())}
              className="hidden sm:inline-flex items-center px-3 py-2 rounded font-label text-label-lg text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {user ? 'Ir al panel' : 'Iniciar sesión'}
            </button>
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-tertiary transition-colors shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="font-label text-label-lg">Empezar gratis</span>
            </button>
          </div>
        </div>
      </header>

      <main id="inicio">
        {/* Hero principal */}
        <section className="py-16 lg:py-20">
          <div className="max-w-[1200px] mx-auto px-6">
            <div className="max-w-3xl mx-auto text-center flex flex-col items-center gap-6">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-label-md">
                <Sparkles className="w-3.5 h-3.5" />
                Plataforma SaaS para reformas, construcción e instalaciones en España
              </span>
              <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface text-balance">
                Menos papeleo. Más obras. Más beneficios
              </h1>
              <p className="font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-2xl text-pretty">
                Crea presupuestos profesionales en minutos, controla tus obras y conoce cuánto dinero ganas realmente.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => navigate('ai-generator')}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded bg-light-primary text-light-on-primary hover:bg-light-tertiary font-label text-label-lg shadow-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>Empezar gratis 14 días</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('dashboard')}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container font-label text-label-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <LayoutDashboard className="w-4 h-4" />
                  <span>Ver demo en vivo</span>
                </button>
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Sin tarjeta de crédito · Datos en euros (€) · Normativa española y exportación BC3 / Excel / PDF
              </p>
            </div>

            {/* Representación realista del dashboard */}
            <div className="mt-12 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low shadow-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-light-error" />
                  <span className="w-3 h-3 rounded-full bg-warning" />
                  <span className="w-3 h-3 rounded-full bg-success" />
                  <span className="ml-3 font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    app.obraflow.es/panel — Reformas Levante S.L.
                  </span>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                  Margen medio: 28,4 %
                </span>
              </div>
              <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 bg-light-background dark:bg-dark-background">
                <div className="lg:col-span-8 flex flex-col gap-5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-4">
                      <p className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Facturación mes
                      </p>
                      <p className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums mt-1">
                        48.320,00 €
                      </p>
                      <p className="font-body text-body-sm text-success mt-1">+14,2 % vs anterior</p>
                    </div>
                    <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-4">
                      <p className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Beneficio neto est.
                      </p>
                      <p className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums mt-1">
                        13.720,00 €
                      </p>
                      <p className="font-body text-body-sm text-success mt-1">Obras activas: 7</p>
                    </div>
                    <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-4">
                      <p className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Tasa aceptación
                      </p>
                      <p className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums mt-1">
                        42,8 %
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                        18 de 42 enviados
                      </p>
                    </div>
                  </div>
                  <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-5">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                        Últimos presupuestos y rentabilidad
                      </h3>
                      <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Actualizado 08/12/2026
                      </span>
                    </div>
                    <div className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                      <button
                        type="button"
                        onClick={() => navigate('editor', 'pre-2026-108')}
                        className="w-full text-left py-2.5 flex items-center justify-between gap-4 hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container px-2 -mx-2 rounded transition-colors cursor-pointer"
                      >
                        <div>
                          <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface font-medium">
                            PRE-2026-108 · Reforma baño 6 m² — Marta Ruiz
                          </p>
                          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Generado con IA · Validado
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface tabular-nums font-semibold">
                            8.450,00 €
                          </p>
                          <span className="inline-flex px-2 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                            Aceptado
                          </span>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('editor', 'pre-2026-105')}
                        className="w-full text-left py-2.5 flex items-center justify-between gap-4 hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container px-2 -mx-2 rounded transition-colors cursor-pointer"
                      >
                        <div>
                          <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface font-medium">
                            OB-2026-041 · Reforma cocina — Antonio García
                          </p>
                          <p className="font-body text-body-sm text-light-error dark:text-dark-error">
                            Alerta IA: +12 % desviación en materiales
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface tabular-nums font-semibold">
                            18.500,00 €
                          </p>
                          <span className="inline-flex px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm">
                            En obra
                          </span>
                        </div>
                      </button>
                    </div>
                  </div>
                </div>
                <div className="lg:col-span-4 bg-light-secondary text-light-on-secondary rounded-lg p-5 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-dark-primary mb-3">
                      <Bot className="w-5 h-5" />
                      <span className="font-label text-label-md">Asistente IA de ObraFlow</span>
                    </div>
                    <p className="font-body text-body-md text-dark-on-surface mb-4">
                      «La reforma de cocina de Antonio García está superando en un 12 % el coste previsto. Revisa los albaranes de fontanería y encimera.»
                    </p>
                  </div>
                  <div className="p-3 rounded bg-dark-surface-container-low border border-dark-outline-variant">
                    <p className="font-label text-label-sm text-dark-on-surface-variant mb-1">
                      Ejemplo dictado por voz
                    </p>
                    <p className="font-body text-body-sm text-dark-on-surface">
                      «Baño de 6 m², picado de alicatado, plato de ducha resina 120x80 y mampara...»
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Demostración IA + Presupuestos por voz */}
        <section
          id="funcionalidades"
          className="py-16 bg-light-surface-container-lowest dark:bg-dark-surface border-y border-light-outline-variant dark:border-dark-outline-variant"
        >
          <div className="max-w-[1200px] mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 flex flex-col gap-4">
              <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
                Generador Inteligente + Voz
              </span>
              <h2 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface text-balance">
                De una nota de voz o foto a un presupuesto completo por capítulos
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Describe la obra hablando o por escrito. ObraFlow propone partidas técnicas, mediciones, materiales, mano de obra y precios estimados listos para tu validación profesional.
              </p>
              <ul className="flex flex-col gap-2.5 pt-2">
                <li className="flex items-center gap-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                  <Mic className="w-4 h-4 text-light-primary dark:text-dark-primary shrink-0" />
                  Dictado por voz desde la propia vivienda con transcripción editable
                </li>
                <li className="flex items-center gap-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                  <FileSpreadsheet className="w-4 h-4 text-light-primary dark:text-dark-primary shrink-0" />
                  Importación y exportación en PDF, Excel y formato BC3
                </li>
                <li className="flex items-center gap-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                  <Layers className="w-4 h-4 text-light-primary dark:text-dark-primary shrink-0" />
                  Versiones Económico, Estándar y Premium en un clic
                </li>
              </ul>
            </div>
            <div className="lg:col-span-7 bg-light-background dark:bg-dark-background border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Entrada del profesional
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-label-sm">
                  <Mic className="w-3.5 h-3.5" /> Audio transcrito · 00:24
                </span>
              </div>
              <div className="p-4 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                «Necesito reformar completamente un baño de 6 metros cuadrados, cambiar la fontanería, instalar plato de ducha, sustituir el suelo y alicatar las paredes.»
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <span>5 partidas propuestas · Estimación IA pendiente de validación</span>
                <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface font-semibold tabular-nums">
                  Total est.: 6.840,00 €
                </span>
              </div>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => navigate('ai-generator')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-tertiary font-label text-label-md cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Probar generador IA ahora</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Comparativa Excel vs ObraFlow + Calculadora interactiva */}
        <section className="py-16">
          <div className="max-w-[1200px] mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-6">
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface mb-4">
                ¿Por qué dejar Excel para presupuestar reformas?
              </h2>
              <div className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                <div className="py-3 grid grid-cols-12 gap-3 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <div className="col-span-4">Proceso</div>
                  <div className="col-span-4">Hojas Excel</div>
                  <div className="col-span-4 text-light-primary dark:text-dark-primary">ObraFlow</div>
                </div>
                <div className="py-3 grid grid-cols-12 gap-3 font-body text-body-md items-center">
                  <div className="col-span-4 font-medium">Crear presupuesto</div>
                  <div className="col-span-4 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    2 a 4 horas manuales
                  </div>
                  <div className="col-span-4 text-success font-medium">6 minutos con IA o voz</div>
                </div>
                <div className="py-3 grid grid-cols-12 gap-3 font-body text-body-md items-center">
                  <div className="col-span-4 font-medium">Errores de fórmulas</div>
                  <div className="col-span-4 text-light-error dark:text-dark-error">
                    Frecuentes al duplicar
                  </div>
                  <div className="col-span-4 text-success font-medium">Márgenes e IVA automáticos</div>
                </div>
                <div className="py-3 grid grid-cols-12 gap-3 font-body text-body-md items-center">
                  <div className="col-span-4 font-medium">Control de obra real</div>
                  <div className="col-span-4 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Sin conexión con gastos
                  </div>
                  <div className="col-span-4 text-success font-medium">Coste real vs previsto en vivo</div>
                </div>
                <div className="py-3 grid grid-cols-12 gap-3 font-body text-body-md items-center">
                  <div className="col-span-4 font-medium">Aceptación cliente</div>
                  <div className="col-span-4 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    PDF estático por correo
                  </div>
                  <div className="col-span-4 text-success font-medium">Portal privado + firma digital</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-6 flex flex-col justify-between gap-5">
              <div>
                <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface mb-1">
                  Calculadora de ahorro de tiempo
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Calcula cuántas horas recuperas al mes al dejar Excel.
                </p>
              </div>
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="calc-budgets"
                    className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
                  >
                    Presupuestos al mes
                  </label>
                  <span className="font-mono text-mono-md text-light-primary dark:text-dark-primary tabular-nums">
                    {monthlyBudgets}
                  </span>
                </div>
                <input
                  id="calc-budgets"
                  type="range"
                  min={2}
                  max={50}
                  value={monthlyBudgets}
                  onChange={(e) => setMonthlyBudgets(Number(e.target.value))}
                  className="w-full accent-light-primary cursor-pointer"
                />
              </div>
              <div className="p-4 rounded-lg bg-light-primary-container dark:bg-dark-primary-container flex items-center justify-between">
                <div>
                  <p className="font-label text-label-sm text-light-on-primary-container dark:text-dark-on-primary-container">
                    Tiempo ahorrado al mes
                  </p>
                  <p className="font-headline text-headline-lg text-light-on-primary-container dark:text-dark-on-primary-container tabular-nums">
                    {savedHours} horas
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-label text-label-sm text-light-on-primary-container dark:text-dark-on-primary-container">
                    Valor estimado
                  </p>
                  <p className="font-headline text-headline-md text-light-on-primary-container dark:text-dark-on-primary-container tabular-nums">
                    {savedEuros.toLocaleString('es-ES')} €/mes
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Módulos clave: Obras, Rentabilidad y Sectores */}
        <section
          id="sectores"
          className="py-16 bg-light-surface-container-lowest dark:bg-dark-surface border-y border-light-outline-variant dark:border-dark-outline-variant"
        >
          <div className="max-w-[1200px] mx-auto px-6">
            <div className="max-w-2xl mb-10">
              <h2 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface mb-2">
                Todo tu negocio de reformas en una sola central
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Diseñado para autónomos, jefes de obra, instaladores y constructoras.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
              <div className="p-5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background">
                <HardHat className="w-5 h-5 text-light-primary dark:text-dark-primary mb-3" />
                <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface mb-1">
                  Gestión integral de obras
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Convierte un presupuesto aceptado en obra con planificación Gantt, partes de trabajo, certificaciones e incidencias.
                </p>
              </div>
              <div className="p-5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background">
                <TrendingUp className="w-5 h-5 text-success mb-3" />
                <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface mb-1">
                  Control real de rentabilidad
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Compara coste previsto frente a coste real de materiales, horas de operarios y subcontratas al céntimo.
                </p>
              </div>
              <div className="p-5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background">
                <Ruler className="w-5 h-5 text-light-primary dark:text-dark-primary mb-3" />
                <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface mb-1">
                  Mediciones, planos y base de precios
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Mide sobre planos PDF, calcula desperdicios y actualiza precios de proveedores por provincia.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant mr-2">
                Sectores compatibles:
              </span>
              {[
                'Reformas integrales',
                'Construcción',
                'Fontanería y climatización',
                'Electricidad',
                'Pintura y pladur',
                'Cocinas y baños',
                'Mantenimiento',
              ].map((sector) => (
                <span
                  key={sector}
                  className="px-3 py-1 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low font-label text-label-sm"
                >
                  {sector}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Planes y precios */}
        <section id="precios" className="py-16">
          <div className="max-w-[1200px] mx-auto px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
              <div>
                <h2 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface mb-2">
                  Planes adaptados a tu volumen de obra
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Precios orientativos sin IVA. Cancela o cambia de plan en cualquier momento.
                </p>
              </div>
              <div className="inline-flex rounded-lg p-1 bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
                <button
                  type="button"
                  onClick={() => setBilling('mensual')}
                  className={`px-3 py-1.5 rounded font-label text-label-md cursor-pointer whitespace-nowrap ${
                    billing === 'mensual'
                      ? 'bg-light-surface-container-lowest dark:bg-dark-surface shadow-sm text-light-on-surface dark:text-dark-on-surface'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  Mensual
                </button>
                <button
                  type="button"
                  onClick={() => setBilling('anual')}
                  className={`px-3 py-1.5 rounded font-label text-label-md cursor-pointer whitespace-nowrap ${
                    billing === 'anual'
                      ? 'bg-light-surface-container-lowest dark:bg-dark-surface shadow-sm text-light-on-surface dark:text-dark-on-surface'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  Anual (-20 %)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {PRICING_PLANS.map((plan) => (
                <div
                  key={plan.name}
                  className={`bg-light-surface-container-lowest dark:bg-dark-surface-container-low rounded-xl p-5 flex flex-col justify-between gap-5 ${
                    plan.popular
                      ? 'border-2 border-light-primary shadow-sm'
                      : 'border border-light-outline-variant dark:border-dark-outline-variant'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                        {plan.name}
                      </h3>
                      {plan.popular && (
                        <span className="px-2 py-0.5 rounded-full bg-light-primary-container text-light-on-primary-container font-label text-label-sm">
                          Popular
                        </span>
                      )}
                    </div>
                    <p className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums mt-2">
                      {billing === 'anual' ? plan.annual : plan.monthly} €
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {' '}
                        /mes
                      </span>
                    </p>
                    <ul className="mt-4 flex flex-col gap-2 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {plan.features.map((feat) => (
                        <li key={feat}>• {feat}</li>
                      ))}
                    </ul>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      showToast(`${plan.name} seleccionado en demo`);
                      navigate('dashboard');
                    }}
                    className={`w-full text-center py-2 rounded font-label text-label-md cursor-pointer ${
                      plan.popular
                        ? 'bg-light-primary text-light-on-primary hover:bg-light-tertiary'
                        : 'border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                    }`}
                  >
                    {plan.cta}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Testimonios (Demo claramente identificada) + FAQ */}
        <section
          id="faq"
          className="py-16 bg-light-surface-container-lowest dark:bg-dark-surface border-t border-light-outline-variant dark:border-dark-outline-variant"
        >
          <div className="max-w-[1200px] mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-6 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Opiniones del sector
                </h2>
                <span className="px-2 py-0.5 rounded bg-light-surface-container-low dark:bg-dark-surface-container-low font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Datos de demostración
                </span>
              </div>
              <div className="p-5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background">
                <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface mb-3">
                  «Antes tardaba un domingo entero en pasar mediciones a Excel. Ahora dicto el baño desde el coche y envío tres calidades al cliente antes de llegar a la oficina.»
                </p>
                <p className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Carlos Mendoza · Reformas Levante S.L. (Valencia) · Ejemplo demo
                </p>
              </div>
              <div className="p-5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background">
                <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface mb-3">
                  «El control de desviaciones nos avisó a mitad de obra de una subida en carpintería metálica que habría borrado el margen del proyecto.»
                </p>
                <p className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Elena Navarro · Construcciones Navarro y Hnos. (Madrid) · Ejemplo demo
                </p>
              </div>
            </div>

            <div className="lg:col-span-6 flex flex-col gap-3">
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface mb-1">
                Preguntas frecuentes
              </h2>
              <details
                className="p-4 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background"
                open
              >
                <summary className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface cursor-pointer">
                  ¿Puedo importar mis presupuestos de Excel o archivos BC3?
                </summary>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-2">
                  Sí. Puedes importar partidas desde Excel, PDF o formato estándar FIEBDC-3 (BC3) y exportar en los mismos formatos.
                </p>
              </details>
              <details className="p-4 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background">
                <summary className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface cursor-pointer">
                  ¿Los precios que genera la IA son definitivos?
                </summary>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-2">
                  No. La IA los muestra siempre como estimaciones orientativas pendientes de validación para que ajustes tu coste real y margen comercial antes de enviar.
                </p>
              </details>
              <details className="p-4 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background">
                <summary className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface cursor-pointer">
                  ¿Cumple con la facturación en España?
                </summary>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-2">
                  Sí, soporta IVA general y reducido (10 % en reformas de vivienda), retenciones de IRPF, numeración correlativa y exportación para gestorías.
                </p>
              </details>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-light-secondary text-light-on-secondary py-10">
        <div className="max-w-[1200px] mx-auto px-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="w-7 h-7 rounded bg-light-primary flex items-center justify-center text-light-on-primary">
                <Layers className="w-4 h-4" />
              </span>
              <span className="font-headline text-headline-sm">ObraFlow</span>
            </div>
            <p className="font-body text-body-sm text-dark-on-surface-variant">
              Software de presupuestos y gestión de obras · Madrid, España · hola@obraflow.es
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 font-body text-body-sm text-dark-on-surface-variant">
            {['Aviso legal', 'Privacidad', 'Condiciones'].map((docName) => (
              <button
                key={docName}
                type="button"
                onClick={() => setLegalModal(docName)}
                className="hover:text-dark-on-surface cursor-pointer"
              >
                {docName}
              </button>
            ))}
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="hover:text-dark-on-surface cursor-pointer"
            >
              Acceso clientes
            </button>
          </div>
        </div>
      </footer>

      {legalModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl p-6 shadow-lg flex flex-col gap-4">
            <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
              {legalModal} — ObraFlow
            </h3>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              ObraFlow Software de Gestión de Reformas S.L. (Madrid, España). Tus presupuestos y datos de clientes están protegidos bajo normativa RGPD europea y cifrado en la nube.
            </p>
            <button
              type="button"
              onClick={() => setLegalModal(null)}
              className="self-end px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
