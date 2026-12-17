// Bitcoin (USD) on 15-minute candles + chance of rain in São Paulo. Plain card.
const CANDLES = "https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=900";
const LAT = -23.55, LON = -46.63; // São Paulo
const WX = "https://api.open-meteo.com/v1/forecast?latitude=" + LAT + "&longitude=" + LON +
  "&current=temperature_2m,weather_code&hourly=precipitation_probability,precipitation&timezone=America%2FSao_Paulo&forecast_days=2"; // Celsius and mm; converted for ctx.units

const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o });
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    round: (icon, label, action, args, o = {}) => Button({ action, args }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o })),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };

const BLUE = { light: "#1E63C8", dark: "#5AA9FF" }, ORANGE = { light: "#E07A0B", dark: "#F7931A" };
const UP = { light: "#1E7B34", dark: "#4CD964" }, DOWN = { light: "#C62828", dark: "#FF6B5E" };
const { t, second, round, root } = system({ accent: BLUE });
const WIDE = { maxWidth: "infinity" }, LEFT = { ...WIDE, frameAlign: "leading" }, digits = { monospacedDigit: true };
const SKY = { 0: "Céu limpo", 1: "Poucas nuvens", 2: "Parcialmente nublado", 3: "Nublado", 45: "Neblina", 48: "Neblina", 51: "Garoa fraca", 53: "Garoa", 55: "Garoa forte", 61: "Chuva fraca", 63: "Chuva", 65: "Chuva forte", 80: "Pancadas fracas", 81: "Pancadas de chuva", 82: "Pancadas fortes", 95: "Trovoadas", 96: "Trovoadas", 99: "Trovoadas" };

