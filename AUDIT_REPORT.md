# AUDIT_REPORT.md — Auditoría Completa de ObraFlow / ObraPilot

**Fecha de auditoría:** 2026-12-11  
**Repositorio:** `c:\Users\guill\presupuestos`  
**Estado general:** Maqueta funcional avanzada (prototipo AI Studio) con persistencia parcial en Firebase Firestore y 3 endpoints IA en Express. **No apta aún para comercialización SaaS multiempresa ni facturación real** debido a datos hardcodeados en KPIs/gráficos, módulos sin persistencia completa, falta de autenticación en la API, ausencia de portal público real para clientes y ausencia de sistema de suscripciones/pagos.

---

## 1. Resumen Ejecutivo de Arquitectura Actual

- **Frontend:** React 19 + TypeScript + Vite 8 + Tailwind CSS v4 (`@tailwindcss/vite`), iconos `lucide-react`, estilos propios en `src/index.css` con soporte de modo claro/oscuro.
- **Estado y Navegación:** Estado global en `src/context/ObraFlowContext.tsx` con enrutamiento por estado React (`AppRoute` en `src/App.tsx`, sin URLs reales ni React Router).
- **Backend (`server.ts`):** Servidor Express 4 que sirve Vite en desarrollo / `dist/` en producción y expone:
  - `GET /api/health`
  - `POST /api/ai/generate-budget`
  - `POST /api/ai/transcribe-audio`
  - `POST /api/ai/scan-ticket`
- **Base de datos y Auth:** Firebase Auth (Google Sign-In) + Cloud Firestore (`src/lib/firebase.ts`, `firestore.rules`, `firebase-blueprint.json`). **Nota:** No existe actualmente PostgreSQL ni Supabase en el repositorio; la persistencia en la nube está montada sobre Firestore.
- **Estado de dependencias:** `node_modules` no está instalado actualmente en el workspace, por lo que `tsc --noEmit` y `vite build` no se han podido ejecutar todavía.

---

## 2. Clasificación de Problemas por Gravedad

### 🔴 CRÍTICO (Bloqueantes de seguridad, pérdida de datos o comercialización)

1. **Endpoints de IA sin autenticación ni control de cuota (`server.ts:67-299`)**
   - `/api/ai/generate-budget`, `/api/ai/transcribe-audio` y `/api/ai/scan-ticket` no verifican token de usuario (Firebase ID Token / sesión) ni aplican *rate limiting* ni límites por plan. Cualquier tercero puede consumir la `GEMINI_API_KEY` del servidor.
2. **Gastos/Tickets escaneados sin persistencia en la nube (`src/context/ObraFlowContext.tsx:828-835`)**
   - `addExpenseTicket` solo guarda en memoria (`setTickets`) y en `localStorage` cuando no hay sesión. Al iniciar sesión en Firestore, no se cargan ni se guardan en colección alguna (`firestore.rules` tampoco contempla `expenseTickets` ni `invoices`), provocando pérdida de datos al recargar.
3. **KPIs, gráficos y embudo del Dashboard hardcodeados (`src/components/DashboardView.tsx:286-456`)**
   - `Facturación mensual` (`48.320,00 €`), `Beneficio neto est.` (`13.720,00 €`), `Cobros pendientes` (`11.480,00 €`), `Gastos mes` (`32989.72 + extraTicketsSum`), `Obras activas` (`Math.max(7, works.length)`), `Presupuestos (Mes)` (`42 + ...`), `MONTHLY_CHART_DATA` (`src/data/seedData.ts:489-496`), y todo el bloque `Embudo y servicios rentables` muestran cifras ficticias estáticas en lugar de calcularse desde los datos reales del usuario.
4. **Portal de Cliente simulado (`src/components/ClientPortalModal.tsx`)**
   - Es únicamente un modal interno dentro de la sesión del profesional, no un enlace público/tokenizado real para que el cliente final abra, revise y firme el presupuesto desde su propio dispositivo.
   - Además, la firma (`signedName` y fecha/hora) **no se guarda** en el presupuesto ni en Firestore; `onAcceptBudget` solo cambia `status` a `'aceptado'`.
5. **Ausencia de sistema de suscripciones, planes y pasarela de pago**
   - `LandingPage.tsx:595-608` muestra 4 planes (`19,90 €` a `129,90 €`) pero los botones solo muestran un toast (`"...seleccionado en demo"`) y redirigen al dashboard.
   - `SettingsView` (`src/components/SecondaryModules.tsx:523-545`) muestra `"Plan Profesional · ObraFlow"` estático sin gestión de suscripción, límites de uso ni facturación SaaS.
