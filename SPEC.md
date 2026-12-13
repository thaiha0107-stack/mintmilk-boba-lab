# MintMilk Boba Lab RPG — Architecture & Expansion Specification (`SPEC.md`)

## 1. Overview
**MintMilk Boba Lab RPG** is a mobile-first vertical EdTech web game combining tactile boba tea crafting with **English Grade 10 (Global Success)** mastery, café business simulation, delivery logistics, and adaptive mistake review.
- **Target Viewport**: Portrait mobile (`390×844` baseline, full `100dvh` inside a centered `max-w-[430px]` phone frame on larger screens).
- **Layout Split**:
  - **Top 40% (`CafeScene25D`)**: 2.5D Pixar Pastel Mint-Pink café interior with depth (oak wood grain floor with drop shadows, mint subway tile walls, cream-wood round tables with pastel-pink cushioned seats, Poke PNG mascot with dynamic expressions, **17 purchasable `public/decor/*.png` decorations**, Neon Sign, Mistake Notebook badge, and non-blocking BobaGo notification pill).
  - **Bottom 60%**: Dynamic phase workspace (`MorningSupplyPanel`, `MenuUnlockPanel`, `EnglishQuizPanel`, `CraftingCounter`, `BobaGoPanel`, `ServeResult`, and `DaySummaryModal`).

---

## 2. Tech Stack
- **Framework**: React 18 + Vite
- **Styling**: Tailwind CSS + custom 2.5D CSS gradients/keyframes + PNG Poke mascot (`public/poke/*.png`) & 17 PNG café decor assets (`public/decor/*.png`) + inline SVG characters
- **Icons**: `lucide-react`
- **Audio**: Zero-asset procedural Web Audio API synthesizer (`src/utils/sound.js`)
- **Persistence**: `localStorage` under key `mintmilk_boba_lab_rpg_v1` (backward-compatible migration across Phase 1 → 2 → 3)

---

## 3. State Machine & Curriculum Engine (`App.jsx`, `src/utils/questionPool.js`)
```
[MORNING_TOPIC (Grade 10/11/12 + Multi-Unit Picker)] ──► [MORNING_SUPPLY] ──► [MENU_UNLOCK (Tier 1:5 / Tier 2:8 / Tier 3:10 Qs)] ──► [CAFÉ SHIFT OPEN]
                                                                                                                                           │
        ┌──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┴───────────────────────────────┐
        ▼                                                                                                                                                                  ▼
 [WALK-IN ORDER_QUIZ] ──(~20% chance)──► [RANDOM_EVENT Popup]                                                                                                       [BOBAGO DELIVERY]
   │  (Spoken English order visible while crafting; wrong -> Mistake Notebook)                                                                                      (Non-blocking pill;
   ▼                                                                                                                                                                 Anh Bảo D1-5 /
 [CRAFTING] ── 6 tactile steps (with spoken order bubble, animated tea pour & 2.5D topping tray):                                                                   Chị Hà D6+, timer,
   │           1. Cup Stack (S/M/L)  2. Milk Tea & Pour                                                                                                              1-Q pool check,
   │           3. Sugar (0/50/70/100%) 4. 2.5D Topping Tray                                                                                                          Basket drag/tap,
   │           5. Ice (No/Less/Normal/Extra)  6. Poke Seal                                                                                                           English Review!)
        │
        ▼ End of Day
 [DAY_SUMMARY] (P&L + Grandma Boba 30k loan + Shop & 17 2.5D Decor PNGs)
```