const money = (ctx, v) => new Intl.NumberFormat(ctx.locale, { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol", maximumFractionDigits: 0 }).format(v);
const pct = (a, b) => (a - b) / b * 100;
const signed = (ctx, v) => (v >= 0 ? "+" : "−") + Math.abs(v).toLocaleString(ctx.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "%";
const tone = v => (v >= 0 ? UP : DOWN);
const moves = b => ({ m15: pct(b.last, b.cOpen), h1: pct(b.last, b.closes[Math.max(0, b.closes.length - 5)]), d1: pct(b.last, b.open) });
const amount = (ctx, r) => { const v = r.hours.reduce((a, h) => a + (h.mm || 0), 0), inch = ctx.units.system === "us"; return (inch ? v / 25.4 : v).toLocaleString(ctx.locale, { maximumFractionDigits: inch ? 2 : 1 }) + (inch ? " in" : " mm"); };
const temp = (ctx, c) => ctx.units.temperature === "fahrenheit" ? Math.round(c * 9 / 5 + 32) + " °F" : Math.round(c) + " °C";

const price = (ctx, b, size) => t(money(ctx, b.last), size, "bold", { minScale: 0.75, contentTransition: "numericText", accentable: true, privacy: false, ...LEFT });
const btcLine = (b, h) => Chart({ type: "line", data: b.closes, color: ORANGE, lineWidth: 2.5, domain: [Math.min(...b.closes), Math.max(...b.closes)], mark: { at: -1, dot: 6 }, xAxis: false, yAxis: false, height: h, ...WIDE, label: "Preço do bitcoin nas últimas 24 horas" });
const rainBars = (r, n, h, axis) => Chart({ type: "bar", data: r.hours.slice(0, n).map(x => ({ x: x.h, y: x.p })), color: BLUE, barRadius: 3, domain: [0, 100], xAxis: axis, yAxis: false, height: h, ...WIDE, label: "Chance de chuva nas próximas horas" });
const fact = (label, value, color, align = "leading") => VStack({ align, spacing: 4, ...WIDE, frameAlign: align }, second(label, 15), t(value, 15, "semibold", { color, ...digits }));
const changes = (ctx, b) => { const m = moves(b); return HStack({ spacing: 8, ...WIDE }, fact("15 min", signed(ctx, m.m15), tone(m.m15)), fact("1 hora", signed(ctx, m.h1), tone(m.h1)), fact("24 horas", signed(ctx, m.d1), tone(m.d1), "trailing")); };
const rainNow = r => r.hours[0]?.p ?? 0;
const refresh = round("arrow-clockwise", "Atualizar", "refresh", undefined, { frameAlign: "topTrailing" });

const btcBlock = (ctx, b, chartH) => VStack({ align: "leading", spacing: 6, ...LEFT },
  second("Bitcoin · BTC/USD · 15 min", 15, { padding: { trailing: 32 } }), price(ctx, b, 34), changes(ctx, b), btcLine(b, chartH));
const rainBlock = (ctx, r, n, chartH, more) => VStack({ align: "leading", spacing: 6, ...LEFT },
  second("Chuva em São Paulo", 15),
  HStack({ align: "baseline", spacing: 8 }, t(rainNow(r) + "%", 34, "bold", { color: BLUE, contentTransition: "numericText" }), second("agora · " + (SKY[r.code] || "—"), 15, { minScale: 0.8 })),
  more ? HStack({ spacing: 8, ...WIDE }, fact("Previsto em 12 h", amount(ctx, r), "primary"), fact("Temperatura", temp(ctx, r.temp), "primary", "trailing")) : null,
  rainBars(r, n, chartH, true));

widget = {
  layout: 2,
  initialState: { btc: null, rain: null },
  refreshMinutes: 15,
  async load(ctx) {
    const [a, w] = await Promise.all([fetch(CANDLES), fetch(WX)]);
    if (!a.ok) throw new Error("HTTP " + a.status + " for btc candles: " + (await a.text()).slice(0, 200));
    if (!w.ok) throw new Error("HTTP " + w.status + " for sao paulo forecast: " + (await w.text()).slice(0, 200));
    const k = await a.json(), d = await w.json();
    if (!Array.isArray(k) || k.length < 8) throw new Error("bad candles");
    const c = k.slice(0, 96).reverse(); // [time, low, high, open, close, volume], oldest first
    ctx.state.btc = { closes: c.map(x => Math.round(x[4])), open: c[0][3], cOpen: c[c.length - 1][3], last: c[c.length - 1][4], hi: Math.max(...c.map(x => x[2])), lo: Math.min(...c.map(x => x[1])) };
    const H = d.hourly, now = String(d.current?.time || "").slice(0, 13);
    let i = H.time.findIndex(x => x.slice(0, 13) === now); if (i < 0) i = 0;
    ctx.state.rain = { hours: H.time.slice(i, i + 12).map((x, j) => ({ h: x.slice(11, 13) + "h", p: H.precipitation_probability[i + j] ?? 0, mm: H.precipitation?.[i + j] ?? 0 })),
      temp: d.current?.temperature_2m ?? 0, code: d.current?.weather_code };
  },
  leftOut: { small: ["refresh"] },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  render(ctx) {
    const { btc: b, rain: r } = ctx.state, f = ctx.family, H = ctx.height;
    if (!b || !r) return HStack({ ...root, spacing: 16 },
      VStack({ align: "leading", spacing: 6, ...FULL }, Icon("currency-btc", { font: 28, style: "fill", color: ORANGE, label: "Bitcoin" }), Spacer(), t("Bitcoin", 28, "bold", LEFT), second("Buscando preço", 13, LEFT)),
      f === "small" ? null : VStack({ align: "leading", spacing: 6, ...FULL }, Icon("umbrella", { font: 28, style: "duotone", color: BLUE, fill: BLUE, label: "Chuva" }), Spacer(), t("Chuva SP", 28, "bold", LEFT), second("Buscando previsão", 13, LEFT)));
    if (f === "small") return VStack({ ...root, align: "leading", spacing: 4 },
      HStack({ spacing: 4 }, second("Bitcoin", 15, LEFT), t(signed(ctx, moves(b).m15), 15, "semibold", { color: tone(moves(b).m15), fixedSize: true })),
      price(ctx, b, 20), btcLine(b, H - 118),
      HStack({ spacing: 4 }, Icon("umbrella", { font: 17, color: BLUE, label: "Chuva" }), t(rainNow(r) + "%", 15, "semibold", { color: BLUE, fixedSize: true }), second("em SP", 15, LEFT)));
    if (f === "medium") return ZStack({ ...root, align: "topTrailing" }, HStack({ align: "top", spacing: 16, ...FULL },
      VStack({ align: "leading", spacing: 4, ...FULL }, second("BTC · 15 min", 15, LEFT), price(ctx, b, 28),
        t(signed(ctx, moves(b).m15), 15, "semibold", { color: tone(moves(b).m15), ...LEFT }), btcLine(b, 32)),
      VStack({ align: "leading", spacing: 4, ...FULL }, second("Chuva em SP", 15, { ...LEFT, padding: { trailing: 28 } }),
        t(rainNow(r) + "%", 28, "bold", { color: BLUE, ...LEFT }), second("chance agora", 15, LEFT), rainBars(r, 12, 32, false))), refresh);
    if (f === "extraWide") return ZStack({ ...root, align: "topTrailing" }, HStack({ align: "top", spacing: 32, ...FULL },
      VStack({ ...FULL }, btcBlock(ctx, b, H - 196), Spacer({ minLength: 0 })),
      VStack({ ...FULL }, rainBlock(ctx, r, 12, H - 196, true), Spacer({ minLength: 0 }))), refresh);
    const big = f === "extraLarge";
    return ZStack({ ...root, align: "topTrailing" }, VStack({ align: "leading", spacing: 16, ...FULL },
      btcBlock(ctx, b, big ? 110 : Math.round(H * 0.15)),
      big ? HStack({ spacing: 8, ...WIDE }, fact("Máxima 24 h", money(ctx, b.hi), "primary"), fact("Mínima 24 h", money(ctx, b.lo), "primary", "trailing")) : null,
      Divider(),
      rainBlock(ctx, r, big ? 12 : 8, big ? 90 : Math.round(H * 0.15), big)), refresh);
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const p = ctx.state.rain ? rainNow(ctx.state.rain) : 0; return Gauge({ value: p, min: 0, max: 100, label: "Chuva", valueLabel: ctx.state.rain ? p + "%" : "—", style: "circularCapacity" }); },
    rectangular: ctx => { const b = ctx.state.btc, r = ctx.state.rain; return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
      Text("Bitcoin", { font: 15, weight: "semibold", lineLimit: 1 }),
      Text(b ? money(ctx, b.last) + " " + signed(ctx, moves(b).m15) : "Buscando preço", { font: 15, lineLimit: 1, minScale: 0.6 }),
      Text(r ? "Chuva SP " + rainNow(r) + "%" : "Chuva SP —", { font: 15, lineLimit: 1, minScale: 0.6 })); },
    inline: ctx => { const b = ctx.state.btc, r = ctx.state.rain; return Text(b && r ? "BTC $" + Math.round(b.last / 1000) + "k · chuva " + rainNow(r) + "%" : "BTC e chuva SP", { lineLimit: 1 }); },
  },
};
