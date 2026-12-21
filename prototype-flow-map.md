# RE:SET prototype flow map (not yet wired in Figma)

Figma file: https://www.figma.com/design/pQFCnIievpjr02MNN0THCP (Screens page)

Status: wiring was blocked by the Figma MCP call limit on the Starter plan. Nothing has been written to the file yet. This map is the plan to apply once calls are available again (or to click through by hand in Figma's Prototype tab).

Screen node IDs: 01 Onboarding `4:3` · 02 Home `4:88` · 03 Today `4:211` · 04 Quick add `6:107` · 05 Lock screen `6:230` · 06 Why skip `6:271` · 07 Daily Reset 1 `7:212` · 08 Daily Reset 2 `7:283` · 09 Fresh Start `7:350` · 10 Focus `8:232` · 11 Purchase Pause `8:277` · 12 Insights `8:344`

All triggers are On click. Transitions: forward = Push left 300 ms ease-out, back = Push right, tab = Dissolve 200 ms, sheet open = Move in from bottom, sheet close = Move out to bottom.

| From | Control | To |
|---|---|---|
| 01 Onboarding | Continue, Skip for now | 02 Home |
| 02 Home | Just start · 5 min | 10 Focus |
| 02 Home | Review (missed strip) | 07 Daily Reset 1 |
| 02 / 03 / 12 | Tab bar Home, Today, Insights | 02, 03, 12 |
| 02 / 03 / 12 | Centre + button | 04 Quick add (sheet) |
| 04 Quick add | Close, Save expense | 02 Home |
| 05 Lock screen | Done | 02 Home |
| 05 Lock screen | Shrink | 10 Focus |
| 05 Lock screen | Skip | 06 Why skip (sheet) |
| 06 Why skip | Do the 5-minute version | 10 Focus |
| 06 Why skip | Skip today | 03 Today |
| 07 Daily Reset 1 | Close | 02 Home |
| 07 Daily Reset 1 | Next · Set up tomorrow | 08 Daily Reset 2 |
| 08 Daily Reset 2 | Back | 07 Daily Reset 1 |
| 08 Daily Reset 2 | Close the day | 02 Home |
| 09 Fresh Start | Start fresh, Not now, Close | 02 Home |
| 10 Focus | Close, Finish session | 02 Home |
| 11 Purchase Pause | Back, Skip it, Move to savings goal | 02 Home |

Entry points (no in-app control leads here yet):
- 05 Lock screen: opened from a notification.
- 09 Fresh Start: shown on app open after several inactive days.
- 11 Purchase Pause: needs a trigger, for example a "Pause this purchase" action in Quick add for wants. Not designed yet.
