# CHAPTER 19 — MY BIRTHDAY UNIVERSE 🎀
**19th Birthday — December 5, 2026**  
**Recipient & Birthday Girl:** Ramashree (`vrama1226@gmail.com`)

---

## 🌸 Complete 9-Page Structure
1. **Page 1 — Home Page:** Original `save.html` home page preserved.
2. **Page 2 — Welcome Page 💗:** Visitor's Name (required) & Relationship with Me (required).
3. **Page 3 — The Heart Page ❤️:** 5 meaningful reflective questions (required).
4. **Page 4 — Memory Lane 📸:** 4 scrapbook Polaroid memory questions (required).
5. **Page 5 — How You See Me 🦋:** 5 perception, character, and growth questions (required).
6. **Page 6 — Our Relationship 💞:** 5 bond questions (required).
7. **Page 7 — Just For Fun 🎀:** Color personality picker, song reminder, movie character, nickname, and day activity selector (required).
8. **Page 8 — A Letter for My 19th Birthday 💌:** Personal letter (required), birthday wishes (required), and optional final note.
9. **Page 9 — The Thank You & Final Surprise Page 🌷:** Heartfelt thank you message, live Google Sheets + Gmail confirmation status, and interactive "Unlock the Birthday Surprise 💗" reveal (unlocked after confirmed delivery).

---

## 🔗 Connected Backend URL
`script.js` is connected directly to your deployed Google Apps Script Web App URL:
`https://script.google.com/macros/s/AKfycbyOeqITfqW3Gf8GfxQEiFlHi751H_sXkkVU1NP-FVhvxz495Ksmaj1UAaSGrevsH5r0/exec`

### Updating Your Apps Script (`Code.gs`)
The updated `Code.gs` file in this folder adds:
- Automatic reuse/creation of spreadsheet **`Chapter 19 Birthday Website Responses`** and tab **`BirthdayResponses`**.
- Storage of `Submission ID`, `Submission Date (IST)`, `Submission Time (IST)`, `Email Delivery Status`, and all answers from Pages 2–9 in one row.
- Email retry using the same `Submission ID` without creating duplicate spreadsheet rows.

To push these `Code.gs` updates to your deployed `/exec` URL:
1. Open your Google Apps Script project for this deployment.
2. Replace the code with the contents of `Code.gs` from this folder and save (`Ctrl + S`).
3. Click **Deploy** → **Manage deployments** → Edit (pencil icon) → Version: **New version** → **Deploy** (authorize Drive/Sheets/Gmail permissions if prompted).
