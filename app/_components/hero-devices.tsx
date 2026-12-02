const tiles = [
  { name: "ဆံပင်ညှပ်", price: "5,000", qty: 1 },
  { name: "မုတ်ဆိတ်ရိတ်", price: "2,500", qty: 1 },
  { name: "ခေါင်းလျှော်", price: "3,000" },
  { name: "ဆေးဆိုး", price: "18,000" },
  { name: "Hair wax", price: "8,500", qty: 1, low: true },
  { name: "ခေါင်းနှိပ်", price: "6,000" },
];

const lines = [
  ["ဆံပင်ညှပ်", "5,000"],
  ["မုတ်ဆိတ်ရိတ်", "2,500"],
  ["Hair wax", "8,500"],
];

/* Static, flat marketing mockup: tablet sell screen + phone summary. */
export function HeroDevices() {
  return (
    <div className="relative mx-auto w-full max-w-[600px] pb-10 pl-6 sm:pl-10">
      {/* tablet */}
      <div className="rounded-[28px] bg-pink-950 p-2.5 shadow-[0_50px_90px_-40px_rgba(28,4,16,.6)]">
        <div className="grid grid-cols-[1fr_40%] gap-2.5 rounded-[20px] bg-white p-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="mm-body text-[10px] text-ink-dim">ဒီနေ့ ပန်းတိုင်</span>
              <span className="tnum text-[10px] font-semibold">68%</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-pink-100">
              <span className="block h-full w-[68%] rounded-full bg-action" />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {tiles.map((t) => (
                <div
                  key={t.name}
                  className={`relative flex min-h-[62px] flex-col justify-between rounded-[10px] p-2 ${
                    t.qty
                      ? "bg-pink-50 ring-[1.5px] ring-action"
                      : "bg-[#FBFAF9] ring-1 ring-black/[.06]"
                  }`}
                >
                  <span className="mm-body text-[10px] font-medium leading-tight">
                    {t.name}
                  </span>
                  <span className="tnum text-[12px] font-bold">{t.price}</span>
                  {t.qty ? (
                    <span className="tnum absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-action text-[9px] font-bold text-white">
                      {t.qty}
                    </span>
                  ) : null}
                </div>
              ))}
            </div>
          </div>

          <div className="perforate flex flex-col bg-paper px-3 pt-4 text-paper-ink">
            <b className="display text-[11px]">Ticket #214</b>
            <span className="mm-body text-[9px] text-paper-dim">ကုလားထိုင် ၂</span>
            <hr className="my-2 border-t border-dashed border-paper-rule" />
            {lines.map(([n, a]) => (
              <div key={n} className="flex justify-between gap-2 py-0.5 text-[10px]">
                <span className="mm-body">{n}</span>
                <span className="tnum font-semibold">{a}</span>
              </div>
            ))}
            <hr className="my-2 border-t border-dashed border-paper-rule" />
            <div className="flex items-baseline justify-between">
              <span className="mm-body text-[9px] text-paper-dim">ပေါင်း</span>
              <span className="amount text-[17px]">16,000</span>
            </div>
            <span className="mm-body mb-3 mt-auto rounded-[7px] bg-action py-1.5 text-center text-[10px] font-semibold text-white">
              ငွေယူမည်
            </span>
          </div>
        </div>
      </div>

      {/* phone */}
      <div className="float-slow absolute bottom-0 left-0 w-[30%] min-w-[120px] rounded-[22px] bg-pink-950 p-1.5 shadow-[0_40px_60px_-28px_rgba(28,4,16,.7)]">
        <div className="rounded-[17px] bg-white px-3 pb-4 pt-5">
          <span className="mm-body text-[9px] text-ink-dim">ဒီနေ့ ဝင်ငွေ</span>
          <p className="amount mt-0.5 text-[17px] leading-none">482,500</p>
          <div className="mt-3 flex h-8 items-end gap-1">
            {[30, 48, 38, 62, 55, 74, 100].map((h, i) => (
              <span
                key={i}
                style={{ height: `${h}%` }}
                className={`flex-1 rounded-t-[2px] ${h === 100 ? "bg-action" : "bg-pink-100"}`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* chips */}
      <span className="float mm-body absolute -top-4 right-4 flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-[12px] font-semibold shadow-[0_18px_36px_-16px_rgba(28,4,16,.45)] ring-1 ring-line">
        <span className="grid h-4 w-4 place-items-center rounded-full bg-action text-[9px] text-white">✓</span>
        ငွေရပြီ · 16,000
      </span>
      <span className="float-slow mm-body absolute -right-2 bottom-16 rounded-full bg-white px-3.5 py-2 text-[12px] font-semibold text-pink-text shadow-[0_18px_36px_-16px_rgba(28,4,16,.45)] ring-1 ring-line sm:-right-6">
        🔥 ၁၂ ရက်ဆက်
      </span>
    </div>
  );
}
