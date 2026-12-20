# IMPLEMENTATION_PLAN.md — Plan de Transformación a SaaS Comercial

Este plan ordena la ejecución técnica conservando el diseño visual actual, la identidad corporativa y todas las funcionalidades existentes, eliminando simulaciones y datos hardcodeados.

---

## Fase 0: Verificación de Entorno y Build Base
**Objetivo:** Poder compilar, validar tipos y ejecutar el proyecto localmente sin errores.
1. Instalar dependencias (`npm install` / `bun install`) y verificar versiones compatibles (`react@19`, `vite@8`, `typescript`).
2. Ejecutar `npm run lint` (`tsc --noEmit`) y `npm run build`, corrigiendo cualquier error de tipos o importación.
3. Eliminar la llamada automática `testConnection()` en `src/lib/firebase.ts` que provoca `PERMISSION_DENIED` en el arranque.
4. Confirmar configuración de `.env` (`GEMINI_API_KEY`, `APP_URL`, modelos Gemini configurables por env).

---

## Fase 1: Seguridad de API y Eliminación de Datos Ficticios en UI
**Objetivo:** Ningún dato inventado en cuentas reales y API de IA protegida.
1. **Autenticación en `server.ts`:**
   - Validar el token Bearer de Firebase Auth en `/api/ai/*` (usando `firebase-admin` o verificación JWT de Google/Firebase) y aplicar rate limiting por usuario/IP.
   - Enviar el `Authorization: Bearer <idToken>` desde el frontend (`AiGeneratorView.tsx`, `DashboardView.tsx`).
2. **KPIs y Gráficos Reales (`DashboardView.tsx`):**
   - Calcular `Facturación mensual`, `Beneficio neto est.`, `Presupuestos (Mes)`, `Obras activas`, `Cobros pendientes`, `Gastos mes`, el gráfico `Ingresos frente a gastos` y el `Embudo` exclusivamente a partir de `budgets`, `works`, `tickets` e `invoices` reales del usuario (mostrando `0` o estado vacío limpio si la cuenta es nueva).
   - Mostrar la tarjeta de alerta IA solo cuando existan obras con `status === 'desviacion'` o desviación real > 8 %, enlazando dinámicamente a `deviationWork.budgetId` o a `works`.
3. **Notificaciones Reales (`AppShell.tsx`):**
   - Derivar las notificaciones dinámicamente de eventos reales (obras en desviación, presupuestos visualizados/aceptados, obras próximas a fecha de entrega).
4. **Fechas Dinámicas:**
   - Reemplazar `'08/12/2026'`, `'23/12/2026'` y `'Diciembre 2026'` por formateo real de fecha actual y `createdAt`/`updatedAt` de Firestore.

---

## Fase 2: Persistencia Completa y Modelo de Datos en Firestore
**Objetivo:** Cero formularios que no guardan; todo dato empresarial persistido con reglas de seguridad estrictas.
1. **Actualizar `firestore.rules` y `firebase-blueprint.json`:**
   - Añadir colecciones protegidas por `ownerId`:
     - `/tickets/{ticketId}` (gastos y albaranes escaneados o manuales, vinculados opcionalmente a `workId` / `workCode`).
     - `/invoices/{invoiceId}` (facturas emitidas, estado de cobro, vencimiento, IVA/IRPF).
     - `/events/{eventId}` (visitas técnicas, hitos de obra y citas de calendario).
   - Ampliar `/users/{userId}` para persistir configuración fiscal (`defaultVatRate`, `companies[]`, `activeCompany`, `subscriptionPlan`, `subscriptionStatus`, `nif`, `address`, `phone`, `logoUrl`).
   - Ampliar `/budgets/{budgetId}` con campos de firma del cliente (`clientSignedName`, `clientSignedAt`, `shareToken`) y adjuntos (`attachments[]`).
