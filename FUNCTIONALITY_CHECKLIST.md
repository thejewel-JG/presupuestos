# FUNCTIONALITY_CHECKLIST.md — Checklist de Funcionalidades de ObraFlow

Leyenda: `[x]` Implementado y verificado en build | `[~]` Parcial / Requiere config externa | `[ ]` Pendiente de credenciales

## 1. Infraestructura, Seguridad y Auth
- [x] Dependencias instaladas (`esbuild@^0.28.0` compatible con `vite@8`) y `tsc --noEmit` + `vite build` pasando sin errores
- [x] Autenticación con Google (Firebase Auth)
- [x] Verificación de identidad en endpoints `/api/ai/*` (Firebase ID Token + `email_verified`)
- [x] Rate limiting por usuario en API IA (`server.ts`)
- [x] Reglas de seguridad Firestore multi-tenant por `ownerId` (`budgets`, `clients`, `works`, `priceItems`, `users`, `tickets`, `invoices`, `events`, `publicPortals`)
- [x] Enrutamiento con URLs reales por hash (`#/panel`, `#/presupuesto/:id`, `#/portal/:token`)

## 2. Landing Page y Comercialización SaaS
- [x] Diseño visual, secciones informativas, calculadora de ahorro y FAQ
- [x] Cambio de tema claro/oscuro persistente
- [ ] Integración de suscripciones y pagos (Stripe Checkout + Webhooks; pendiente claves Stripe)

## 3. Panel de Control (Dashboard)
- [x] KPIs principales calculados desde datos reales (`invoices`, `budgets`, `works`, `tickets`)
- [x] Gráfico Ingresos vs Gastos de los últimos 6 meses calculado desde datos reales
- [x] Embudo comercial y ranking de márgenes calculados desde `budgets` reales
- [x] Alerta de desviación en obra mostrada solo ante desviación real y enlazada dinámicamente
- [x] Filtro por estado y búsqueda global en tabla de presupuestos
- [x] Creación rápida de presupuesto manual
- [x] Escáner de tickets con IA (`/api/ai/scan-ticket` autenticado y persistido en Firestore `/tickets`)

## 4. Generador Inteligente de Presupuestos (IA)
- [x] Generación de capítulos y partidas con Gemini (`/api/ai/generate-budget` autenticado)
- [x] Dictado por voz con micrófono y transcripción (`/api/ai/transcribe-audio` autenticado)
- [x] Adjuntos de fotos/planos PDF reales (sin imagen demo por defecto)
- [x] Importación de archivos `.bc3` y `.csv`
- [x] Cálculo de IVA en vista previa por partida (`vatRate`)
- [x] Confirmación y apertura en el editor

## 5. Editor Profesional de Presupuestos
- [x] Edición inline de código, título, descripción, unidad, cantidad, M.O., material, P.U., IVA y opcional
- [x] Deshacer / Rehacer (Undo/Redo) y autoguardado con batch chunked en Firestore
- [x] Añadir capítulos y partidas; insertar desde Base de precios
- [x] Ocultar/mostrar costes internos y márgenes
- [x] Comparativa y aplicación de 3 calidades (Eco / Estándar / Premium)
- [x] Exportación a Excel (`.csv`) y FIEBDC-3 (`.bc3`)
- [x] Gestión real de Adjuntos y importación de partidas desde presupuestos existentes
- [x] Bloqueo de edición en estado `'finalizado'` y duplicación como borrador
- [x] Limpieza de subcolecciones (`chapters`, `items`) al eliminar presupuesto

## 6. Portal de Cliente y Firma Digital
- [x] Vista previa A4 limpia sin costes internos e impresión PDF
- [x] Firma digital con registro de nombre y fecha/hora (`clientSignedName`, `clientSignedAt`)
- [x] Enlace público tokenizado (`#/portal/:token` en `/publicPortals/{shareToken}`) sin exponer costes internos

## 7. Módulos Secundarios de Gestión
- [x] **Clientes:** Crear, editar, eliminar, notas y crear presupuesto directo para el cliente
- [x] **Mis Obras:** Crear obra, convertir presupuesto aceptado en obra, editar coste real y avance, eliminar obra
- [x] **Base de Precios:** Crear, editar y eliminar partidas
- [x] **Finanzas:** Emitir facturas (manual o desde presupuesto), cambiar estado de cobro, registrar gastos manuales, eliminar y exportar CSV para gestoría
- [x] **Calendario:** Agenda de visitas/hitos/entregas (crear, completar, eliminar) + cronograma de obras
- [x] **Configuración:** Persistencia real de empresas, empresa activa, datos fiscales e IVA por defecto en Firestore
- [x] **Notificaciones:** Calculadas dinámicamente desde desviaciones, aceptaciones y facturas pendientes
