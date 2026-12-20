import crypto from 'crypto';
import { Router, type Response } from 'express';
import type { RowDataPacket } from 'mysql2';
import { ensureSchema, getPool, isMysqlConfigured } from './db.ts';
import {
  hashPassword,
  requireAuth,
  signAuthToken,
  verifyPassword,
  type AuthedRequest,
} from './auth.ts';

function genId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
}

function formatDateEs(d: Date = new Date()): string {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()}`;
}

function requireDb(res: Response): boolean {
  if (!isMysqlConfigured()) {
    res.status(503).json({
      error:
        'Base de datos MySQL no configurada en el servidor (faltan MYSQL_HOST, MYSQL_DATABASE, MYSQL_USER, MYSQL_PASSWORD).',
    });
    return false;
  }
  return true;
}

export function createApiRouter(): Router {
  const router = Router();

  router.use(async (_req, res, next) => {
    if (!requireDb(res)) return;
    try {
      await ensureSchema();
      next();
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Error conectando con MySQL.',
      });
    }
  });

  // --- AUTH ---
  router.post('/auth/register', async (req, res) => {
    try {
      const { email, password, displayName, companyName } = req.body as {
        email?: string;
        password?: string;
        displayName?: string;
        companyName?: string;
      };
      const cleanEmail = (email || '').trim().toLowerCase();
      const cleanName = (displayName || '').trim();
      const cleanPass = password || '';
      if (!cleanEmail.includes('@') || cleanEmail.length < 5) {
        res.status(400).json({ error: 'Introduce un correo electrónico válido.' });
        return;
      }
      if (cleanPass.length < 6) {
        res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
        return;
      }
      if (!cleanName) {
        res.status(400).json({ error: 'Introduce tu nombre.' });
        return;
      }

      const db = getPool();
      const [existing] = await db.query<RowDataPacket[]>(
        'SELECT id FROM users WHERE email = ? LIMIT 1',
        [cleanEmail]
      );
      if (existing.length > 0) {
        res.status(409).json({ error: 'Ya existe una cuenta con ese correo.' });
        return;
      }

      const uid = genId('usr');
      const comp = (companyName || `Empresa de ${cleanName}`).trim().slice(0, 120);
      const passHash = hashPassword(cleanPass);

      await db.query(
        `INSERT INTO users (id, display_name, email, password_hash, company_name, active_company, companies_json)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [uid, cleanName.slice(0, 100), cleanEmail.slice(0, 160), passHash, comp, comp, JSON.stringify([comp])]
      );

      const token = signAuthToken({ uid, email: cleanEmail, displayName: cleanName });
      res.status(201).json({
        token,
        user: { uid, email: cleanEmail, displayName: cleanName },
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Error al registrar usuario.',
      });
    }
  });

  router.post('/auth/login', async (req, res) => {
    try {
      const { email, password } = req.body as { email?: string; password?: string };
      const cleanEmail = (email || '').trim().toLowerCase();
      const db = getPool();
      const [rows] = await db.query<RowDataPacket[]>(
        'SELECT id, email, display_name, password_hash FROM users WHERE email = ? LIMIT 1',
        [cleanEmail]
      );
      if (rows.length === 0 || !verifyPassword(password || '', String(rows[0].password_hash))) {
        res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
        return;
      }
      const u = rows[0];
      const token = signAuthToken({
        uid: String(u.id),
        email: String(u.email),
        displayName: String(u.display_name),
      });
      res.json({
        token,
        user: {
          uid: String(u.id),
          email: String(u.email),
          displayName: String(u.display_name),
        },
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Error al iniciar sesión.',
      });
    }
  });

  router.get('/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: req.authUser });
  });

  // --- WORKSPACE SNAPSHOT ---
  router.get('/workspace', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const uid = req.authUser!.uid;
      const db = getPool();

      const [[userRows], [budgetRows], [chapterRows], [itemRows], [clientRows], [workRows], [priceRows], [ticketRows], [invoiceRows], [eventRows]] =
        await Promise.all([
          db.query<RowDataPacket[]>('SELECT * FROM users WHERE id = ? LIMIT 1', [uid]),
          db.query<RowDataPacket[]>('SELECT * FROM budgets WHERE owner_id = ? ORDER BY created_at DESC LIMIT 100', [uid]),
          db.query<RowDataPacket[]>('SELECT * FROM budget_chapters WHERE owner_id = ? ORDER BY sort_order ASC', [uid]),
          db.query<RowDataPacket[]>('SELECT * FROM budget_items WHERE owner_id = ? ORDER BY sort_order ASC', [uid]),
          db.query<RowDataPacket[]>('SELECT * FROM clients WHERE owner_id = ? ORDER BY created_at DESC', [uid]),
          db.query<RowDataPacket[]>('SELECT * FROM works WHERE owner_id = ? ORDER BY created_at DESC', [uid]),
          db.query<RowDataPacket[]>('SELECT * FROM price_items WHERE owner_id = ? ORDER BY created_at DESC', [uid]),
          db.query<RowDataPacket[]>('SELECT * FROM tickets WHERE owner_id = ? ORDER BY created_at DESC', [uid]),
          db.query<RowDataPacket[]>('SELECT * FROM invoices WHERE owner_id = ? ORDER BY created_at DESC', [uid]),
          db.query<RowDataPacket[]>('SELECT * FROM calendar_events WHERE owner_id = ? ORDER BY date ASC', [uid]),
        ]);

      const u = userRows[0];
      const settings = u
        ? {
            companies:
              typeof u.companies_json === 'string'
                ? JSON.parse(u.companies_json)
                : u.companies_json || [u.active_company],
            activeCompany: String(u.active_company),
            defaultVatRate: Number(u.default_vat_rate ?? 10),
            nif: String(u.nif || ''),
            address: String(u.address || ''),
            phone: String(u.phone || ''),
            subscriptionPlan: String(u.subscription_plan || 'Plan Profesional'),
            subscriptionStatus: String(u.subscription_status || 'activo'),
          }
        : null;

      const chaptersByBudget = new Map<string, unknown[]>();
      for (const c of chapterRows) {
        const list = chaptersByBudget.get(String(c.budget_id)) || [];
        list.push({
          id: c.id,
          budgetId: c.budget_id,
          ownerId: c.owner_id,
          code: c.code,
          name: c.name,
          sortOrder: Number(c.sort_order),
        });
        chaptersByBudget.set(String(c.budget_id), list);
      }

      const itemsByBudget = new Map<string, unknown[]>();
      for (const it of itemRows) {
        const list = itemsByBudget.get(String(it.budget_id)) || [];
        list.push({
          id: it.id,
          budgetId: it.budget_id,
          ownerId: it.owner_id,
          chapterId: it.chapter_id,
          code: it.code,
          title: it.title,
          description: it.description,
          unit: it.unit,
          quantity: Number(it.quantity),
          laborCost: Number(it.labor_cost),
          materialCost: Number(it.material_cost),
          unitPrice: Number(it.unit_price),
          vatRate: Number(it.vat_rate),
          isOptional: Boolean(it.is_optional),
          isAiEstimate: Boolean(it.is_ai_estimate),
          sortOrder: Number(it.sort_order),
        });
        itemsByBudget.set(String(it.budget_id), list);
      }

      const budgets = budgetRows.map((b) => ({
        id: b.id,
        ownerId: b.owner_id,
        code: b.code,
        title: b.title,
        clientName: b.client_name,
        clientAddress: b.client_address,
        clientPhone: b.client_phone,
        validityDate: b.validity_date,
        status: b.status,
        qualityTier: b.quality_tier,
        ivaRate: Number(b.iva_rate),
        indirectRate: Number(b.indirect_rate),
        transportCost: Number(b.transport_cost),
        subcontractCost: Number(b.subcontract_cost),
        totalLabor: Number(b.total_labor),
        totalMaterial: Number(b.total_material),
        totalCost: Number(b.total_cost),
        subtotal: Number(b.subtotal),
        totalWithVat: Number(b.total_with_vat),
        marginPercent: Number(b.margin_percent),
        aiGenerated: Boolean(b.ai_generated),
        aiSourceMethod: b.ai_source_method,
        aiPrompt: b.ai_prompt,
        versionLabel: b.version_label,
        companyName: b.company_name,
        notes: b.notes,
        dateLabel: b.date_label || formatDateEs(new Date(b.created_at)),
        createdAtIso: b.created_at ? new Date(b.created_at).toISOString() : undefined,
        clientSignedName: b.client_signed_name || undefined,
        clientSignedAt: b.client_signed_at || undefined,
        shareToken: b.share_token || undefined,
        attachments:
          typeof b.attachments_json === 'string'
            ? JSON.parse(b.attachments_json)
            : b.attachments_json || [],
        chapters: chaptersByBudget.get(String(b.id)) || [],
        items: itemsByBudget.get(String(b.id)) || [],
      }));

      res.json({
        settings,
        budgets,
        clients: clientRows.map((c) => ({
          id: c.id,
          ownerId: c.owner_id,
          name: c.name,
          email: c.email,
          phone: c.phone,
          address: c.address,
          nif: c.nif,
          notes: c.notes,
        })),
        works: workRows.map((w) => ({
          id: w.id,
          ownerId: w.owner_id,
          budgetId: w.budget_id,
          code: w.code,
          title: w.title,
          clientName: w.client_name,
          address: w.address,
          status: w.status,
          progressPercent: Number(w.progress_percent),
          plannedCost: Number(w.planned_cost),
          actualCost: Number(w.actual_cost),
          quotedTotal: Number(w.quoted_total),
          startDate: w.start_date,
          dueDate: w.due_date,
          alertNote: w.alert_note,
        })),
        priceCatalog: priceRows.map((p) => ({
          id: p.id,
          ownerId: p.owner_id,
          code: p.code,
          chapterName: p.chapter_name,
          title: p.title,
          description: p.description,
          unit: p.unit,
          laborCost: Number(p.labor_cost),
          materialCost: Number(p.material_cost),
          unitPrice: Number(p.unit_price),
          vatRate: Number(p.vat_rate),
        })),
        tickets: ticketRows.map((t) => ({
          id: t.id,
          ownerId: t.owner_id,
          supplier: t.supplier,
          date: t.date,
          concept: t.concept,
          category: t.category,
          totalAmount: Number(t.total_amount),
          vatAmount: Number(t.vat_amount),
          workId: t.work_id || undefined,
          workCode: t.work_code || undefined,
        })),
        invoices: invoiceRows.map((i) => ({
          id: i.id,
          ownerId: i.owner_id,
          code: i.code,
          budgetId: i.budget_id || undefined,
          workId: i.work_id || undefined,
          clientName: i.client_name,
          clientNif: i.client_nif,
          issueDate: i.issue_date,
          dueDate: i.due_date,
          subtotal: Number(i.subtotal),
          vatAmount: Number(i.vat_amount),
          totalWithVat: Number(i.total_with_vat),
          status: i.status,
          notes: i.notes,
        })),
        events: eventRows.map((e) => ({
          id: e.id,
          ownerId: e.owner_id,
          title: e.title,
          date: e.date,
          time: e.time,
          type: e.type,
          workId: e.work_id || undefined,
          clientName: e.client_name || undefined,
          address: e.address || undefined,
          notes: e.notes || undefined,
          completed: Boolean(e.completed),
        })),
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Error cargando el espacio de trabajo.',
      });
    }
  });

  // --- USER SETTINGS ---
  router.put('/settings', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const uid = req.authUser!.uid;
      const body = req.body as {
        activeCompany?: string;
        companies?: string[];
        defaultVatRate?: number;
        nif?: string;
        address?: string;
        phone?: string;
      };
      const db = getPool();
      await db.query(
        `UPDATE users SET
           active_company = ?,
           company_name = ?,
           companies_json = ?,
           default_vat_rate = ?,
           nif = ?,
           address = ?,
           phone = ?
         WHERE id = ?`,
        [
          (body.activeCompany || 'Mi empresa').slice(0, 120),
          (body.activeCompany || 'Mi empresa').slice(0, 120),
          JSON.stringify((body.companies || []).slice(0, 20)),
          Number(body.defaultVatRate ?? 10),
          (body.nif || '').slice(0, 32),
          (body.address || '').slice(0, 240),
          (body.phone || '').slice(0, 40),
          uid,
        ]
      );
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error guardando ajustes.' });
    }
  });

  // --- BUDGETS ---
  router.put('/budgets/:id', requireAuth, async (req: AuthedRequest, res) => {
    const conn = await getPool().getConnection();
    try {
      const uid = req.authUser!.uid;
      const budgetId = String(req.params.id);
      const b = req.body as Record<string, unknown> & {
        chapters?: Array<Record<string, unknown>>;
        items?: Array<Record<string, unknown>>;
      };

      const [existing] = await conn.query<RowDataPacket[]>(
        'SELECT status FROM budgets WHERE id = ? AND owner_id = ? LIMIT 1',
        [budgetId, uid]
      );
      if (existing.length > 0 && existing[0].status === 'finalizado') {
        res.status(403).json({ error: 'Presupuesto finalizado: no se puede modificar.' });
        return;
      }

      await conn.beginTransaction();
      await conn.query(
        `INSERT INTO budgets (
           id, owner_id, code, title, client_name, client_address, client_phone,
           validity_date, status, quality_tier, iva_rate, indirect_rate,
           transport_cost, subcontract_cost, total_labor, total_material, total_cost,
           subtotal, total_with_vat, margin_percent, ai_generated, ai_source_method,
           ai_prompt, version_label, company_name, notes, date_label,
           client_signed_name, client_signed_at, share_token, attachments_json
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           title = VALUES(title),
           client_name = VALUES(client_name),
           client_address = VALUES(client_address),
           client_phone = VALUES(client_phone),
           validity_date = VALUES(validity_date),
           status = VALUES(status),
           quality_tier = VALUES(quality_tier),
           iva_rate = VALUES(iva_rate),
           indirect_rate = VALUES(indirect_rate),
           transport_cost = VALUES(transport_cost),
           subcontract_cost = VALUES(subcontract_cost),
           total_labor = VALUES(total_labor),
           total_material = VALUES(total_material),
           total_cost = VALUES(total_cost),
           subtotal = VALUES(subtotal),
           total_with_vat = VALUES(total_with_vat),
           margin_percent = VALUES(margin_percent),
           version_label = VALUES(version_label),
           company_name = VALUES(company_name),
           notes = VALUES(notes),
           client_signed_name = VALUES(client_signed_name),
           client_signed_at = VALUES(client_signed_at),
           share_token = VALUES(share_token),
           attachments_json = VALUES(attachments_json)`,
        [
          budgetId,
          uid,
          String(b.code || '').slice(0, 32),
          String(b.title || '').slice(0, 180),
          String(b.clientName || '').slice(0, 120),
          String(b.clientAddress || '').slice(0, 240),
          String(b.clientPhone || '').slice(0, 40),
          String(b.validityDate || '').slice(0, 32),
          String(b.status || 'borrador'),
          String(b.qualityTier || 'estandar'),
          Number(b.ivaRate ?? 10),
          Number(b.indirectRate ?? 5),
          Number(b.transportCost ?? 0),
          Number(b.subcontractCost ?? 0),
          Number(b.totalLabor ?? 0),
          Number(b.totalMaterial ?? 0),
          Number(b.totalCost ?? 0),
          Number(b.subtotal ?? 0),
          Number(b.totalWithVat ?? 0),
          Number(b.marginPercent ?? 0),
          b.aiGenerated ? 1 : 0,
          String(b.aiSourceMethod || 'Manual').slice(0, 40),
          String(b.aiPrompt || '').slice(0, 4000),
          String(b.versionLabel || 'v1.0').slice(0, 32),
          String(b.companyName || '').slice(0, 120),
          String(b.notes || '').slice(0, 2000),
          String(b.dateLabel || formatDateEs()).slice(0, 32),
          b.clientSignedName ? String(b.clientSignedName).slice(0, 120) : null,
          b.clientSignedAt ? String(b.clientSignedAt).slice(0, 64) : null,
          b.shareToken ? String(b.shareToken).slice(0, 64) : null,
          JSON.stringify(Array.isArray(b.attachments) ? b.attachments.slice(0, 10) : []),
        ]
      );

      await conn.query('DELETE FROM budget_items WHERE budget_id = ? AND owner_id = ?', [budgetId, uid]);
      await conn.query('DELETE FROM budget_chapters WHERE budget_id = ? AND owner_id = ?', [budgetId, uid]);

      if (Array.isArray(b.chapters)) {
        for (const ch of b.chapters) {
          await conn.query(
            `INSERT INTO budget_chapters (id, budget_id, owner_id, code, name, sort_order)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
              String(ch.id),
              budgetId,
              uid,
              String(ch.code || '01').slice(0, 16),
              String(ch.name || 'General').slice(0, 120),
              Number(ch.sortOrder ?? 0),
            ]
          );
        }
      }

      if (Array.isArray(b.items)) {
        for (const it of b.items) {
          await conn.query(
            `INSERT INTO budget_items (
               id, budget_id, owner_id, chapter_id, code, title, description,
               unit, quantity, labor_cost, material_cost, unit_price, vat_rate,
               is_optional, is_ai_estimate, sort_order
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              String(it.id),
              budgetId,
              uid,
              String(it.chapterId || ''),
              String(it.code || '').slice(0, 24),
              String(it.title || '').slice(0, 180),
              String(it.description || '').slice(0, 600),
              String(it.unit || 'ud').slice(0, 16),
              Number(it.quantity ?? 0),
              Number(it.laborCost ?? 0),
              Number(it.materialCost ?? 0),
              Number(it.unitPrice ?? 0),
              Number(it.vatRate ?? 10),
              it.isOptional ? 1 : 0,
              it.isAiEstimate ? 1 : 0,
              Number(it.sortOrder ?? 0),
            ]
          );
        }
      }

      await conn.commit();
      res.json({ ok: true });
    } catch (err) {
      await conn.rollback();
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error guardando presupuesto.' });
    } finally {
      conn.release();
    }
  });

  router.patch('/budgets/:id/status', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const uid = req.authUser!.uid;
      const { status, clientSignedName, clientSignedAt } = req.body as {
        status: string;
        clientSignedName?: string;
        clientSignedAt?: string;
      };
      await getPool().query(
        `UPDATE budgets SET status = ?,
           client_signed_name = COALESCE(?, client_signed_name),
           client_signed_at = COALESCE(?, client_signed_at)
         WHERE id = ? AND owner_id = ?`,
        [status, clientSignedName || null, clientSignedAt || null, req.params.id, uid]
      );
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error actualizando estado.' });
    }
  });

  router.post('/budgets/:id/publish-portal', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const uid = req.authUser!.uid;
      const budgetId = String(req.params.id);
      const db = getPool();
      const [rows] = await db.query<RowDataPacket[]>(
        'SELECT share_token, status FROM budgets WHERE id = ? AND owner_id = ? LIMIT 1',
        [budgetId, uid]
      );
      if (rows.length === 0) {
        res.status(404).json({ error: 'Presupuesto no encontrado.' });
        return;
      }
      const token = rows[0].share_token ? String(rows[0].share_token) : genId('portal');
      const nextStatus = rows[0].status === 'borrador' ? 'enviado' : String(rows[0].status);
      await db.query(
        'UPDATE budgets SET share_token = ?, status = ? WHERE id = ? AND owner_id = ?',
        [token, nextStatus, budgetId, uid]
      );
      res.json({ shareToken: token });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error publicando portal.' });
    }
  });

  router.delete('/budgets/:id', requireAuth, async (req: AuthedRequest, res) => {
    try {
      await getPool().query('DELETE FROM budgets WHERE id = ? AND owner_id = ?', [
        req.params.id,
        req.authUser!.uid,
      ]);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error eliminando presupuesto.' });
    }
  });

  // --- PUBLIC CLIENT PORTAL (No auth required, keyed by shareToken, NO internal costs) ---
  router.get('/portal/:token', async (req, res) => {
    try {
      const db = getPool();
      const [rows] = await db.query<RowDataPacket[]>(
        'SELECT * FROM budgets WHERE share_token = ? LIMIT 1',
        [req.params.token]
      );
      if (rows.length === 0) {
        res.status(404).json({ error: 'Enlace de presupuesto no encontrado o caducado.' });
        return;
      }
      const b = rows[0];
      const [chRows] = await db.query<RowDataPacket[]>(
        'SELECT id, code, name, sort_order FROM budget_chapters WHERE budget_id = ? ORDER BY sort_order ASC',
        [b.id]
      );
      const [itRows] = await db.query<RowDataPacket[]>(
        'SELECT id, chapter_id, code, title, description, unit, quantity, unit_price, vat_rate, is_optional FROM budget_items WHERE budget_id = ? ORDER BY sort_order ASC',
        [b.id]
      );
      res.json({
        budgetId: b.id,
        code: b.code,
        title: b.title,
        companyName: b.company_name,
        clientName: b.client_name,
        clientAddress: b.client_address,
        clientPhone: b.client_phone,
        dateLabel: b.date_label,
        validityDate: b.validity_date,
        qualityTier: b.quality_tier,
        ivaRate: Number(b.iva_rate),
        notes: b.notes,
        status: b.status,
        subtotal: Number(b.subtotal),
        vatAmount: Number((Number(b.total_with_vat) - Number(b.subtotal)).toFixed(2)),
        totalWithVat: Number(b.total_with_vat),
        clientSignedName: b.client_signed_name || undefined,
        clientSignedAt: b.client_signed_at || undefined,
        chapters: chRows.map((c) => ({
          id: c.id,
          code: c.code,
          name: c.name,
          sortOrder: Number(c.sort_order),
        })),
        items: itRows.map((it) => ({
          id: it.id,
          chapterId: it.chapter_id,
          code: it.code,
          title: it.title,
          description: it.description,
          unit: it.unit,
          quantity: Number(it.quantity),
          unitPrice: Number(it.unit_price),
          vatRate: Number(it.vat_rate),
          isOptional: Boolean(it.is_optional),
        })),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error cargando portal.' });
    }
  });

  router.post('/portal/:token/accept', async (req, res) => {
    try {
      const signedName = String((req.body as { signedName?: string }).signedName || '').trim();
      if (signedName.length < 2) {
        res.status(400).json({ error: 'Introduce tu nombre completo o DNI para firmar.' });
        return;
      }
      const db = getPool();
      const [rows] = await db.query<RowDataPacket[]>(
        'SELECT id, status FROM budgets WHERE share_token = ? LIMIT 1',
        [req.params.token]
      );
      if (rows.length === 0) {
        res.status(404).json({ error: 'Presupuesto no encontrado.' });
        return;
      }
      if (rows[0].status === 'aceptado' || rows[0].status === 'finalizado') {
        res.status(409).json({ error: 'Este presupuesto ya ha sido aceptado.' });
        return;
      }
      const signedAt = new Date().toISOString();
      await db.query(
        'UPDATE budgets SET status = ?, client_signed_name = ?, client_signed_at = ? WHERE id = ?',
        ['aceptado', signedName.slice(0, 120), signedAt, rows[0].id]
      );
      res.json({ ok: true, clientSignedName: signedName, clientSignedAt: signedAt });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error registrando firma.' });
    }
  });

  // --- CLIENTS ---
  router.put('/clients/:id', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const uid = req.authUser!.uid;
      const c = req.body as Record<string, string>;
      await getPool().query(
        `INSERT INTO clients (id, owner_id, name, email, phone, address, nif, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           name = VALUES(name), email = VALUES(email), phone = VALUES(phone),
           address = VALUES(address), nif = VALUES(nif), notes = VALUES(notes)`,
        [
          req.params.id,
          uid,
          (c.name || '').slice(0, 120),
          (c.email || '').slice(0, 160),
          (c.phone || '').slice(0, 40),
          (c.address || '').slice(0, 240),
          (c.nif || '').slice(0, 32),
          (c.notes || '').slice(0, 1000),
        ]
      );
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error guardando cliente.' });
    }
  });

  router.delete('/clients/:id', requireAuth, async (req: AuthedRequest, res) => {
    try {
      await getPool().query('DELETE FROM clients WHERE id = ? AND owner_id = ?', [
        req.params.id,
        req.authUser!.uid,
      ]);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error eliminando cliente.' });
    }
  });

  // --- WORKS ---
  router.put('/works/:id', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const uid = req.authUser!.uid;
      const w = req.body as Record<string, unknown>;
      await getPool().query(
        `INSERT INTO works (
           id, owner_id, budget_id, code, title, client_name, address,
           status, progress_percent, planned_cost, actual_cost, quoted_total,
           start_date, due_date, alert_note
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           title = VALUES(title), client_name = VALUES(client_name), address = VALUES(address),
           status = VALUES(status), progress_percent = VALUES(progress_percent),
           planned_cost = VALUES(planned_cost), actual_cost = VALUES(actual_cost),
           quoted_total = VALUES(quoted_total), start_date = VALUES(start_date),
           due_date = VALUES(due_date), alert_note = VALUES(alert_note)`,
        [
          req.params.id,
          uid,
          String(w.budgetId || '').slice(0, 64),
          String(w.code || '').slice(0, 32),
          String(w.title || '').slice(0, 180),
          String(w.clientName || '').slice(0, 120),
          String(w.address || '').slice(0, 240),
          String(w.status || 'en_curso'),
          Number(w.progressPercent ?? 0),
          Number(w.plannedCost ?? 0),
          Number(w.actualCost ?? 0),
          Number(w.quotedTotal ?? 0),
          String(w.startDate || '').slice(0, 32),
          String(w.dueDate || '').slice(0, 32),
          String(w.alertNote || '').slice(0, 400),
        ]
      );
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error guardando obra.' });
    }
  });

  router.delete('/works/:id', requireAuth, async (req: AuthedRequest, res) => {
    try {
      await getPool().query('DELETE FROM works WHERE id = ? AND owner_id = ?', [
        req.params.id,
        req.authUser!.uid,
      ]);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error eliminando obra.' });
    }
  });

  // --- PRICE CATALOG ---
  router.put('/price-items/:id', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const uid = req.authUser!.uid;
      const p = req.body as Record<string, unknown>;
      await getPool().query(
        `INSERT INTO price_items (
           id, owner_id, code, chapter_name, title, description, unit,
           labor_cost, material_cost, unit_price, vat_rate
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           code = VALUES(code), chapter_name = VALUES(chapter_name), title = VALUES(title),
           description = VALUES(description), unit = VALUES(unit),
           labor_cost = VALUES(labor_cost), material_cost = VALUES(material_cost),
           unit_price = VALUES(unit_price), vat_rate = VALUES(vat_rate)`,
        [
          req.params.id,
          uid,
          String(p.code || '').slice(0, 24),
          String(p.chapterName || '').slice(0, 120),
          String(p.title || '').slice(0, 180),
          String(p.description || '').slice(0, 600),
          String(p.unit || 'ud').slice(0, 16),
          Number(p.laborCost ?? 0),
          Number(p.materialCost ?? 0),
          Number(p.unitPrice ?? 0),
          Number(p.vatRate ?? 10),
        ]
      );
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error guardando partida.' });
    }
  });

  router.delete('/price-items/:id', requireAuth, async (req: AuthedRequest, res) => {
    try {
      await getPool().query('DELETE FROM price_items WHERE id = ? AND owner_id = ?', [
        req.params.id,
        req.authUser!.uid,
      ]);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error eliminando partida.' });
    }
  });

  // --- TICKETS ---
  router.put('/tickets/:id', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const uid = req.authUser!.uid;
      const t = req.body as Record<string, unknown>;
      await getPool().query(
        `INSERT INTO tickets (
           id, owner_id, supplier, date, concept, category, total_amount, vat_amount, work_id, work_code
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           supplier = VALUES(supplier), date = VALUES(date), concept = VALUES(concept),
           category = VALUES(category), total_amount = VALUES(total_amount), vat_amount = VALUES(vat_amount)`,
        [
          req.params.id,
          uid,
          String(t.supplier || '').slice(0, 160),
          String(t.date || '').slice(0, 32),
          String(t.concept || '').slice(0, 400),
          String(t.category || 'Materiales').slice(0, 80),
          Number(t.totalAmount ?? 0),
          Number(t.vatAmount ?? 0),
          t.workId ? String(t.workId).slice(0, 64) : null,
          t.workCode ? String(t.workCode).slice(0, 32) : null,
        ]
      );
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error guardando ticket.' });
    }
  });

  router.delete('/tickets/:id', requireAuth, async (req: AuthedRequest, res) => {
    try {
      await getPool().query('DELETE FROM tickets WHERE id = ? AND owner_id = ?', [
        req.params.id,
        req.authUser!.uid,
      ]);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error eliminando ticket.' });
    }
  });

  // --- INVOICES ---
  router.put('/invoices/:id', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const uid = req.authUser!.uid;
      const inv = req.body as Record<string, unknown>;
      await getPool().query(
        `INSERT INTO invoices (
           id, owner_id, code, budget_id, work_id, client_name, client_nif,
           issue_date, due_date, subtotal, vat_amount, total_with_vat, status, notes
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           status = VALUES(status), notes = VALUES(notes), due_date = VALUES(due_date)`,
        [
          req.params.id,
          uid,
          String(inv.code || '').slice(0, 32),
          inv.budgetId ? String(inv.budgetId).slice(0, 64) : null,
          inv.workId ? String(inv.workId).slice(0, 64) : null,
          String(inv.clientName || '').slice(0, 120),
          String(inv.clientNif || '').slice(0, 32),
          String(inv.issueDate || '').slice(0, 32),
          String(inv.dueDate || '').slice(0, 32),
          Number(inv.subtotal ?? 0),
          Number(inv.vatAmount ?? 0),
          Number(inv.totalWithVat ?? 0),
          String(inv.status || 'pendiente'),
          String(inv.notes || '').slice(0, 1000),
        ]
      );
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error guardando factura.' });
    }
  });

  router.delete('/invoices/:id', requireAuth, async (req: AuthedRequest, res) => {
    try {
      await getPool().query('DELETE FROM invoices WHERE id = ? AND owner_id = ?', [
        req.params.id,
        req.authUser!.uid,
      ]);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error eliminando factura.' });
    }
  });

  // --- CALENDAR EVENTS ---
  router.put('/events/:id', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const uid = req.authUser!.uid;
      const ev = req.body as Record<string, unknown>;
      await getPool().query(
        `INSERT INTO calendar_events (
           id, owner_id, title, date, time, type, work_id, client_name, address, notes, completed
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           title = VALUES(title), date = VALUES(date), time = VALUES(time),
           type = VALUES(type), completed = VALUES(completed)`,
        [
          req.params.id,
          uid,
          String(ev.title || '').slice(0, 180),
          String(ev.date || '').slice(0, 32),
          String(ev.time || '10:00').slice(0, 16),
          String(ev.type || 'visita'),
          ev.workId ? String(ev.workId).slice(0, 64) : null,
          ev.clientName ? String(ev.clientName).slice(0, 120) : null,
          ev.address ? String(ev.address).slice(0, 240) : null,
          ev.notes ? String(ev.notes).slice(0, 1000) : null,
          ev.completed ? 1 : 0,
        ]
      );
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error guardando cita.' });
    }
  });

  router.delete('/events/:id', requireAuth, async (req: AuthedRequest, res) => {
    try {
      await getPool().query('DELETE FROM calendar_events WHERE id = ? AND owner_id = ?', [
        req.params.id,
        req.authUser!.uid,
      ]);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error eliminando cita.' });
    }
  });

  return router;
}