### 3.4 Question Bank & Anti-Duplication Engine (`src/data/grade10.js`, `grade11.js`, `grade12.js`, `src/utils/questionPool.js`)
- **Decoupled Day vs. Study Unit**: Café `Day 1–10` tracks business/story progression (e.g., Ms. Star on Day 10, Chị Hà from Day 6), while **Today's Study Focus** lets students choose **Grade 10, 11, or 12** and select **1 or multiple Units** (with live question counts and `CSV` source badges).
- **CSV Question Bank (`public/questions/`) & Manifest (`public/questions/manifest.json`)**:
  - `initCsvQuestionBank()` (`src/utils/questionBankStore.js`) fetches `public/questions/manifest.json` on app startup and parses every listed UTF-8 `.csv` file via `src/utils/csvParser.js` (RFC-4180 quoted commas, BOM-safe) into `grade`/`unit` buckets (`choice`, `fill`, `letters` single-word scramble, `arrange` sentence scramble, `listen` MCQ or dictation).
  - `TeacherQuestionBankModal.jsx` (`Teacher: Question Bank`) displays loaded manifest files + row counts, allows quick pasting or `.csv` file upload into `localStorage` (`mintmilk_teacher_csv_questions_v1`), and merges with `public/questions/` using automatic signature deduplication (`buildDedupSignature`).
- **360+ Question Bank**: 10 Units × 12+ Questions per Grade across **Grades 10, 11, and 12** (with CSV units seamlessly replacing/extending built-in unit banks).
- **Tiered Menu Unlock Challenges (`MenuUnlockPanel.jsx`)**:
  - **Tier 1 (Basic)**: `5` questions (`choice`, `fill`), `>= 80%` (`4/5`) to unlock.
  - **Tier 2 (Premium)**: `8` questions (`choice`, `fill`, `arrange`, `letters`), `>= 80%` (`7/8`) to unlock.
  - **Tier 3 (Special)**: `10` questions (`choice`, `fill`, `arrange`, `letters`, `listen`), `>= 80%` (`8/10`) to unlock.
- **Anti-Duplication Rules (`mintmilk_question_pool_v1` in `localStorage`)**:
  - `usedTodayIds`: Never repeats any question already asked during the current day across walk-in orders, BobaGo orders, and unlock challenges.
  - `completedQuestionIds`: Tracks questions answered correctly across days and prioritizes uncompleted items first.
  - When 100% of a Unit's questions are completed, automatically resets that Unit's completion list and prioritizes questions from **Poke's Mistake Notebook** first.

### 3.1 Poke's Mistake Notebook (`MistakeNotebookModal.jsx`)
- Automatically captures any wrong answer from `EnglishQuizPanel`, `MenuUnlockPanel`, or `RandomEventModal` with `wrongCount` and Vietnamese explanation.
- Corner notebook button in `CafeScene25D` displays a red count badge when `mistakes.length > 0`.
- Re-answering correctly awards `+15,000` coins & `+20` EXP and marks the item **"Đã khắc phục"** (removes from active mistakes).

### 3.2 Random Events (`src/data/randomEvents.js`, `RandomEventModal.jsx`)
- ~20% trigger probability per turn across 5 scenarios (100% English dialogue, Vietnamese explanation):
  1. KOL demanding free drinks (`kol_freebie`)
  2. Customer faking stomachache to avoid paying (`fake_stomachache`)
  3. Girl spotting boyfriend with another girl (`couple_drama` — gentle, school-appropriate)
  4. Foreign tourist asking for drink & directions (`tourist_guide`)
  5. Surprise hygiene inspector (`hygiene_inspector`)

### 3.3 BobaGo Delivery Mode (`src/data/bobaGoData.js`, `BobaGoPanel.jsx`)
- Compact, non-blocking BobaGo order alert pill sits inside the café header/floor boundary without obscuring the crafting counter.
- Orders include English customer notes (e.g., *0% sugar*, *No ice*, *Extra topping*).
- After sealing the Poke lid, players drag or tap to place the cup into the **BobaGo Basket** before the shipper countdown expires (**Anh Bảo** on Days 1–5; **Chị Hà** from Day 6 / Unit 6). Late delivery deducts 1★.
- Completed deliveries receive an English customer review and 3 polite-reply choices to protect café Reputation (`reputation`: 0–100).

---

## 4. Data Schema Additions (`src/utils/storage.js`)
```js
{
  ...phase2Fields,
  reputation: number,          // Starts at 100 (0..100)
  resolvedMistakesCount: number,
  mistakes: [
    {
      id: string,
      source: 'Order Quiz' | 'Menu Unlock' | 'Random Event',
      type: string,
      prompt: string,
      questionData: object,
      explanationVi: string,
      wrongCount: number,
      lastWrongAt: number,
    }
  ],
}
```
