// API client. Reads the JWT from secure storage and attaches it to every call.
import { storage } from "@/src/utils/storage";

// URL base del backend.
// - Anteprima Emergent: EXPO_PUBLIC_BACKEND_URL è impostata (.env) → la usa.
// - Produzione web (Vercel): se la variabile è vuota, malformata (es. link
//   Markdown "[url](url)"), o punta per errore al dominio frontend (*.vercel.app),
//   si forza/pulisce verso il backend su Render per evitare "Errore di rete",
//   404 o "URL is not valid" causati da valori non puliti.
const RENDER_BACKEND = "https://rodomisto-backend.onrender.com";

// Estrae un URL http(s) pulito da una stringa che potrebbe contenere spazi,
// un link Markdown [testo](https://...), apici o slash finali.
function cleanUrl(raw: string): string {
  let s = (raw || "").trim();
  const md = s.match(/\((https?:\/\/[^)]+)\)/); // [testo](https://...)
  if (md) s = md[1];
  const m = s.match(/https?:\/\/[^\s\])}>'"`]+/); // prima occorrenza di http(s)://...
  if (m) s = m[0];
  return s.replace(/\/+$/, ""); // rimuove gli slash finali
}

function resolveBase(): string {
  const env = cleanUrl(process.env.EXPO_PUBLIC_BACKEND_URL || "");
  if (!env) return RENDER_BACKEND;
  if (/vercel\.app/i.test(env)) return RENDER_BACKEND;
  // Se, dopo la pulizia, non è un URL http(s) valido → fallback su Render.
  if (!/^https?:\/\//i.test(env)) return RENDER_BACKEND;
  return env;
}
const BASE = resolveBase();
export const TOKEN_KEY = "agendavisite_token";

export type ApiError = { status: number; detail: string };

async function authHeaders(): Promise<Record<string, string>> {
  const token = await storage.secureGet(TOKEN_KEY, "");
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function handle(res: Response) {
  if (res.status === 401) {
    await storage.secureRemove(TOKEN_KEY);
  }
  if (!res.ok) {
    let detail = "Errore di rete";
    try {
      const body = await res.json();
      detail = body.detail || detail;
    } catch {
      // ignore
    }
    const err: ApiError = { status: res.status, detail };
    throw err;
  }
  return res;
}

export async function apiGet<T = any>(path: string): Promise<T> {
  const res = await fetch(`${BASE}/api${path}`, { headers: await authHeaders() });
  await handle(res);
  return res.json();
}

export async function apiPost<T = any>(path: string, body?: any): Promise<T> {
  const res = await fetch(`${BASE}/api${path}`, {
    method: "POST",
    headers: await authHeaders(),
    body: body ? JSON.stringify(body) : undefined,
  });
  await handle(res);
  return res.json();
}

export async function apiPut<T = any>(path: string, body?: any): Promise<T> {
  const res = await fetch(`${BASE}/api${path}`, {
    method: "PUT",
    headers: await authHeaders(),
    body: body ? JSON.stringify(body) : undefined,
  });
  await handle(res);
  return res.json();
}

export async function apiDelete<T = any>(path: string): Promise<T> {
  const res = await fetch(`${BASE}/api${path}`, {
    method: "DELETE",
    headers: await authHeaders(),
  });
  await handle(res);
  return res.json();
}

export function exportUrl(path: string): string {
  return `${BASE}/api${path}`;
}

export async function loginRequest(username: string, password: string) {
  let res: Response;
  try {
    res = await fetch(`${BASE}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: username.trim(), password: password.trim() }),
    });
  } catch (e: any) {
    // fetch lancia (rete/CORS/DNS/mixed-content) PRIMA di ricevere una risposta:
    // esponiamo l'URL di destinazione e il messaggio reale per facilitare la diagnosi.
    const err: ApiError = { status: 0, detail: `Connessione a ${BASE} fallita: ${e?.message || e}` };
    throw err;
  }
  await handle(res);
  return res.json();
}

// ---- Types ----
export type Giro = { id: string; name: string; localities: string[]; order: number; active: boolean; client_count?: number };
export type Company = { id: string; name: string; active: boolean; order: number };
export type ClientExtra = Record<string, any>;
export type Site = {
  id?: string;
  nominativo: string;
  indirizzo: string;
  cap: string;
  citta: string;
  provincia: string;
  zona: string;
  giro_id: string | null;
  position: number | null;
  goose_code?: string;
};
export type Client = {
  id: string;
  ragione_sociale: string;
  provincia: string;
  giro_id: string | null;
  position: number | null;
  citta: string;
  zona: string;
  indirizzo: string;
  cap: string;
  telefono: string;
  email: string;
  agent: string;
  permanent_note: string;
  last_visit_at: string | null;
  last_order_at?: string | null;
  last_order_company?: string | null;
  last_collection_at?: string | null;
  snoozed_until: string | null;
  extra: ClientExtra;
  status?: "da_visitare" | "gestito";
  handled_this_month?: boolean;
  suspensions?: string[];
  partita_iva?: string;
  sede_nome?: string;
  goose_code?: string;
  sites?: Site[];
  duplicates?: { id: string; ragione_sociale: string; citta: string; agent: string }[];
  // Campi presenti solo nelle righe-sede della lista Giro Visite:
  row_id?: string;
  site_id?: string;
  site_nominativo?: string;
};
export type PaymentMode = { key: string; label: string; days: number | null };

export type Activity = {
  id: string;
  type: "order" | "collection" | "suspension" | "reschedule";
  type_label: string;
  created_at: string;
  agent: string | null;
  client_id: string | null;
  client_ragione_sociale: string;
  context: string;
  giro_name: string | null;
  citta: string;
  company_name: string | null;
  payment_mode?: string | null;
  site_nominativo?: string | null;
  order_number?: string | null;
  site_label?: string | null;
};

export type VisitEvent = {
  id: string;
  client_id: string;
  type: "visit" | "order" | "reschedule" | "collection" | "note" | "suspension" | "recurrence_order";
  company_id: string | null;
  company_name: string | null;
  note_text: string | null;
  reschedule_until: string | null;
  agent: string | null;
  created_at: string;
  recurrence_company?: string | null;
  recurrence_period?: string | null;
  payment_mode?: string | null;
  payment_mode_label?: string | null;
  due_at?: string | null;
  collection_method?: string | null;
  collection_ref_date?: string | null;
  site_id?: string | null;
  site_nominativo?: string | null;
  site_indirizzo?: string | null;
  order_number?: string | null;
  ship_label?: string | null;
  source?: string | null;
};

export type Suspension = {
  client_id: string;
  ragione_sociale: string;
  citta: string;
  agent: string;
  giro_name: string | null;
  company_name: string;
  company_id: string | null;
  kind: "overdue" | "due_soon";
  due_at: string | null;
  since: string | null;
  event_id: string;
  event_type: "order" | "suspension";
  payment_mode: string | null;
};

export type PendingSuspension = {
  company_name: string;
  company_id: string | null;
  kind: "overdue" | "pending";
  due_at: string | null;
  since: string | null;
};

export type RecurrencePeriod = { key: string; label: string; start: string; end: string };
export type RecurrenceDef = {
  id: string;
  company: string;
  label: string;
  periods: RecurrencePeriod[];
  groups: string[];
  order: number;
};
export type RecurrenceClient = Client & {
  recurrence_status: "da_gestire" | "ordine_effettuato";
  order_date: string | null;
  order_auto?: boolean;
  member_id: string;
};
export type RecurrenceGroup = { group: string; clients: RecurrenceClient[] };
export type RecurrenceMembers = { company: string; period: string; groups: RecurrenceGroup[] };


// --- GooseApp (sincronizzazione ordini) ---
export type GooseBriefOrder = { date: string | null; number: string | null; client: string; company: string | null };
export type GooseSyncResult = {
  total: number;
  raw_received?: number;
  api_total?: number;
  from_used?: string | null;
  latest_doc_date?: string | null;
  latest_doc_number?: string | null;
  imported: number;
  skipped_duplicates: number;
  skipped_offers?: number;
  skipped_before_date?: number;
  skipped_not_sent?: number;
  sent_unknown?: number;
  sent_field?: string | null;
  doc_types?: Record<string, number>;
  unmatched: { order_id: string; partita_iva: string; reason: string }[];
  errors: { order_id: string; error: string }[];
  details: { order_id: string; client: string; site: string; site_matched: boolean }[];
  lists?: Record<"imported" | "duplicates" | "not_sent" | "unmatched", GooseBriefOrder[]>;
  synced_at: string;
};
export type GooseStatus = {
  configured: boolean;
  ready: boolean;
  last_sync_at: string | null;
  last_result: GooseSyncResult | null;
};
export type GooseConfig = {
  orders_table: string;
  field_order_id: string;
  field_piva: string;
  field_site: string;
  field_company: string;
  field_number: string;
  field_date: string;
  field_ship: string;
  field_payment: string;
  payment_table: string;
  field_doc_type: string;
  offer_doc_types: string;
  order_doc_types: string;
  import_from_date: string;
  field_sent: string;
  dest_table: string;
  mandanti_table: string;
};
export type GooseMandante = {
  code: string;
  orders: number;
  goose_name: string | null;
  company_id: string | null;
  company_name: string | null;
};
export type GooseAutoResult = {
  table: string | null;
  candidates: string[];
  mapped: { code: string; goose_name: string | null; company: string | null }[];
  named_only: { code: string; goose_name: string | null; company: string | null }[];
  unresolved: string[];
};
export type GooseTablesResp = { tables: { name: string; description: string }[]; raw: any };
export type GooseFieldsResp = { fields: { name: string; type: string }[]; raw: any };
