# EasyPOS — Motion & Progress System

Principle: **Calm ledger, loud progress.**
Money-moving screens behave like a bank. Progress screens behave like Strava.
The two never overlap on the same screen.

## Surface classification

Every screen is tagged `banking` or `progress`. No screen is both.

| banking | progress |
|---|---|
| Sell / cart / ticket | Shift close summary |
| Take payment, change due | Daily goal detail |
| Receipt detail, refund, void | Streak history |
| Product & price editing | Staff leaderboard |
| Reports, tax, exports | Achievements / badges |
| Settings, staff, permissions | Share card |

Exception, deliberately the only one: the POS top bar carries a **goal ring + streak chip**.
Read-only, no motion, muted color. It is a status indicator, not a reward.

## Token additions (on top of graphite + indigo)

```
--win:    #5FE3A1   /* achievement only — never on a button that moves money */
--flame:  #FF9A4D   /* streak only */
--indigo: #5B61FF   /* action — the only color a user taps to spend/charge */
--moss:   #5FA37F   /* paid / in stock */
```

Rule: `--win` and `--flame` are forbidden on `banking` surfaces except the top-bar
status chip. `--indigo` is forbidden on `progress` surfaces — nothing there is a
money action, so nothing there should look like one.

## Celebration triggers (the whole list)

| Trigger | Treatment | Frequency cap |
|---|---|---|
| Daily goal hits 100% | Ring completes + one confetti burst, 900ms, non-blocking | once per day |
| Shift close | Full summary screen: ring, badges, leaderboard, share CTA | once per shift |
| New record (day / week / month) | `★` badge on summary + toast | once per period |
| Streak 7 / 30 / 100 days | Badge + toast on first open that day | once per milestone |
| Staff hits 100 lifetime tickets | Toast to that staff member only | once ever |

Nothing else celebrates. Specifically **not** every completed sale.

## Forbidden

- Confetti or sound on individual sale completion.
- Any animation between "take payment" tap and the recorded result.
- Audio on by default. Shop floors are public; default off, opt-in per device.
- A celebration that blocks or delays the next ticket.
- Negative framing when a streak breaks or sales drop. Stay silent.

## Motion budget

| Context | Duration | Easing |
|---|---|---|
| Add item to ticket | 120ms | ease-out |
| Payment recorded → done state | 220ms | ease-out |
| Screen transition | 180ms | ease-in-out |
| Goal ring fill | 600ms | ease-out |
| Confetti burst | 900ms | — |

Everything respects `prefers-reduced-motion: reduce`: celebrations degrade to a
static badge plus the number, with no particles and no ring animation.

## Share card

- 1:1, dark graphite gradient, generated server-side as PNG for consistent fonts.
- Contains: shop name, date, total sales, goal %, ticket count, streak, 7-day bars,
  EasyPOS mark, "easyPOS နဲ့ မှတ်တမ်းတင်ထားသည်".
- Never contains: item-level prices, margins, staff pay, customer names.
  Competitors read Facebook too.
- This is the primary organic growth loop. Treat it as a product surface, not a feature.

## Open questions blocking data model

1. Daily goal: owner sets it manually, or derived from trailing 7-day average?
2. Leaderboard visible to staff, or owner only? (Visible = motivating for barbers,
   risky for retail staff on fixed wage.)
3. Streak definition: shop opened, or daily goal met? These produce very different
   behavior.
4. Commission: percentage per service, per staff, or flat per ticket?
