# Champion's Reasoning Mock Platform 2026 (Guidely-Style Exam Engine)

## Overview
A complete, responsive, offline-capable Reasoning Mock Platform built from the **Champion's Reasoning Rank File 2026 Master Question & Solution Bank** (66 Modules: 35 Prelims + 31 Mains, 2601 total questions including 42 author-crafted bonus questions).

## Key Features Included
1. **Full-Screen Mode**: One-click Full-Screen toggle (`⛶ Full Screen`) in the top bar for a distraction-free exam experience.
2. **Dark Mode & Light Mode**: Smooth theme switcher persisted automatically in `localStorage`.
3. **Two Modes of Practice**:
   - **Chapter-Wise Practice**: All 66 modules (`PRE-01` to `PRE-35` and `MAINS-01` to `MAINS-31`) with stage/topic filters, progress bars, and direct source PDF links.
   - **Mixed Mock Practice**: Pre-configured IBPS/SBI PO Prelims (35 Qs / 20 Mins), Mains (45 Qs / 45 Mins), Rapid Speed Booster (20 Qs / 12 Mins), Bonus Questions set, or custom question count, time limit, and topic selection.
4. **One-Time LocalStorage Sync & Non-Repeating Solved Questions**:
   - All default settings (`champions_mock_settings_v1`), solved question IDs (`champions_solved_ids_v1`), bookmarks (`champions_bookmarks_v1`), test history (`champions_test_history_v1`), and the question & solution bank (`champions_question_bank_v1`) are cached in `localStorage` in one single time.
   - Once a question is solved, its ID is recorded in `localStorage` and **never repeats** in future practice sessions (unless you explicitly click "Practice All" or reset your solved history).
5. **Detailed Step-by-Step Solutions & Final Diagrams**:
   - Every question includes its complete step-by-step reasoning derivation and reconstructed seating/puzzle arrangement diagram.
6. **Guidely Mock Platform Interface**:
   - Split-pane layout for puzzle sets (scrollable directions on the left, interactive question & options on the right).
   - Color-coded Question Palette (Answered, Not Answered, Not Visited, Marked for Review, Answered & Marked).
   - Per-question timer with live Speed Target indicator (`Super Fast`, `On Time`, `Speed Up`).
   - Built-in interactive **Rough Sheet / Scratchpad** drawing canvas.

## How to Run
- **Option 1 (Modular App)**: Open `index.html` in any modern browser (Chrome, Edge, Firefox, Safari).
- **Option 2 (Single-File Standalone)**: Open `champions_reasoning_mock_platform_standalone.html` directly in any browser.
