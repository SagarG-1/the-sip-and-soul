// thé Sip & Soul invoice renderer (pdf-lib). Works in Deno (Edge Functions) and Node.
// buildInvoicePdf({ PDFLib, fontkit, fonts: { regular, bold, serif }, logo, data }) -> Uint8Array

const C = {
  paper: [0.965, 0.933, 0.886],      // warm ivory
  blob: [0.925, 0.878, 0.808],
  band: [0.933, 0.886, 0.816],
  emerald: [0.059, 0.361, 0.271],
  emeraldSoft: [0.86, 0.91, 0.88],
  tangerine: [0.949, 0.549, 0.157],
  tangerineText: [0.643, 0.329, 0.047],
  ink: [0.149, 0.2, 0.18],
  muted: [0.39, 0.44, 0.42],
  white: [1, 1, 1],
};
const STATUS_COL = { PAID: [0.118, 0.62, 0.38], PENDING: [0.85, 0.6, 0.0], FAILED: [0.84, 0.27, 0.27], REFUNDED: [0.42, 0.45, 0.5] };

function words(n) {
  const a = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const b = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const two = (x) => (x < 20 ? a[x] : b[Math.floor(x / 10)] + (x % 10 ? " " + a[x % 10] : ""));
  const three = (x) => (x >= 100 ? a[Math.floor(x / 100)] + " Hundred" + (x % 100 ? " " + two(x % 100) : "") : two(x));
  if (n === 0) return "Zero";
  let out = [], crore = Math.floor(n / 1e7); n %= 1e7;
  const lakh = Math.floor(n / 1e5); n %= 1e5; const th = Math.floor(n / 1e3); n %= 1e3;
  if (crore) out.push(three(crore) + " Crore"); if (lakh) out.push(two(lakh) + " Lakh");
  if (th) out.push(two(th) + " Thousand"); if (n) out.push(three(n));
  return out.join(" ");
}
export function amountInWords(x) {
  const r = Math.floor(Number(x) || 0), p = Math.round(((Number(x) || 0) - r) * 100);
  return "Rupees " + words(r) + (p ? " and " + words(p) + " Paise" : "") + " Only";
}
const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const label = (s) => String(s || "").replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

function fmtDate(iso, tz, withTime) {
  if (!iso) return "";
  const d = new Date(iso);
  const opt = { timeZone: tz || "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric" };
  if (withTime) Object.assign(opt, { hour: "numeric", minute: "2-digit", hour12: true });
  return new Intl.DateTimeFormat("en-IN", opt).format(d);
}