6. **Dependencias sin instalar y compilación sin verificar**
   - No existe `node_modules/` en el repositorio (`package.json` declara `"typescript": "^7.0.2"`, `"vite": "^8.3.0"`, `"react": "^19.0.1"`). Es obligatorio instalar dependencias y validar `tsc --noEmit`, ESLint y `vite build`.

---

### 🟠 ALTO (Funcionalidades incompletas, pérdida parcial de funcionalidad o UX engañosa)

7. **Notificaciones hardcodeadas en cabecera (`src/components/AppShell.tsx:53, 333-410`)**
   - El badge `"4"` y las 4 alertas son texto estático apuntando a IDs de demostración (`pre-2026-105`, `pre-2026-108`, `pre-2026-107`).
8. **Alerta IA del Dashboard con ID y texto fallback hardcodeados (`src/components/DashboardView.tsx:254-283`)**
   - Siempre se renderiza la tarjeta de alerta aunque no haya obras con desviación, y el botón `"Revisar obra"` navega de forma fija a `'pre-2026-105'`.
9. **Adjuntos y Plantillas simulados en el Editor (`src/components/BudgetEditorView.tsx:445-453, 932-973`)**
   - `Adjuntos (2)` muestra siempre dos archivos ficticios (`plano_bano_cotas.pdf`, `estado_previo_bano.jpg`) sin subida, descarga ni persistencia.
   - `Plantillas` muestra 3 plantillas estáticas cuyo botón `"Usar"` solo navega a `ai-generator` sin cargar la plantilla.
10. **Módulos secundarios incompletos (`src/components/SecondaryModules.tsx`)**
    - **Clientes (`ClientsView`):** Solo crear y listar; falta editar, eliminar, ver historial de presupuestos/obras y crear presupuesto directo desde cliente.
    - **Obras (`WorksView`):** Solo permite mover el slider de `progressPercent`; falta crear obra manualmente, convertir presupuesto aceptado en obra, editar `actualCost`, añadir partes/incidencias/certificaciones y finalizar/eliminar obra.
    - **Base de precios (`PriceBaseView`):** Solo añadir y listar; falta editar, eliminar e importar/exportar catálogo.
    - **Finanzas (`FinanceView`):** Solo tabla de lectura de `tickets`; falta gestión de facturas emitidas, registro manual de gastos/ingresos, cobros pendientes, asignación a obra y exportación contable.
    - **Calendario (`CalendarView`):** Solo lista de obras con barra de progreso; no es un calendario ni diagrama Gantt ni permite crear visitas técnicas o hitos.
    - **Configuración (`SettingsView`):** `ivaDefault` es estado local (`useState(10)`) y no se guarda; `activeCompany` se guarda en `users/{uid}` pero el selector de `AppShell.tsx:270` solo lee el array estático `COMPANIES` de `seedData.ts`.
11. **Eliminación de presupuesto deja subcolecciones huérfanas (`src/context/ObraFlowContext.tsx:720-737`)**
    - `deleteBudget` borra `/budgets/{budgetId}` pero no elimina `/budgets/{budgetId}/chapters/*` ni `/budgets/{budgetId}/items/*`.
12. **Estado terminal `'finalizado'` bloquea guardado en Firestore sin bloqueo en UI (`firestore.rules` vs `BudgetEditorView.tsx`)**
    - Las reglas de Firestore impiden editar un presupuesto en estado `'finalizado'`, pero la UI del editor permite modificarlo y lanza errores silenciosos o de consola al autoguardar.
13. **Cálculo de `dateLabel` hardcodeado al cargar de Firestore (`src/context/ObraFlowContext.tsx:321`)**
    - Al leer presupuestos de Firestore se asigna `dateLabel: '08/12/2026'` fijo en lugar de formatear `createdAt`/`updatedAt`. También en `DashboardView.tsx:103,119,122,196` y `AiGeneratorView.tsx:478,494,497` hay fechas fijas de diciembre 2026.

---

### 🟡 MEDIO (Inconsistencias técnicas, navegación y deuda de producto)

14. **Navegación sin URLs reales (`src/App.tsx:23-43`)**
    - Toda la app usa estado interno `route`; recargar la página devuelve siempre a `'landing'`, no se pueden compartir enlaces ni usar botón Atrás/Adelante del navegador.
