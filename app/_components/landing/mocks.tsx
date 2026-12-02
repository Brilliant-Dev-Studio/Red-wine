/* Static marketing mockups of the EasyPOS app. Not wired to anything. */

const tiles = [
  { name: "ဆံပင်ညှပ်", price: "5,000", qty: 1 },
  { name: "မုတ်ဆိတ်ရိတ်", price: "2,500", qty: 1 },
  { name: "ခေါင်းလျှော်", price: "3,000" },
  { name: "ဆံပင်ဆေးဆိုး", price: "18,000" },
  { name: "Hair wax", price: "8,500", qty: 1 },
  { name: "ခေါင်းနှိပ်", price: "6,000" },
];

export function PhoneMock() {
  return (
    <div className="relative mx-auto w-[290px] rounded-[44px] bg-pink-950 p-[10px] shadow-[0_40px_80px_-30px_rgba(28,4,16,.55)]">
      <div className="overflow-hidden rounded-[35px] bg-white">
        {/* status bar */}
        <div className="flex items-center justify-between px-6 pb-1 pt-3 text-[11px] font-semibold">
          <span className="num">14:26</span>
          <span className="h-[18px] w-[72px] rounded-full bg-pink-950" />
          <span className="num">86%</span>
        </div>

        {/* goal */}
        <div className="px-4 pt-3">
          <div className="rounded-2xl bg-pink-50 p-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-ink-dim">ဒီနေ့ ပန်းတိုင်</span>
              <span className="num font-semibold text-pink-600">68%</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white">
              <span className="block h-full w-[68%] rounded-full bg-gradient-to-r from-pink-500 to-pink-400" />
            </div>
            <p className="num mt-1.5 text-[11px] text-ink-dim">293,000 / 430,000 ကျပ်</p>
          </div>
        </div>

        {/* tiles */}
        <div className="grid grid-cols-2 gap-2 px-4 pt-3">
          {tiles.map((t) => (
            <div
              key={t.name}
              className={`relative rounded-xl p-2.5 ${
                t.qty ? "bg-white ring-[1.5px] ring-pink-500" : "bg-[#f8f6f7]"
              }`}
            >
              <p className="text-[12px] font-medium leading-[1.6]">{t.name}</p>
              <p className="num text-[13px] font-semibold">{t.price}</p>
              {t.qty ? (
                <span className="num absolute right-2 top-2 grid h-5 w-5 place-items-center rounded-full bg-pink-500 text-[10px] font-bold text-white">
                  {t.qty}
                </span>
              ) : null}
            </div>
          ))}
        </div>

        {/* charge bar */}
        <div className="px-4 pb-5 pt-3">
          <div className="flex items-center justify-between rounded-2xl bg-gradient-to-br from-pink-500 to-pink-600 px-4 py-3 text-white">
            <span className="text-[13px] font-semibold">ငွေရှင်းမယ်</span>
            <span className="num text-[15px] font-bold">16,000</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ReceiptCard() {
  const lines = [
    ["ဆံပင်ညှပ်", "5,000"],
    ["မုတ်ဆိတ်ရိတ်", "2,500"],
    ["Hair wax", "8,500"],
  ];
  return (
    <div className="w-[230px] rounded-2xl bg-white p-4 shadow-[0_24px_50px_-24px_rgba(28,4,16,.45)] ring-1 ring-black/5">
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-semibold">ဘောက်ချာ <span className="num">#214</span></p>
        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
          ငွေရပြီ
        </span>
      </div>
      <div className="mt-2 border-t border-dashed border-black/10 pt-2">
        {lines.map(([n, a]) => (
          <div key={n} className="flex justify-between text-[12px] leading-[1.9]">
            <span>{n}</span>
            <span className="num">{a}</span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-baseline justify-between border-t border-dashed border-black/10 pt-2">
        <span className="text-[12px] text-ink-dim">စုစုပေါင်း</span>
        <span className="num text-[18px] font-bold">16,000</span>
      </div>
    </div>
  );
}

export function CommissionCard() {
  const staff = [
    { ini: "မြ", name: "ကိုမြတ်", tickets: 14, amount: "18,600", pct: 100 },
    { ini: "နှ", name: "မနှင်း", tickets: 11, amount: "15,200", pct: 82 },
    { ini: "ဇ", name: "ကိုဇော်", tickets: 9, amount: "11,400", pct: 61 },
  ];
  return (
    <div className="rounded-3xl bg-white p-6 shadow-[0_30px_60px_-36px_rgba(28,4,16,.4)] ring-1 ring-black/5">
      <div className="flex items-center justify-between">
        <p className="text-[15px] font-semibold">ဒီနေ့ commission</p>
        <span className="rounded-full bg-pink-50 px-3 py-1 text-[12px] font-semibold text-pink-600">
          ဝန်ဆောင်မှုရဲ့ 20%
        </span>
      </div>
      <ul className="mt-5 space-y-5">
        {staff.map((s) => (
          <li key={s.name} className="flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-pink-100 text-[14px] font-bold text-pink-700">
              {s.ini}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between">
                <span className="text-[14px] font-semibold">{s.name}</span>
                <span className="num text-[15px] font-semibold">{s.amount}</span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-pink-50">
                <span
                  className="block h-full rounded-full bg-gradient-to-r from-pink-500 to-pink-400"
                  style={{ width: `${s.pct}%` }}
                />
              </div>
              <p className="mt-1 text-[12px] text-ink-dim">
                ticket <span className="num">{s.tickets}</span> ခု
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PaymentsCard() {
  const rows = [
    { id: "#1086", method: "ငွေသား", paid: true, amount: "45,200" },
    { id: "#1087", method: "Mobile wallet", paid: true, amount: "16,000" },
    { id: "#1088", method: "ဘဏ်ငွေလွှဲ", paid: false, amount: "19,500" },
  ];
  return (
    <div className="overflow-hidden rounded-3xl bg-white shadow-[0_30px_60px_-36px_rgba(28,4,16,.4)] ring-1 ring-black/5">
      <p className="border-b border-black/5 px-6 py-4 text-[15px] font-semibold">ဒီနေ့ ငွေပေးချေမှု</p>
      <ul>
        {rows.map((r) => (
          <li key={r.id} className="flex items-center gap-3 border-b border-black/5 px-6 py-3.5 last:border-0">
            <span className="num w-14 text-[13px] font-semibold">{r.id}</span>
            <span className="flex-1 text-[13px] text-ink-dim">{r.method}</span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
                r.paid ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
              }`}
            >
              {r.paid ? "ရပြီ" : "စောင့်ဆဲ"}
            </span>
            <span className="num w-16 text-right text-[14px] font-semibold">{r.amount}</span>
          </li>
        ))}
      </ul>
      <div className="grid grid-cols-2 bg-pink-50/70">
        <div className="px-6 py-4">
          <p className="text-[12px] text-ink-dim">ရပြီး</p>
          <p className="num text-[20px] font-bold">61,200</p>
        </div>
        <div className="px-6 py-4">
          <p className="text-[12px] text-ink-dim">စောင့်ဆဲ</p>
          <p className="num text-[20px] font-bold">19,500</p>
        </div>
      </div>
    </div>
  );
}

export function CloseOutCard() {
  const rows: [string, string, boolean?][] = [
    ["ငွေသား", "312,000"],
    ["Wallet", "98,500"],
    ["ဘဏ်ငွေလွှဲ", "72,000"],
    ["ဆရာ commission", "−43,200", true],
    ["အသုံးစရိတ်", "−18,000", true],
  ];
  return (
    <div className="rounded-3xl bg-white p-6 shadow-[0_30px_60px_-36px_rgba(28,4,16,.4)] ring-1 ring-black/5">
      <div className="flex items-center justify-between">
        <p className="text-[15px] font-semibold">ဒီနေ့ စာရင်းပိတ်</p>
        <span className="text-[12px] text-ink-dim">
          ticket <span className="num">34</span> ခု
        </span>
      </div>
      <dl className="mt-3">
        {rows.map(([k, v, minus]) => (
          <div key={k} className="flex justify-between border-b border-black/5 py-2.5 text-[14px]">
            <dt>{k}</dt>
            <dd className={`num font-medium ${minus ? "text-ink-dim" : ""}`}>{v}</dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between pt-3">
          <dt className="text-[14px] font-semibold">ဒီနေ့ အသားတင်</dt>
          <dd className="num text-[22px] font-bold text-pink-600">421,300</dd>
        </div>
      </dl>
    </div>
  );
}

/* ---------------------------------------------------------------
   Hero: a cluster of devices running EasyPOS — counter terminal,
   tablet on a stand, laptop, phone and a QR pay stand. Drawn in CSS
   so it stays crisp; every size is in cqw of the cluster's width so
   the whole picture scales as one.
   --------------------------------------------------------------- */

const metal = "linear-gradient(160deg,#b9b8bb 0%,#8d8c90 45%,#6f6e72 100%)";
const dark = "linear-gradient(160deg,#3a3639 0%,#1f1c1e 60%,#141213 100%)";

function QrPattern() {
  // deterministic pseudo-QR: three finder squares + a fixed dot field
  const cells: [number, number][] = [];
  for (let y = 0; y < 21; y++)
    for (let x = 0; x < 21; x++) {
      const finder = (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13);
      if (!finder && ((x * 7 + y * 13 + x * y) % 5 < 2)) cells.push([x, y]);
    }
  const finder = (fx: number, fy: number) => (
    <g key={`${fx}-${fy}`}>
      <rect x={fx} y={fy} width="7" height="7" fill="#1c0410" />
      <rect x={fx + 1} y={fy + 1} width="5" height="5" fill="#fff" />
      <rect x={fx + 2} y={fy + 2} width="3" height="3" fill="#1c0410" />
    </g>
  );
  return (
    <svg viewBox="0 0 21 21" className="h-full w-full" shapeRendering="crispEdges" aria-hidden>
      <rect width="21" height="21" fill="#fff" />
      {finder(0, 0)}
      {finder(14, 0)}
      {finder(0, 14)}
      {cells.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#1c0410" />
      ))}
    </svg>
  );
}

export function DeviceCluster() {
  const tiles = ["ဆံပင်ညှပ်", "မုတ်ဆိတ်", "ဆေးဆိုး", "ခေါင်းလျှော်", "Hair wax", "ခေါင်းနှိပ်", "Shampoo", "ကလေးညှပ်"];
  return (
    <div
      role="img"
      aria-label="EasyPOS ကို ကောင်တာ POS စက်၊ tablet၊ laptop နဲ့ ဖုန်းမှာ သုံးနေပုံ"
      className="relative mx-auto aspect-[1.12/1] w-full max-w-[700px] [container-type:inline-size]"
    >
      {/* soft stage behind the cluster */}
      <div aria-hidden className="absolute left-[6%] top-[8%] h-[80%] w-[88%] rounded-full bg-gradient-to-br from-pink-100 via-pink-50 to-transparent opacity-90 blur-[2cqw]" />
      {/* floor shadow */}
      <div aria-hidden className="absolute bottom-[3%] left-[6%] h-[8%] w-[88%] rounded-[50%] bg-black/15 blur-[18px]" />

      {/* counter terminal (back, centre) */}
      <div className="rise absolute left-[21%] top-[2%] w-[58%]">
        <div className="rounded-[1.4cqw] p-[1.6cqw]" style={{ background: metal, boxShadow: "0 3cqw 6cqw -3cqw rgba(0,0,0,.45)" }}>
          <div className="mx-auto mb-[1.6cqw] flex h-[3.4cqw] w-[44%] items-center justify-center rounded-[0.6cqw] bg-[#262224] text-[1.5cqw] font-bold tracking-wide">
            <span className="text-pink-400">easy</span><span className="text-white">POS</span>
          </div>
          <div className="rounded-[0.8cqw] bg-[#111] p-[0.9cqw]">
            <div className="grid aspect-[16/10] grid-cols-[1fr_1.1fr] overflow-hidden rounded-[0.4cqw] bg-white">
              <div className="flex flex-col bg-gradient-to-br from-pink-50 to-white p-[1.2cqw]">
                <div className="flex items-center justify-between">
                  <span className="text-[1.25cqw] font-semibold text-pink-950">Myat Mon Barber</span>
                  <span className="num text-[1cqw] text-ink-dim">14:26</span>
                </div>
                <div className="mt-[1cqw] grid flex-1 grid-cols-2 gap-[0.8cqw]">
                  {[
                    ["ဆံပင်ညှပ်", "5,000", "from-pink-300 to-pink-400", true],
                    ["မုတ်ဆိတ်", "2,500", "from-pink-200 to-pink-300", true],
                    ["ဆေးဆိုး", "18,000", "from-[#f3d5b5] to-[#e9b98f]", false],
                    ["Hair wax", "8,500", "from-pink-400 to-pink-500", true],
                  ].map(([n, pr, g, on]) => (
                    <div key={n as string} className={`flex flex-col overflow-hidden rounded-[0.6cqw] bg-white ${on ? "ring-[0.2cqw] ring-pink-500" : "ring-1 ring-black/5"}`}>
                      <div className={`flex-1 bg-gradient-to-br ${g}`} />
                      <div className="px-[0.6cqw] py-[0.4cqw]">
                        <p className="text-[1cqw] leading-[1.5]">{n}</p>
                        <p className="num text-[1.05cqw] font-semibold">{pr}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex flex-col text-pink-950">
                <div className="flex justify-between border-b border-black/5 px-[1.2cqw] py-[0.8cqw] text-[1.15cqw]">
                  <span>၃ မျိုး</span><span className="num">Ticket #214</span>
                </div>
                {[
                  ["ဆံပင်ညှပ်", "5,000"],
                  ["မုတ်ဆိတ်ရိတ်", "2,500"],
                  ["Hair wax 100g", "8,500"],
                ].map(([n, a]) => (
                  <div key={n} className="flex justify-between px-[1.2cqw] py-[0.55cqw] text-[1.15cqw]">
                    <span>{n}</span><span className="num">{a}</span>
                  </div>
                ))}
                <div className="mt-auto space-y-[0.3cqw] px-[1.2cqw] pb-[0.8cqw] text-[1.05cqw]">
                  <div className="flex justify-between"><span>ပေါင်း</span><span className="num">16,000</span></div>
                  <div className="flex justify-between text-pink-600"><span>လျှော့ဈေး</span><span className="num">0</span></div>
                </div>
                <div className="flex items-center justify-between bg-gradient-to-r from-pink-500 to-pink-600 px-[1.2cqw] py-[1.1cqw] text-white">
                  <span className="text-[1.15cqw]">ကောက်ရမည်</span>
                  <span className="num text-[2.1cqw] font-bold">16,000</span>
                </div>
              </div>
            </div>
          </div>
        </div>
        {/* neck + base */}
        <div className="mx-auto h-[9cqw] w-[16%]" style={{ background: "linear-gradient(90deg,#7c7b7f,#a9a8ab,#7c7b7f)" }} />
        <div className="mx-auto h-[1.6cqw] w-[46%] rounded-[0.8cqw]" style={{ background: metal }} />
      </div>

      {/* QR pay stand (left) */}
      <div className="rise rise-2 absolute left-[0%] top-[33%] w-[16%] -rotate-[5deg]">
        <div className="overflow-hidden rounded-[1cqw] bg-white shadow-[0_2.4cqw_4cqw_-2cqw_rgba(0,0,0,.4)] ring-1 ring-black/10">
          <div className="bg-gradient-to-br from-pink-500 to-pink-600 px-[1.2cqw] py-[1cqw] text-center text-[1.25cqw] font-semibold leading-[1.6] text-white">
            QR နဲ့ ငွေချေပါ
          </div>
          <div className="p-[1.6cqw]">
            <div className="aspect-square w-full"><QrPattern /></div>
            <p className="mt-[0.8cqw] text-center text-[1.05cqw] text-ink-dim">Wallet · ဘဏ်</p>
          </div>
        </div>
        <div className="mx-auto h-[1.2cqw] w-[110%] -translate-x-[4%] rounded-b-[0.6cqw] bg-black/15" />
      </div>

      {/* tablet POS on a stand (front left) */}
      <div className="rise rise-3 absolute bottom-[5%] left-[17%] w-[45%]">
        <div
          className="rounded-[1.6cqw] p-[1.2cqw]"
          style={{ background: dark, transform: "perspective(60cqw) rotateX(14deg)", transformOrigin: "bottom", boxShadow: "0 3cqw 5cqw -2cqw rgba(0,0,0,.55)" }}
        >
          <div className="grid aspect-[16/10.5] grid-cols-[1fr_32%] gap-[0.8cqw] rounded-[0.6cqw] bg-white p-[0.9cqw]">
            <div className="grid grid-cols-4 content-start gap-[0.6cqw]">
              {tiles.map((t, i) => (
                <div
                  key={t}
                  className={`rounded-[0.5cqw] p-[0.6cqw] ${i < 2 || i === 4 ? "bg-pink-50 ring-[0.2cqw] ring-pink-500" : "bg-[#f4f2f3]"}`}
                >
                  <div className={`mb-[0.4cqw] aspect-[4/3] rounded-[0.35cqw] ${i % 3 === 0 ? "bg-pink-200" : i % 3 === 1 ? "bg-pink-100" : "bg-[#e7e3e5]"}`} />
                  <p className="truncate text-[0.95cqw] leading-[1.5]">{t}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-col rounded-[0.4cqw] bg-[#faf8f9] p-[0.7cqw] text-[0.95cqw]">
              <p className="font-semibold">Ticket <span className="num">#214</span></p>
              <div className="mt-[0.5cqw] space-y-[0.3cqw] text-ink-dim">
                <p>ဆံပင်ညှပ်</p><p>မုတ်ဆိတ်</p><p>Hair wax</p>
              </div>
              <div className="mt-auto rounded-[0.4cqw] bg-pink-500 py-[0.6cqw] text-center font-semibold text-white">
                <span className="num">16,000</span>
              </div>
            </div>
          </div>
        </div>
        <div className="mx-auto h-[5cqw] w-[30%]" style={{ background: "linear-gradient(180deg,#2a2628,#4a4649)", clipPath: "polygon(30% 0,70% 0,100% 100%,0 100%)" }} />
        <div className="mx-auto h-[1.4cqw] w-[56%] rounded-[0.7cqw]" style={{ background: metal }} />
      </div>

      {/* laptop (right) */}
      <div className="rise rise-2 absolute bottom-[21%] right-[4%] w-[41%]">
        <div className="rounded-t-[1.2cqw] bg-[#1d1a1c] p-[0.9cqw] shadow-[0_2cqw_4cqw_-2cqw_rgba(0,0,0,.45)]">
          <div className="aspect-[16/10] overflow-hidden rounded-[0.3cqw] bg-[#f7f5f6] p-[0.9cqw]">
            <p className="text-[1.05cqw] font-semibold text-pink-950">ဒီနေ့ အကျဉ်းချုပ်</p>
            <div className="mt-[0.6cqw] grid grid-cols-4 gap-[0.5cqw]">
              {[
                ["bg-pink-500", "482,500"],
                ["bg-pink-400", "34"],
                ["bg-pink-700", "43,200"],
                ["bg-pink-300", "112%"],
              ].map(([c, v]) => (
                <div key={v} className={`${c} rounded-[0.35cqw] px-[0.5cqw] py-[0.7cqw] text-white`}>
                  <p className="num text-[1.05cqw] font-bold">{v}</p>
                </div>
              ))}
            </div>
            <div className="mt-[0.7cqw] rounded-[0.35cqw] bg-white p-[0.6cqw]">
              <svg viewBox="0 0 200 60" className="h-[7cqw] w-full" preserveAspectRatio="none" aria-hidden>
                <defs>
                  <linearGradient id="lp-area" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" stopColor="#f55288" stopOpacity=".35" />
                    <stop offset="1" stopColor="#f55288" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path d="M0 52 L20 48 L40 50 L60 42 L80 44 L100 36 L120 38 L140 28 L160 24 L180 14 L200 8 L200 60 L0 60 Z" fill="url(#lp-area)" />
                <path d="M0 52 L20 48 L40 50 L60 42 L80 44 L100 36 L120 38 L140 28 L160 24 L180 14 L200 8" fill="none" stroke="#e81f63" strokeWidth="2" />
              </svg>
            </div>
          </div>
        </div>
        <div className="mx-[-7%] h-[1.6cqw] rounded-b-[1.4cqw]" style={{ background: metal }} />
      </div>

      {/* phone (front right) */}
      <div className="rise rise-3 absolute bottom-[6%] right-[0%] w-[15%] rotate-[4deg]">
        <div className="rounded-[2.2cqw] bg-[#141213] p-[0.6cqw] shadow-[0_2.4cqw_4cqw_-1.6cqw_rgba(0,0,0,.6)]">
          <div className="aspect-[9/19] overflow-hidden rounded-[1.7cqw] bg-white px-[1cqw] pt-[2.4cqw]">
            <p className="text-[0.95cqw] text-ink-dim">ဒီနေ့ ဝင်ငွေ</p>
            <p className="num text-[1.8cqw] font-bold text-pink-950">482,500</p>
            <svg viewBox="0 0 60 40" className="mt-[0.8cqw] h-[8cqw] w-full" preserveAspectRatio="none" aria-hidden>
              <path d="M0 36 L10 30 L20 33 L30 22 L40 26 L50 10 L60 4" fill="none" stroke="#e81f63" strokeWidth="2" />
            </svg>
            <div className="mt-[0.8cqw] space-y-[0.5cqw]">
              {["bg-pink-100", "bg-[#f1eef0]", "bg-[#f1eef0]"].map((c, i) => (
                <div key={i} className={`h-[1.8cqw] rounded-[0.4cqw] ${c}`} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function OrdersCard() {
  const orders = [
    { id: "#A-152", who: "မသီတာ", ch: "Facebook", items: "အင်္ကျီ ၂ ထည်", st: "ပို့နေ", tone: "bg-sky-50 text-sky-700", cod: "COD 32,000" },
    { id: "#A-151", who: "ကိုအောင်", ch: "Viber", items: "နားကြပ် ၁ ခု", st: "ထုပ်ပိုးဆဲ", tone: "bg-amber-50 text-amber-700", cod: "ငွေလွှဲပြီး" },
    { id: "#A-150", who: "မမိုး", ch: "TikTok", items: "မိတ်ကပ် set", st: "ရောက်ပြီ", tone: "bg-emerald-50 text-emerald-700", cod: "COD 18,500" },
  ];
  return (
    <div className="overflow-hidden rounded-3xl bg-white shadow-[0_30px_60px_-36px_rgba(28,4,16,.4)] ring-1 ring-black/5">
      <div className="flex items-center justify-between border-b border-black/5 px-6 py-4">
        <p className="text-[15px] font-semibold">အွန်လိုင်း အော်ဒါ</p>
        <span className="rounded-full bg-pink-50 px-3 py-1 text-[12px] font-semibold text-pink-600">
          ဒီနေ့ <span className="num">12</span> ခု
        </span>
      </div>
      <ul>
        {orders.map((o) => (
          <li key={o.id} className="flex items-center gap-3 border-b border-black/5 px-6 py-3.5 last:border-0">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-pink-100 text-[13px] font-bold text-pink-700">
              {o.who.slice(0, 1)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold">
                {o.who} <span className="num text-[12px] font-medium text-ink-dim">{o.id}</span>
              </p>
              <p className="text-[12.5px] text-ink-dim">
                {o.ch} · {o.items} · {o.cod}
              </p>
            </div>
            <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${o.tone}`}>{o.st}</span>
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between bg-pink-50/70 px-6 py-3.5 text-[13px]">
        <span className="text-ink-dim">Stock က ဆိုင်နဲ့ အွန်လိုင်း တစ်ခုတည်း</span>
        <span className="font-semibold text-pink-600">အော်ဒါ ထည့်မယ် +</span>
      </div>
    </div>
  );
}

/* Small UI previews at the top of each target-business card. */
export function SegmentPreview({ kind }: { kind: "retail" | "online" | "service" }) {
  if (kind === "retail") {
    const bars = [2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 2, 3, 1, 1, 2, 1, 3, 1, 2, 2, 1, 3];
    return (
      <div className="w-full max-w-[250px] rounded-2xl bg-white p-3.5 shadow-[0_14px_30px_-18px_rgba(28,4,16,.35)] ring-1 ring-black/5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 flex-1 items-end gap-[2px] rounded-lg bg-[#f7f4f5] px-2.5 py-1.5">
            {bars.map((w, i) => (
              <span key={i} className="h-full bg-pink-950" style={{ width: w }} />
            ))}
          </div>
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">ဖတ်ပြီ</span>
        </div>
        <div className="mt-3 flex items-center justify-between text-[13px]">
          <span className="font-medium">Coca-Cola 1.25L</span>
          <span className="num font-semibold">1,800</span>
        </div>
        <div className="mt-1 flex items-center justify-between text-[11.5px] text-ink-dim">
          <span>Stock <span className="num">23</span> ခု ကျန်</span>
          <span className="num">× 1</span>
        </div>
      </div>
    );
  }
  if (kind === "online") {
    return (
      <div className="w-full max-w-[250px] space-y-2">
        <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-white px-3.5 py-2 text-[12.5px] shadow-[0_10px_24px_-16px_rgba(28,4,16,.35)] ring-1 ring-black/5">
          အင်္ကျီ L size ၂ ထည် ရလား?
        </div>
        <div className="flex items-center gap-2.5 rounded-2xl bg-white p-3 shadow-[0_14px_30px_-18px_rgba(28,4,16,.35)] ring-1 ring-black/5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-sky-500 text-[11px] font-bold text-white">f</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[12.5px] font-semibold">အော်ဒါ <span className="num">#A-153</span></span>
            <span className="block text-[11.5px] text-ink-dim">COD <span className="num">32,000</span> · ပို့နေ</span>
          </span>
          <span className="h-2 w-2 rounded-full bg-sky-500" />
        </div>
      </div>
    );
  }
  const queue = [
    { ini: "သ", name: "မသီတာ", what: "ဆံပင်ညှပ်", time: "ယခု", on: true },
    { ini: "အ", name: "ကိုအောင်", what: "Spa ၁ နာရီ", time: "14:30", on: false },
  ];
  return (
    <div className="w-full max-w-[250px] rounded-2xl bg-white p-3 shadow-[0_14px_30px_-18px_rgba(28,4,16,.35)] ring-1 ring-black/5">
      {queue.map((q) => (
        <div key={q.name} className={`flex items-center gap-2.5 rounded-xl px-2 py-2 ${q.on ? "bg-emerald-50" : ""}`}>
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-emerald-100 text-[12px] font-bold text-emerald-800">{q.ini}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[12.5px] font-semibold">{q.name}</span>
            <span className="block text-[11.5px] text-ink-dim">{q.what}</span>
          </span>
          <span className={`num text-[11.5px] font-semibold ${q.on ? "text-emerald-700" : "text-ink-dim"}`}>{q.time}</span>
        </div>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------
   3D-style illustrations for the Devices and Printer cards. Drawn in
   CSS (gradients for light, layered shadows for depth, a little
   perspective) and sized in cqw so each scales with its card.
   --------------------------------------------------------------- */

const alu = "linear-gradient(180deg,#e9e7ea 0%,#c9c6cb 55%,#a9a6ac 100%)";
const glass = "linear-gradient(135deg,rgba(255,255,255,.55) 0%,rgba(255,255,255,0) 42%)";

function MiniScreen({ cols = 3 }: { cols?: number }) {
  return (
    <div className="flex h-full flex-col gap-[1.2cqw] bg-white p-[1.6cqw]">
      <div className="flex items-center justify-between">
        <span className="h-[1.4cqw] w-[30%] rounded-full bg-pink-200" />
        <span className="h-[1.4cqw] w-[14%] rounded-full bg-pink-500" />
      </div>
      <div className="grid flex-1 gap-[1cqw]" style={{ gridTemplateColumns: `repeat(${cols},1fr)` }}>
        {Array.from({ length: cols * 2 }).map((_, i) => (
          <span
            key={i}
            className={`rounded-[0.8cqw] ${i === 0 || i === cols + 1 ? "bg-pink-100 ring-[0.25cqw] ring-pink-400" : "bg-[#f3eff1]"}`}
          />
        ))}
      </div>
      <span className="h-[3cqw] rounded-[0.8cqw] bg-gradient-to-r from-pink-500 to-pink-600" />
    </div>
  );
}

export function DevicesArt() {
  return (
    <div className="relative aspect-[2/1] w-full [container-type:inline-size]" role="img" aria-label="EasyPOS ကို laptop၊ tablet နဲ့ ဖုန်းမှာ သုံးနေပုံ">
      {/* floor shadow */}
      <div aria-hidden className="absolute bottom-[6%] left-[10%] h-[9%] w-[80%] rounded-[50%] bg-black/20 blur-[3cqw]" />

      {/* laptop */}
      <div className="absolute bottom-[11%] left-[22%] w-[56%]" style={{ transform: "perspective(120cqw) rotateX(6deg)" }}>
        <div className="rounded-t-[2.2cqw] bg-[#18151a] p-[1.3cqw] shadow-[0_3cqw_5cqw_-2cqw_rgba(0,0,0,.45)]">
          <div className="relative aspect-[16/10] overflow-hidden rounded-[0.8cqw]">
            <MiniScreen cols={4} />
            <div aria-hidden className="absolute inset-0" style={{ background: glass }} />
          </div>
        </div>
        <div className="relative mx-[-8%] h-[3cqw] rounded-b-[2.4cqw]" style={{ background: alu, boxShadow: "0 1.6cqw 2.4cqw -1cqw rgba(0,0,0,.35)" }}>
          <span className="absolute left-1/2 top-0 h-[1cqw] w-[16%] -translate-x-1/2 rounded-b-[1cqw] bg-black/15" />
        </div>
      </div>

      {/* tablet (left, tilted toward us) */}
      <div
        className="absolute bottom-[9%] left-[4%] w-[30%]"
        style={{ transform: "perspective(80cqw) rotateY(18deg) rotateZ(-3deg)", transformOrigin: "right center" }}
      >
        <div className="rounded-[2.4cqw] bg-[#1d1a1e] p-[1.2cqw] shadow-[-1.6cqw_2.6cqw_4cqw_-1.6cqw_rgba(0,0,0,.5)]">
          <div className="relative aspect-[4/3] overflow-hidden rounded-[1.2cqw]">
            <MiniScreen cols={3} />
            <div aria-hidden className="absolute inset-0" style={{ background: glass }} />
          </div>
        </div>
      </div>

      {/* phone (right, front) */}
      <div
        className="absolute bottom-[7%] right-[8%] w-[15%]"
        style={{ transform: "perspective(80cqw) rotateY(-16deg) rotateZ(4deg)", transformOrigin: "left center" }}
      >
        <div className="rounded-[3cqw] bg-[#1d1a1e] p-[0.8cqw] shadow-[1.6cqw_2.6cqw_4cqw_-1.4cqw_rgba(0,0,0,.55)]">
          <div className="relative aspect-[9/19] overflow-hidden rounded-[2.4cqw] bg-white px-[1.4cqw] pt-[3.4cqw]">
            <span className="block h-[1.2cqw] w-[60%] rounded-full bg-pink-200" />
            <span className="num mt-[1cqw] block text-[2.6cqw] font-bold text-pink-950">482,500</span>
            <svg viewBox="0 0 40 30" className="mt-[1cqw] h-[10cqw] w-full" preserveAspectRatio="none" aria-hidden>
              <path d="M0 26 L8 20 L16 22 L24 12 L32 14 L40 3" fill="none" stroke="#e81f63" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
            <div aria-hidden className="absolute inset-0" style={{ background: glass }} />
          </div>
        </div>
      </div>
    </div>
  );
}

export function PrinterArt() {
  return (
    <div className="relative aspect-[2/1] w-full [container-type:inline-size]" role="img" aria-label="Bluetooth slip printer ကနေ ဘောက်ချာ ထွက်လာပုံနဲ့ ဖုန်းကနေ ပုံအဖြစ် ပို့ပုံ">
      <div aria-hidden className="absolute bottom-[6%] left-[14%] h-[9%] w-[58%] rounded-[50%] bg-black/20 blur-[3cqw]" />

      {/* receipt coming out of the printer */}
      <div className="lp-receipt absolute bottom-[34%] left-[27%] w-[30%] origin-bottom">
        <div className="perforate bg-white px-[2.2cqw] pb-[2.6cqw] pt-[2.6cqw] shadow-[0_1.6cqw_3cqw_-1.6cqw_rgba(0,0,0,.35)]">
          <p className="text-center text-[1.7cqw] font-bold text-pink-950">easyPOS</p>
          <span className="mx-auto mt-[0.8cqw] block h-[0.8cqw] w-[50%] rounded-full bg-black/10" />
          <div className="mt-[1.6cqw] space-y-[0.9cqw] border-t border-dashed border-black/15 pt-[1.4cqw]">
            {[70, 55, 62].map((w, i) => (
              <div key={i} className="flex justify-between">
                <span className="h-[0.9cqw] rounded-full bg-black/15" style={{ width: `${w}%` }} />
                <span className="h-[0.9cqw] w-[18%] rounded-full bg-black/20" />
              </div>
            ))}
          </div>
          <div className="mt-[1.6cqw] flex items-center justify-between border-t border-dashed border-black/15 pt-[1.4cqw]">
            <span className="text-[1.4cqw] text-ink-dim">စုစုပေါင်း</span>
            <span className="num text-[2cqw] font-bold text-pink-950">16,000</span>
          </div>
        </div>
      </div>

      {/* printer body */}
      <div className="absolute bottom-[12%] left-[18%] w-[48%]">
        {/* top lid with paper slot */}
        <div
          className="relative h-[8cqw] rounded-t-[3cqw]"
          style={{ background: "linear-gradient(180deg,#fdfcfd 0%,#e6e3e7 100%)", transform: "perspective(60cqw) rotateX(28deg)", transformOrigin: "bottom" }}
        >
          <span className="absolute left-[16%] right-[16%] top-[42%] h-[1cqw] rounded-full bg-[#2a2629]" />
        </div>
        {/* front */}
        <div
          className="relative h-[13cqw] rounded-b-[2.6cqw]"
          style={{ background: "linear-gradient(180deg,#f4f2f5 0%,#d8d5da 100%)", boxShadow: "0 2.6cqw 4cqw -2cqw rgba(0,0,0,.45), inset 0 0.3cqw 0 rgba(255,255,255,.8)" }}
        >
          <span className="absolute bottom-[22%] left-[8%] h-[2.4cqw] w-[2.4cqw] rounded-full bg-pink-500 shadow-[0_0_1.6cqw_rgba(232,31,99,.7)]" />
          <span className="absolute bottom-[26%] left-[16%] text-[1.5cqw] font-semibold tracking-wide text-black/35">BT · 58mm</span>
          <span className="absolute bottom-[22%] right-[8%] h-[2.6cqw] w-[9%] rounded-full bg-black/10" />
        </div>
      </div>

      {/* phone sharing the voucher as an image */}
      <div className="absolute bottom-[12%] right-[9%] w-[16%]" style={{ transform: "perspective(80cqw) rotateY(-14deg) rotateZ(5deg)" }}>
        <div className="rounded-[3cqw] bg-[#1d1a1e] p-[0.8cqw] shadow-[1.6cqw_2.6cqw_4cqw_-1.4cqw_rgba(0,0,0,.55)]">
          <div className="relative aspect-[9/19] overflow-hidden rounded-[2.4cqw] bg-[#f4f1f3] px-[1.2cqw] pt-[3.6cqw]">
            <div className="ml-auto w-[85%] rounded-[1.4cqw] rounded-br-[0.4cqw] bg-white p-[0.8cqw] shadow-sm">
              <div className="h-[9cqw] rounded-[0.8cqw] bg-gradient-to-b from-pink-50 to-white ring-1 ring-pink-100" />
            </div>
            <span className="mt-[1cqw] ml-auto block w-fit rounded-full bg-pink-500 px-[1.2cqw] py-[0.4cqw] text-[1.3cqw] font-semibold text-white">
              ပို့ပြီး ✓
            </span>
            <div aria-hidden className="absolute inset-0" style={{ background: glass }} />
          </div>
        </div>
      </div>
    </div>
  );
}