export async function buildInvoicePdf({ PDFLib, fontkit, fonts, logo, data }) {
  const { PDFDocument, rgb } = PDFLib;
  const col = (c, ) => rgb(c[0], c[1], c[2]);
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const F = {
    r: await pdf.embedFont(fonts.regular, { subset: globalThis.__INVOICE_SUBSET ?? true }),
    b: await pdf.embedFont(fonts.bold, { subset: globalThis.__INVOICE_SUBSET ?? true }),
    s: await pdf.embedFont(fonts.serif, { subset: globalThis.__INVOICE_SUBSET ?? true }),
  };
  const logoImg = logo ? await pdf.embedPng(logo) : null;
  const { invoice, order, items, settings: S, payment, loyalty, reward } = data;
  const tz = S.timezone || "Asia/Kolkata";
  pdf.setTitle(`Invoice ${invoice.invoice_number}`);
  pdf.setAuthor(S.business_name || "thé Sip & Soul");
  pdf.setSubject(`Order ${order.order_number}`);

  const W = 595.28, H = 841.89, M = 44;
  let page, y;

  const text = (t, x, yy, o = {}) => {
    const f = o.font || F.r, size = o.size || 9.5;
    let xx = x;
    if (o.align === "right") xx = x - f.widthOfTextAtSize(String(t), size);
    if (o.align === "center") xx = x - f.widthOfTextAtSize(String(t), size) / 2;
    page.drawText(String(t), { x: xx, y: yy, size, font: f, color: col(o.color || C.ink), opacity: o.opacity ?? 1 });
  };
  const wrap = (t, f, size, maxW) => {
    const out = []; let line = "";
    String(t || "").split(/\s+/).forEach((w) => {
      const test = line ? line + " " + w : w;
      if (f.widthOfTextAtSize(test, size) > maxW && line) { out.push(line); line = w; } else line = test;
    });
    if (line) out.push(line); return out;
  };
  const leaf = (x, yy, s, rot, opacity) => {
    // simple botanical sprig: stem + leaves (echoes the logo sprout)
    const p = `M0 0 C ${6 * s} ${-14 * s} ${18 * s} ${-20 * s} ${30 * s} ${-18 * s} C ${26 * s} ${-6 * s} ${14 * s} ${2 * s} 0 0 Z`;
    page.drawSvgPath(p, { x, y: yy, color: col(C.emerald), opacity, rotate: PDFLib.degrees(rot) });
    page.drawSvgPath(p, { x, y: yy, color: col(C.emerald), opacity: opacity * 0.8, rotate: PDFLib.degrees(rot + 70), scale: 0.8 });
  };

  function background(first) {
    page = pdf.addPage([W, H]);
    page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: col(C.paper) });
    // organic blobs (flat fills, no outlines)
    page.drawSvgPath("M0 0 L 230 0 L 230 250 C 190 240 160 190 120 150 C 80 110 20 90 0 0 Z", { x: W - 230, y: H, color: col(C.blob), opacity: 0.75 });
    page.drawSvgPath("M0 0 C 90 -20 150 40 230 20 C 300 0 330 80 330 160 L 0 160 Z", { x: 0, y: 150, color: col(C.blob), opacity: 0.7 });
    // flowing hairlines
    page.drawSvgPath("M0 0 C 80 -60 40 -160 150 -230 C 230 -280 260 -380 210 -470", { x: W - 120, y: H - 20, borderColor: col(C.emerald), borderWidth: 0.6, borderOpacity: 0.28 });
    page.drawSvgPath("M0 0 C 60 40 140 10 190 60 C 230 100 300 90 330 130", { x: 10, y: 40, borderColor: col(C.emerald), borderWidth: 0.6, borderOpacity: 0.22 });
    // pearls
    [[262, H - 92, 3.2], [250, H - 102, 2.2], [272, H - 108, 2.6], [W - 70, 200, 2.6], [W - 82, 190, 1.8], [W - 58, 184, 2.2]].forEach(([cx, cy, r]) =>
      page.drawCircle({ x: cx, y: cy, size: r, color: col(C.tangerine), opacity: 0.55 }));
    leaf(W - 34, H - 22, 0.9, 200, 0.45);
    leaf(W - 24, 236, 0.9, 120, 0.35);
    leaf(20, 330, 0.8, 40, 0.3);
    // logo merged into the paper as a watermark
    if (logoImg) {
      const wm = logoImg.scaleToFit(300, 440);
      page.drawImage(logoImg, { x: (W - wm.width) / 2, y: (H - wm.height) / 2 - 40, width: wm.width, height: wm.height, opacity: 0.055 });
    }
    if (!first) {
      text("Invoice " + invoice.invoice_number + " (continued)", M, H - M - 10, { font: F.b, size: 10, color: C.emerald });
      y = H - M - 40;
    }
  }

  // ---------- page 1 header ----------
  background(true);
  let top = H - M;
  if (logoImg) {
    const l = logoImg.scaleToFit(64, 104);
    page.drawImage(logoImg, { x: M, y: top - l.height, width: l.width, height: l.height });
  }
  text("INVOICE", M, top - 150, { font: F.s, size: 36, color: C.emerald });
  text("No. " + invoice.invoice_number, M, top - 170, { font: F.b, size: 11, color: C.tangerineText });
  if (invoice.version > 1) text("Revised invoice (version " + invoice.version + ")", M, top - 184, { size: 8.5, color: C.muted });

  // billed to (right column)
  const RX = 330;
  text("BILLED TO", RX, top - 8, { font: F.b, size: 8, color: C.tangerineText });
  text(order.customer_name, RX, top - 24, { font: F.b, size: 12.5, color: C.emerald });
  let ry = top - 39;
  const phone = String(order.customer_phone || "").replace(/^\+91(\d{5})(\d{5})$/, "+91 $1 $2");
  text(phone, RX, ry, { size: 9.5 }); ry -= 13;
  if (order.customer_email) { text(order.customer_email, RX, ry, { size: 9.5 }); ry -= 13; }
  if (order.fulfilment === "DELIVERY" && order.delivery_address) {
    const a = order.delivery_address;
    const addr = [a.line1, a.area, a.landmark ? (/^near\b/i.test(a.landmark) ? a.landmark : "Near " + a.landmark) : null, [a.city, a.pincode].filter(Boolean).join(" ")].filter(Boolean).join(", ");
    wrap(addr, F.r, 9.5, W - M - RX).slice(0, 4).forEach((l) => { text(l, RX, ry, { size: 9.5 }); ry -= 13; });
  } else {
    text("Pickup from our kitchen", RX, ry, { size: 9.5 }); ry -= 13;
  }
  ry -= 8;
  const meta = [
    ["Invoice date", fmtDate(invoice.issued_at, tz, false)],
    ["Order number", order.order_number],
    ["Ordered on", fmtDate(order.created_at, tz, true)],
    [order.fulfilment === "PICKUP" ? "Pickup time" : "Delivery time", order.scheduled_for ? fmtDate(order.scheduled_for, tz, true) : "As soon as possible"],
  ];
  meta.forEach(([k, v]) => { text(k, RX, ry, { size: 8.5, color: C.muted }); text(v, W - M, ry, { size: 9, font: F.b, align: "right" }); ry -= 14; });

  // info chips row
  y = Math.min(top - 200, ry - 14);
  const chips = [
    ["ORDER TYPE", order.fulfilment === "PICKUP" ? "Kitchen pickup" : "Home delivery"],
    ["PAYMENT", order.payment_method === "UPI" ? "UPI" : order.fulfilment === "PICKUP" ? "Cash at pickup" : "Cash on delivery"],
    ["PAYMENT STATUS", label(order.payment_status)],
    ["LOYALTY", loyalty ? `${loyalty.cycle_stamps} of ${S.reward_threshold} stamps` : "Not enrolled"],
  ];
  const cw = (W - 2 * M - 3 * 8) / 4;
  chips.forEach(([k, v], i) => {
    const x = M + i * (cw + 8);
    page.drawRectangle({ x, y: y - 40, width: cw, height: 40, color: col(C.white), opacity: 0.55 });
    text(k, x + 10, y - 15, { font: F.b, size: 7, color: C.tangerineText });
    if (k === "PAYMENT STATUS") page.drawCircle({ x: x + 14, y: y - 29, size: 3.2, color: col(STATUS_COL[order.payment_status] || C.muted) });
    text(v, x + (k === "PAYMENT STATUS" ? 22 : 10), y - 32, { font: F.b, size: 9.5, color: C.emerald });
  });
  y -= 66;

  // ---------- items (no table outlines: tinted bands) ----------
  const X = { idx: M + 6, name: M + 30, qty: M + 330, price: M + 410, amt: W - M - 10 };
  const head = () => {
    text("ITEM", X.name, y, { font: F.b, size: 7.5, color: C.tangerineText });
    text("QTY", X.qty, y, { font: F.b, size: 7.5, color: C.tangerineText, align: "center" });
    text("UNIT PRICE", X.price + 30, y, { font: F.b, size: 7.5, color: C.tangerineText, align: "right" });
    text("AMOUNT", X.amt, y, { font: F.b, size: 7.5, color: C.tangerineText, align: "right" });
    y -= 12;
  };
  head();
  const FOOT_RESERVE = 70;
  items.forEach((it, i) => {
    const extras = [];
    (it.addons || []).forEach((a) => extras.push(`+ ${a.name} (${inr(a.price)})`));
    if (it.sweetness) extras.push(it.sweetness);
    const sub = extras.length ? wrap(extras.join(" · "), F.r, 7.8, 290) : [];
    const rh = 24 + sub.length * 10;
    if (y - rh < M + FOOT_RESERVE) { background(false); head(); }
    if (i % 2 === 0) page.drawRectangle({ x: M, y: y - rh + 4, width: W - 2 * M, height: rh, color: col(C.band), opacity: 0.85 });
    page.drawCircle({ x: X.idx + 6, y: y - 9, size: 8, color: col(C.emerald) });
    text(String(i + 1), X.idx + 6, y - 12, { font: F.b, size: 7.5, color: C.white, align: "center" });
    text(it.product_name, X.name, y - 12, { font: F.b, size: 9.8, color: C.ink });
    sub.forEach((l, k) => text(l, X.name, y - 23 - k * 10, { size: 7.8, color: C.muted }));
    text(String(it.quantity), X.qty, y - 12, { font: F.b, size: 9.8, align: "center" });
    text(inr(it.unit_price), X.price + 30, y - 12, { size: 9.5, align: "right" });
    text(inr(it.line_total), X.amt, y - 12, { font: F.b, size: 9.8, align: "right", color: C.emerald });
    y -= rh;
  });

  // ---------- totals + payment ----------
  const lines = [["Subtotal", inr(order.subtotal)]];
  if (Number(order.discount) > 0) lines.push(["Loyalty reward (free beverage)", "− " + inr(order.discount)]);
  if (order.fulfilment === "DELIVERY") lines.push(["Delivery charge", Number(order.delivery_fee) > 0 ? inr(order.delivery_fee) : "Free"]);
  if (S.tax_enabled && Number(order.tax_amount) > 0) {
    lines.push([`${S.tax_label || "GST"} ${Number(S.tax_rate)}%${order.tax_inclusive ? " (included)" : ""}`, inr(order.tax_amount)]);
  }
  const need = 40 + lines.length * 16 + 120;
  if (y - need < M + FOOT_RESERVE) { background(false); }
  y -= 18;
  const TX = 330, startY = y;
  lines.forEach(([k, v]) => { text(k, TX, y, { size: 9.5, color: C.muted }); text(v, W - M - 10, y, { size: 9.8, font: F.b, align: "right" }); y -= 16; });
  y -= 4;
  page.drawRectangle({ x: TX - 10, y: y - 26, width: W - M - TX + 10, height: 34, color: col(C.emerald) });
  text("TOTAL", TX, y - 13, { font: F.b, size: 9, color: C.white });
  text(inr(order.total), W - M - 10, y - 15, { font: F.b, size: 15, color: C.white, align: "right" });
  y -= 42;
  wrap(amountInWords(order.total), F.r, 8, W - M - TX).forEach((l) => { text(l, TX, y, { size: 8, color: C.muted }); y -= 10; });

  // left column: payment + loyalty
  let ly = startY;
  text("PAYMENT DETAILS", M, ly, { font: F.b, size: 7.5, color: C.tangerineText }); ly -= 15;
  const pm = order.payment_method === "UPI" ? "UPI" : order.fulfilment === "PICKUP" ? "Cash at pickup" : "Cash on delivery";
  text("Method: " + pm, M, ly, { size: 9.5 }); ly -= 13;
  text("Status: " + label(order.payment_status), M, ly, { size: 9.5, font: F.b, color: STATUS_COL[order.payment_status] || C.ink }); ly -= 13;
  if (order.payment_method === "UPI" && S.upi_id) { text("UPI ID: " + S.upi_id, M, ly, { size: 9.5 }); ly -= 13; }
  if (payment && payment.reference) { text("Reference: " + payment.reference, M, ly, { size: 9.5 }); ly -= 13; }
  ly -= 10;
  if (loyalty) {
    text("LOYALTY CARD", M, ly, { font: F.b, size: 7.5, color: C.tangerineText }); ly -= 16;
    const thr = Math.min(Number(S.reward_threshold) || 7, 12);
    for (let i = 0; i < thr; i++) {
      const filled = i < loyalty.cycle_stamps;
      page.drawCircle({ x: M + 8 + i * 20, y: ly, size: 7, color: col(filled ? C.tangerine : C.white), opacity: filled ? 1 : 0.7 });
    }
    ly -= 18;
    text(`${loyalty.cycle_stamps} of ${S.reward_threshold} stamps. ${S.reward_description || "Free beverage"} at ${S.reward_threshold}.`, M, ly, { size: 8, color: C.muted }); ly -= 11;
    if (order.status !== "DELIVERED") { text("A stamp is added when this order is delivered.", M, ly, { size: 8, color: C.muted }); ly -= 11; }
    if (reward) { text("Reward redeemed on this order.", M, ly, { size: 8, color: C.emerald, font: F.b }); ly -= 11; }
  }
  y = Math.min(y, ly) - 18;

  // ---------- footer ----------
  if (y < M + 120) { background(false); y = H - M - 60; }
  const fy = M + 92;
  const contact = [
    [S.address_line, S.address_line && S.city && S.address_line.includes(S.city) ? null : S.city, S.state, S.pincode].filter(Boolean).join(", "),
    S.phone ? "Call or WhatsApp " + S.phone : null,
    S.email, S.website_url ? S.website_url.replace(/^https?:\/\//, "") : null,
  ].filter(Boolean);
  let cy = fy;
  contact.forEach((c) => {
    page.drawCircle({ x: M + 5, y: cy + 3, size: 5, color: col(C.emerald) });
    page.drawCircle({ x: M + 5, y: cy + 3, size: 1.6, color: col(C.white) });
    wrap(c, F.r, 8.5, 230).forEach((l) => { text(l, M + 16, cy, { size: 8.5 }); cy -= 11; });
    cy -= 3;
  });
  text("TERMS & CONDITIONS", 330, fy + 2, { font: F.b, size: 7.5, color: C.tangerineText });
  let ty = fy - 11;
  wrap(S.invoice_terms || "", F.r, 7.6, W - M - 330).slice(0, 6).forEach((l) => { text(l, 330, ty, { size: 7.6, color: C.muted }); ty -= 9.5; });
  const legal = [S.gstin ? "GSTIN " + S.gstin : null, S.fssai_number ? "FSSAI Lic. " + S.fssai_number : null].filter(Boolean).join("   ·   ");
  page.drawLine({ start: { x: M, y: M + 26 }, end: { x: W - M, y: M + 26 }, thickness: 0.5, color: col(C.emerald), opacity: 0.25 });
  text(`Thank you for choosing ${S.business_name || "Sip & Soul"}. ${S.tagline || ""}`.trim(), M, M + 12, { font: F.b, size: 9, color: C.emerald });
  text((legal ? legal + "   ·   " : "") + "Computer generated invoice. No signature required.", M, M - 2, { size: 7.5, color: C.muted });

  // page numbers
  const pages = pdf.getPages();
  pages.forEach((p, i) => p.drawText(`Page ${i + 1} of ${pages.length}`, { x: W - M - 50, y: 20, size: 7, font: F.r, color: col(C.muted) }));
  return await pdf.save();
}