15. **Ítems de menú lateral redundantes (`src/components/AppShell.tsx:46-91`)**
    - Varios enlaces del sidebar apuntan a la misma vista sin diferenciar pestaña/sección (`Oportunidades` → `dashboard`, `Contratos y Plantillas` → `editor`, `Planificación` → `calendar`, `Mediciones y Partes` → `works`, `Proveedores e Inventario` → `price-base`, `Facturas y Gastos` / `Rentabilidad` → `finance`).
16. **Discrepancias en `AiGeneratorView.tsx`**
    - `recordSeconds` inicia en `24` (`00:24`) antes de grabar (`L143`).
    - `totalWithVat` usa `* 1.1` fijo en la vista previa (`L175`) ignorando el `vatRate` de cada partida.
    - Método `'Subir vídeo'` (`L33, L582-589`) cambia el estado visual pero no dispara subida ni tiene soporte en backend (`ALLOWED_IMAGE_MIMES`).
    - `templatePickerOpen` (`L147, L641`) es código muerto.
    - Muestra `BATHROOM_BEFORE_URL` por defecto cuando no hay adjuntos (`L758-769`), mezclando demo con flujo real.
17. **Discrepancia de marca (`ObraPilot` vs `ObraFlow`)**
    - El prompt denomina el producto **ObraPilot**, mientras que todo el código, textos legales y metadatos usan **ObraFlow**. Requiere confirmación comercial antes de renombrar o mantener.
18. **`testConnection()` en `src/lib/firebase.ts:63-73`**
    - Ejecuta `getDocFromServer(doc(db, 'test', 'connection'))` al arrancar; con `firestore.rules` en `allow read, write: if false` por defecto, genera un rechazo de permisos innecesario en cada carga.
19. **Límite de `writeBatch` en Firestore (`src/context/ObraFlowContext.tsx:484`)**
    - Un presupuesto con >240 partidas/capítulos superaría el límite de 500 operaciones por batch si no se divide en chunks.
20. **Avatar demo en barra superior (`src/components/AppShell.tsx:320-325`)**
    - Muestra la foto de Carlos Mendoza cuando no hay usuario autenticado.

---

### 🟢 BAJO (Mejoras de calidad, accesibilidad y limpieza)

21. **Identificadores generados con `Date.now()` / `Math.random()`** (`ObraFlowContext.tsx`, `AiGeneratorView.tsx:272`) — sustituir por `crypto.randomUUID()` para evitar colisiones.
22. **Validación de formularios y accesibilidad** — añadir feedback claro de errores en formularios, `aria-label` en inputs de tablas del editor y cierre con `Escape` en modales/drawers.
23. **Verificación de nombres de modelos Gemini en `server.ts`** (`gemini-4-hydrogen`, `gemini-3.5-transcribe`) — parametrizar mediante variables de entorno con valores por defecto seguros y probados.

---

## 3. Orden de Resolución Recomendado

1. **Fase 0 — Entorno y Compilación:** Instalar dependencias, verificar `tsc --noEmit`, `eslint` y `vite build`, y limpiar `testConnection()` / `templatePickerOpen`.
2. **Fase 1 — Seguridad Backend y Datos Reales Base:** Autenticar endpoints `/api/ai/*` con Firebase ID Token + rate limiting, eliminar datos hardcodeados en Dashboard/Notificaciones/Editor, y calcular KPIs/gráficos desde datos reales.
3. **Fase 2 — Persistencia Completa en Firestore:** Añadir colecciones `tickets` (gastos), `invoices` (facturas), `companies` / configuración de empresa en `users/{uid}`, firma digital en `budgets`, limpieza de subcolecciones en `deleteBudget` y bloqueo de edición en estado `'finalizado'`.
4. **Fase 3 — Módulos Comerciales y Operativos Completos:** CRUD completo en Clientes, Obras (incluyendo conversión Presupuesto → Obra, costes reales, partes), Base de precios, Finanzas (facturas + gastos + cobros), Calendario real e integración real de Plantillas y Adjuntos.
5. **Fase 4 — Portal Público del Cliente y Exportación:** Enlace público tokenizado de presupuesto para firma del cliente sin login, y mejora de PDF/BC3/Excel.
6. **Fase 5 — SaaS Comercial (Suscripciones, Routing URL y Verificación E2E):** Enrutamiento con URLs reales, integración de planes/pagos (Stripe o arquitectura preparada con webhooks), pruebas completas y verificación de build/lint/seguridad.
