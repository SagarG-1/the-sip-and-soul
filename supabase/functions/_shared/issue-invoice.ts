import * as PDFLib from "npm:pdf-lib@1.17.1";
import fontkit from "npm:@pdf-lib/fontkit@1.1.1";
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { buildInvoicePdf } from "./invoice.js";

let assetCache: { regular: Uint8Array; bold: Uint8Array; serif: Uint8Array; logo: Uint8Array | null } | null = null;

async function loadAssets(siteUrl: string) {
  if (assetCache) return assetCache;
  const base = (Deno.env.get("ASSET_BASE_URL") || siteUrl).replace(/\/$/, "");
  const get = async (p: string) => {
    const r = await fetch(`${base}/assets/${p}`);
    if (!r.ok) throw new Error(`Could not load ${base}/assets/${p} (${r.status})`);
    return new Uint8Array(await r.arrayBuffer());
  };
  const [regular, bold, serif] = await Promise.all([get("fonts/DejaVuSans.ttf"), get("fonts/DejaVuSans-Bold.ttf"), get("fonts/DejaVuSerif-Bold.ttf")]);
  let logo: Uint8Array | null = null;
  try { logo = await get("logo-emerald.png"); } catch { logo = null; }
  assetCache = { regular, bold, serif, logo };
  return assetCache;
}

/** Creates (or returns the existing) invoice PDF for an order. Idempotent unless reissue = true. */
export async function issueInvoice(db: SupabaseClient, orderId: string, opts: { reissue?: boolean; reason?: string; by?: string | null } = {}) {
  const { data: inv, error } = await db.rpc("reserve_invoice", { p_order: orderId, p_reissue: !!opts.reissue, p_reason: opts.reason ?? null, p_by: opts.by ?? null });
  if (error) throw error;
  if (inv.existing && inv.storage_path) return inv as { invoice_number: string; storage_path: string };

  const { data: payload, error: e2 } = await db.rpc("invoice_payload", { p_order: orderId });
  if (e2) throw e2;
  const site = payload.settings.website_url || "";
  const assets = await loadAssets(site);
  const bytes = await buildInvoicePdf({
    PDFLib, fontkit,
    fonts: { regular: assets.regular, bold: assets.bold, serif: assets.serif },
    logo: assets.logo,
    data: { invoice: inv, ...payload },
  });
  const path = `${payload.order.order_number}/${inv.invoice_number}.pdf`;
  const { error: upErr } = await db.storage.from("invoices").upload(path, bytes, { contentType: "application/pdf", upsert: true });
  if (upErr) throw upErr;
  const { error: e3 } = await db.rpc("attach_invoice_file", { p_invoice: inv.invoice_id, p_path: path });
  if (e3) throw e3;
  return { ...inv, storage_path: path };
}