2. **Completar `ObraFlowContext.tsx`:**
   - Cargar y guardar `tickets`, `invoices`, `events` y configuración de empresa en Firestore.
   - Implementar CRUD completo: `updateClient`, `deleteClient`, `updateWorkProject`, `deleteWorkProject`, `convertBudgetToWork`, `updatePriceCatalogItem`, `deletePriceCatalogItem`, `deleteExpenseTicket`, `addInvoice`, `updateInvoiceStatus`, `addCalendarEvent`, `deleteCalendarEvent`.
   - En `deleteBudget`: borrar también en batch las subcolecciones `chapters` e `items`.
   - En `persistBudgetTreeToFirestore`: dividir commits en chunks de máximo 450 operaciones para no superar el límite de 500 de Firestore, y preservar `status` correctamente.
   - Respetar el estado terminal `'finalizado'` en la UI de `BudgetEditorView.tsx` (modo solo lectura + opción de duplicar como nueva versión).

---

## Fase 3: Completar Módulos Funcionales y Flujo IA
**Objetivo:** Eliminar botones decorativos y completar todos los flujos operativos.
1. **Generador IA (`AiGeneratorView.tsx`):**
   - Corregir cálculo de IVA en vista previa sumando por partida (`vatRate`).
   - Iniciar `recordSeconds` en `0`.
   - Quitar imagen demo por defecto cuando no hay adjuntos reales (mostrar estado vacío de subida).
   - Resolver método `'Subir vídeo'` (aceptar vídeo corto o informar claramente el soporte multimedia) y eliminar `templatePickerOpen` muerto.
   - Permitir cargar plantillas reales desde el catálogo/presupuestos existentes.
2. **Editor de Presupuestos (`BudgetEditorView.tsx`):**
   - Conectar `Adjuntos` a estado real del presupuesto (subida/listado/eliminación).
   - Conectar `Plantillas` para aplicar o crear presupuesto desde plantilla real.
   - Bloquear edición si `status === 'finalizado'` y ofrecer botón `"Duplicar versión"`.
3. **Módulos Secundarios (`SecondaryModules.tsx`):**
   - **Clientes:** Edición, eliminación, notas y botón `"Crear presupuesto"` pre-rellenado.
   - **Obras:** Creación manual, conversión desde presupuesto aceptado, edición de costes reales, registro de notas/desviaciones y cambio de estado.
   - **Base de precios:** Edición, eliminación y búsqueda avanzada.
   - **Finanzas:** Emisión de facturas desde presupuestos/obras, registro manual de gastos/tickets, marcado de facturas como cobradas (calculando `Cobros pendientes` reales) y exportación CSV para gestoría.
   - **Calendario:** Vista de calendario mensual + hitos de obras + creación/eliminación de visitas técnicas y citas.
   - **Configuración:** Persistencia real de `companies`, `activeCompany`, `defaultVatRate`, datos fiscales de la empresa y estado del plan.

---

## Fase 4: Portal Público de Cliente y Enrutamiento Real
**Objetivo:** Que un cliente externo real pueda abrir su presupuesto mediante enlace y firmarlo.
1. Implementar enrutamiento sincronizado con `window.location` / hash o History API para soportar `/`, `/app/...` y `/portal/:budgetId/:token`.
2. Crear vista pública del Portal de Cliente (y endpoint/regla segura para lectura controlada o vía backend Express + Firebase Admin) donde el cliente vea el presupuesto sin costes internos, descargue/imprima A4 y firme digitalmente guardando nombre/NIF y timestamp.
3. Conectar los enlaces redundantes del sidebar (`AppShell.tsx`) a pestañas o secciones reales dentro de cada módulo.

---

## Fase 5: Preparación Comercial SaaS (Suscripciones y Verificación Final)
**Objetivo:** Producto listo para vender mediante suscripciones.
1. Implementar flujo de selección de plan desde `LandingPage.tsx` y `SettingsView` hacia pasarela de pagos (Stripe Checkout + Webhook cuando el usuario aporte claves, con arquitectura de planes y límites operativa).
2. Ejecutar suite de verificación:
   - `npm run lint` (`tsc --noEmit`) sin errores.
   - `npm run build` sin errores.
   - Pruebas manuales/automatizadas de todos los flujos CRUD, IA, exportación CSV/BC3/PDF, modo oscuro, responsive y reglas de seguridad.
3. Actualizar `IMPLEMENTATION_STATUS.md` y `FUNCTIONALITY_CHECKLIST.md` con evidencia real de pruebas.
