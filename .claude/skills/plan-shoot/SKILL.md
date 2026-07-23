---
name: plan-shoot
description: Turn a weather forecast into a shooting plan — what to shoot, when, and with what exposure bias. Use when the user asks what to shoot, wants a photo plan for a day or trip, or mentions weather in a photography context.
---

# Plan Shoot

Weather decides the genre; the plan assigns it.

## Steps

1. **Fetch the forecast** from met.no (no key, but User-Agent is mandatory):
   ```bash
   curl -s -H "User-Agent: magnus-photo-planner/1.0 magnus.rodseth@gmail.com" \
     "https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=<lat>&lon=<lon>"
   ```
   Aggregate per day with jq: temp min/max, mean `cloud_area_fraction`, precipitation, max wind. **Gotcha**: only the first ~48h carry `next_1_hours`; later entries only `next_6_hours`, so sum the 6-hour precipitation for far days or rain silently under-counts.
2. **Map conditions to genre**:
   - **Overcast (cloud > ~90%)** = giant softbox: people, color, detail. Best portrait light there is. Keep the featureless sky out of frame; when it sneaks in, −0.3 to −0.7 EV with zebras on
   - **Partly clear** = landscape days: golden hour morning and evening, side/backlight, the frames where sky belongs in the composition
   - **Rain/wind** = sea drama with fast shutter, window-light portraits indoors, rain on glass
   - **Snow** = +1 to +2 EV, the meter lies hardest here
3. **Deliver** a per-day table (conditions → shooting plan) plus the single habit to practice, drawn from the current week's practice plan in the vault (`RX100 III - Øvingsplan Uke 1` or its successor).

Exposure doctrine behind the biases: the rx100-settings skill.
