const items = [
  { name: "ဆံပင်ညှပ် — ယောက်ျား", price: "5,000", qty: 1 },
  { name: "မုတ်ဆိတ် ရိတ်", price: "2,500", qty: 1 },
  { name: "ဆံပင်လျှော် + အခြောက်ခံ", price: "3,000" },
  { name: "ဆံပင် ဆေးဆိုးခြင်း", price: "18,000" },
  { name: "Hair wax 100g", price: "8,500", low: true },
  { name: "ခေါင်း အနှိပ် ၁၅ မိနစ်", price: "6,000" },
];

const lines = [
  { name: "ဆံပင်ညှပ် — ယောက်ျား", meta: "× 1 · ကိုမြတ်", amount: "5,000" },
  { name: "မုတ်ဆိတ် ရိတ်", meta: "× 1 · ကိုမြတ်", amount: "2,500" },
  { name: "Hair wax 100g", meta: "× 1", amount: "8,500" },
];

/* Static marketing preview of the sell screen. Not the real POS. */
export function PosPreview() {
  return (
    <div className="overflow-hidden rounded-[22px] bg-white p-3 shadow-[0_40px_90px_-50px_rgba(28,4,16,.55)] ring-1 ring-black/5 sm:p-4">
      <div className="grid gap-3 sm:gap-4 lg:grid-cols-[1fr_300px]">
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3">
                <span className="mm-body text-[11px] text-ink-dim">
                  ဒီနေ့ ပန်းတိုင်
                </span>
                <span className="tnum text-[11px] font-semibold">
                  ၂၉၃,၀၀၀ / ၄၃၀,၀၀၀
                </span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-brand-100">
                <span className="block h-full w-[68%] rounded-full bg-action" />
              </div>
            </div>
            <span className="mm-body whitespace-nowrap rounded-full bg-brand-50 px-3 py-1.5 text-[11px] font-semibold text-brand-text">
              🔥 ၁၂ ရက်ဆက်
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {items.map((it) => (
              <div
                key={it.name}
                className={`relative flex min-h-[92px] flex-col justify-between rounded-[12px] p-3 ${
                  it.qty
                    ? "bg-brand-50 ring-[1.5px] ring-action"
                    : "bg-[#FBFAF9] ring-1 ring-black/[.06]"
                }`}
              >
                <span className="mm-body text-[12.5px] font-medium">
                  {it.name}
                </span>
                <span className="tnum text-[17px] font-bold">
                  {it.price}
                  <small className="ml-1 text-[10px] font-medium text-ink-dim">
                    MMK
                  </small>
                </span>
                {it.qty ? (
                  <span className="tnum absolute -right-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full bg-action text-xs font-bold text-on-action">
                    {it.qty}
                  </span>
                ) : null}
                {it.low ? (
                  <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full border-2 border-brand-300" />
                ) : null}
              </div>
            ))}
          </div>
        </div>

        {/* Receipt. Neutral paper grey — the customer leaning over the
            counter should read it as a printed slip, not as a UI panel. */}
        <aside className="perforate flex flex-col bg-paper px-5 pt-6 text-paper-ink">
          <div className="flex items-start justify-between">
            <span>
              <b className="display text-[15px]">Ticket #214</b>
              <span className="mm-body block text-[11px] text-paper-dim">
                ကုလားထိုင် ၂
              </span>
            </span>
            <span className="tnum text-[11px] text-paper-dim">၁၄:၂၆</span>
          </div>

          <hr className="my-3.5 border-t border-dashed border-paper-rule" />

          {lines.map((l) => (
            <div
              key={l.name}
              className="flex justify-between gap-3 py-1.5 text-[12.5px]"
            >
              <span className="mm-body">
                {l.name}
                <em className="block text-[10.5px] not-italic text-paper-dim">
                  {l.meta}
                </em>
              </span>
              <span className="tnum font-semibold">{l.amount}</span>
            </div>
          ))}

          <hr className="my-3.5 border-t border-dashed border-paper-rule" />

          <div className="mm-body flex justify-between py-0.5 text-[12.5px]">
            <span>ပေါင်း</span>
            <span className="tnum font-semibold">16,000</span>
          </div>
          <div className="mm-body flex justify-between py-0.5 text-[12.5px]">
            <span>လျှော့ ၅%</span>
            <span className="tnum font-semibold">−800</span>
          </div>

          <div className="mt-7 flex items-baseline justify-between lg:mt-auto">
            <span className="mm-body text-[11px] text-paper-dim">
              ကောက်ရမည်
            </span>
            <span className="amount text-[28px]">15,200</span>
          </div>

          <div className="mm-body flex items-center gap-2 pb-1 pt-2 text-[10.5px] text-paper-dim">
            ကိုမြတ် · commission 3,040
          </div>

          <div className="flex gap-2 pb-5 pt-3">
            <span className="mm-body flex-[1.8] rounded-[10px] bg-action py-3 text-center text-[13.5px] font-semibold text-on-action">
              ပိုက်ဆံ ကောက်
            </span>
            <span className="mm-body flex-1 rounded-[10px] bg-paper-2 py-3 text-center text-[13.5px] font-semibold">
              ဖွင့်ထား
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}
