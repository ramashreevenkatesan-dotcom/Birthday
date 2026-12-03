
/**
 * CHAPTER 19 — MY BIRTHDAY UNIVERSE
 * Frontend Client Controller, 9-Page Validation & Google Sheets/Gmail Integration
 */

// ============================================================
// DEPLOYED GOOGLE APPS SCRIPT BACKEND URL
// ============================================================
const GOOGLE_SCRIPT_WEBAPP_URL = "https://script.google.com/macros/s/AKfycbzLN1_UsyKsNijDdLpEg9NcnfGcjHmJ7nubA4raFEj-6QEE1QMVow1FSa2CiQ4dGcyz/exec";

// Target Birthday: December 5, 2026, 00:00:00 IST (UTC+5:30)
const BIRTHDAY_DATE_UTC = new Date("2026-12-05T00:00:00+05:30").getTime();

// Navigation & submission state
let currentPage = 1;
const TOTAL_PAGES = 9;
let isSubmitting = false;
let hasSubmitted = false;

// Audio state
let audioCtx = null;
let gainNode = null;
let isMusicPlaying = false;
let isMusicStarting = false;
let musicTimer = null;
let usingLocalAudio = false;

// Required fields configuration per page (Pages 2–8)
const REQUIRED_PAGE_FIELDS = {
    2: ["visitor_name", "relationship"],
    3: ["heart_firstImpression", "heart_genuinelyLike", "heart_madeYouSmile", "heart_differentFromOthers", "heart_threeWords"],
    4: ["memory_favourite", "memory_relive", "memory_unexpectedlyHappy", "memory_unforgettable"],
    5: ["see_strongestQuality", "see_emotionalPractical", "see_behindSmile", "see_neverChange", "see_oneImprovement"],
    6: ["bond_meaning", "bond_comfortable", "bond_wishDidTogether", "bond_neverLose", "bond_alwaysWantedToTell"],
    7: ["fun_color", "fun_song", "fun_movieCharacter", "fun_nickname", "fun_dayChoice"],
    8: ["letter_body", "letter_wishes"]
};

// ============================================================
// INITIALIZATION
// ============================================================
document.addEventListener("DOMContentLoaded", () => {
    initCountdown();
    initProgressBar();

    // Clear an old completed submission if one remains in storage.
    if (getAnswer("submission_confirmed") === "true") {
        clearStoredSubmissionAnswers();
    }

    loadSavedAnswers();
    setupChoiceButtons();
    initMusicPlayer();
    initConfetti();
    setupLiveInputValidation();
    setupAutoplayUnlock();

    hasSubmitted = false;

    let targetPage = parseInt(
        sessionStorage.getItem("ch19_current_page") || "1",
        10
    );

    if (isNaN(targetPage) || targetPage < 1 || targetPage > TOTAL_PAGES) {
        targetPage = 1;
    }

    const firstIncomplete = findFirstIncompletePageBefore(targetPage);

    if (firstIncomplete !== null) {
        targetPage = firstIncomplete;
    }

    if (targetPage === 9 && !hasSubmitted) {
        targetPage = 8;
    }

    goToPage(targetPage);
});

// ============================================================
// NAVIGATION & PAGE VALIDATION SYSTEM
// ============================================================
function getMissingFieldsCount(pageNumber) {
    const requiredKeys = REQUIRED_PAGE_FIELDS[pageNumber];

    if (!requiredKeys || requiredKeys.length === 0) {
        return 0;
    }

    let missing = 0;

    for (const key of requiredKeys) {
        if (!getAnswer(key).trim()) {
            missing++;
        }
    }

    return missing;
}

function isPageValid(pageNumber) {
    return getMissingFieldsCount(pageNumber) === 0;
}

function findFirstIncompletePageBefore(targetPage) {
    for (let p = 2; p < targetPage; p++) {
        if (!isPageValid(p)) {
            return p;
        }
    }

    return null;
}

function allRequiredPagesValid() {
    for (let p = 2; p <= 8; p++) {
        if (!isPageValid(p)) {
            return p;
        }
    }

    return true;
}

function updateNextButtonState(pageNumber) {
    const nextBtn = document.getElementById(`btn-next-${pageNumber}`);
    const hintEl = document.getElementById(`hint-p${pageNumber}`);
    const missing = getMissingFieldsCount(pageNumber);
    const valid = missing === 0;

    if (nextBtn) {
        nextBtn.disabled = !valid;

        if (valid) {
            nextBtn.classList.remove("disabled-btn");

            const warn = document.getElementById(`validation-p${pageNumber}`);

            if (warn) {
                warn.style.display = "none";
            }
        } else {
            nextBtn.classList.add("disabled-btn");
        }
    }

    if (hintEl) {
        if (valid) {
            hintEl.textContent = "All required answers on this page are complete ✨";
            hintEl.classList.add("ready");
        } else {
            const word = missing === 1 ? "question" : "questions";

            hintEl.textContent =
                `${missing} required ${word} remaining on this page before you can continue.`;

            hintEl.classList.remove("ready");
        }
    }
}

function setupLiveInputValidation() {
    const allInputs = document.querySelectorAll(
        "input[data-key], textarea[data-key], select[data-key]"
    );

    allInputs.forEach(el => {
        el.addEventListener("input", () => {
            const key = el.getAttribute("data-key");

            if (key) {
                saveAnswer(key, el.value);
            }

            updateNextButtonState(currentPage);
        });

        el.addEventListener("change", () => {
            const key = el.getAttribute("data-key");

            if (key) {
                saveAnswer(key, el.value);
            }

            updateNextButtonState(currentPage);
        });
    });
}

function goToPage(pageNumber) {
    if (pageNumber < 1 || pageNumber > TOTAL_PAGES) {
        return;
    }

    saveCurrentPageInputs();

    for (let i = 1; i <= TOTAL_PAGES; i++) {
        const pageEl = document.getElementById(`page-${i}`);

        if (pageEl) {
            pageEl.classList.remove("active");
        }
    }

    const targetEl = document.getElementById(`page-${pageNumber}`);

    if (targetEl) {
        targetEl.classList.add("active");
    }

    currentPage = pageNumber;

    sessionStorage.setItem(
        "ch19_current_page",
        pageNumber.toString()
    );

    updateProgressIndicator(pageNumber);
    updateNextButtonState(pageNumber);

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}

function startBirthday() {
    if (!isMusicPlaying && !isMusicStarting) {
        toggleMusic();
    }

    goToPage(2);
}

function nextPage() {
    saveCurrentPageInputs();

    if (!isPageValid(currentPage)) {
        const warn = document.getElementById(
            `validation-p${currentPage}`
        );

        if (warn) {
            warn.style.display = "block";
            warn.scrollIntoView({
                behavior: "smooth",
                block: "center"
            });
        }

        updateNextButtonState(currentPage);
        return;
    }

    if (currentPage === 8) {
        const validationResult = allRequiredPagesValid();

        if (validationResult !== true) {
            goToPage(validationResult);

            const warn = document.getElementById(
                `validation-p${validationResult}`
            );

            if (warn) {
                warn.style.display = "block";
            }

            return;
        }

        openConfirmationModal();
        return;
    }

    if (currentPage < TOTAL_PAGES) {
        goToPage(currentPage + 1);
    }
}

function prevPage() {
    if (currentPage > 1) {
        goToPage(currentPage - 1);
    }
}

function updateProgressIndicator(pageNumber) {
    const textEl = document.getElementById("progressText");
    const fillEl = document.getElementById("progressBarFill");

    if (textEl) {
        textEl.textContent = `Page ${pageNumber} of ${TOTAL_PAGES}`;
    }

    if (fillEl) {
        const pct = (pageNumber / TOTAL_PAGES) * 100;
        fillEl.style.width = `${pct}%`;
    }
}

// ============================================================
// DATA PERSISTENCE & LOCAL RECOVERY
// ============================================================
const STORAGE_PREFIX = "ch19_answers_";

function saveAnswer(key, value) {
    try {
        localStorage.setItem(STORAGE_PREFIX + key, value || "");
    } catch (e) {
        console.warn("Storage write failed", e);
    }
}

function getAnswer(key) {
    try {
        return localStorage.getItem(STORAGE_PREFIX + key) || "";
    } catch (e) {
        return "";
    }
}

function saveCurrentPageInputs() {
    const pageEl = document.getElementById(`page-${currentPage}`);

    if (!pageEl) {
        return;
    }

    const fields = pageEl.querySelectorAll(
        "input[data-key], textarea[data-key], select[data-key]"
    );

    fields.forEach(f => {
        const key = f.getAttribute("data-key");

        if (key) {
            saveAnswer(key, f.value);
        }
    });
}

function loadSavedAnswers() {
    const allFields = document.querySelectorAll(
        "input[data-key], textarea[data-key], select[data-key]"
    );

    allFields.forEach(f => {
        const key = f.getAttribute("data-key");

        if (key) {
            const saved = getAnswer(key);

            if (saved !== "") {
                f.value = saved;
            }
        }
    });

    const funKeys = ["fun_color", "fun_dayChoice"];

    funKeys.forEach(k => {
        const savedVal = getAnswer(k);

        if (savedVal) {
            const opts = document.querySelectorAll(
                `.fun-option[data-key="${k}"]`
            );

            opts.forEach(opt => {
                if (opt.getAttribute("data-value") === savedVal) {
                    opt.classList.add("selected");
                }
            });
        }
    });
}

function getOrCreateSubmissionId() {
    let submissionId = getAnswer("submission_id");

    if (!submissionId) {
        submissionId =
            "CH19-" +
            Date.now().toString(36).toUpperCase() +
            "-" +
            Math.random().toString(36).substring(2, 6).toUpperCase();

        saveAnswer("submission_id", submissionId);
    }

    return submissionId;
}

function collectAllSubmissionData() {
    saveCurrentPageInputs();

    const submissionId = getOrCreateSubmissionId();
    const now = new Date();

    const formattedDate = now.toLocaleDateString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        year: "numeric"
    });

    const formattedTime = now.toLocaleTimeString("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
    }) + " IST";

    return {
        submissionId: submissionId,
        submissionDate: formattedDate,
        submissionTime: formattedTime,
        submissionTimestamp: `${formattedDate}, ${formattedTime}`,

        visitorName: getAnswer("visitor_name").trim(),
        relationship: getAnswer("relationship").trim(),

        heart_firstImpression: getAnswer("heart_firstImpression").trim(),
        heart_genuinelyLike: getAnswer("heart_genuinelyLike").trim(),
        heart_madeYouSmile: getAnswer("heart_madeYouSmile").trim(),
        heart_differentFromOthers: getAnswer("heart_differentFromOthers").trim(),
        heart_threeWords: getAnswer("heart_threeWords").trim(),

        memory_favourite: getAnswer("memory_favourite").trim(),
        memory_relive: getAnswer("memory_relive").trim(),
        memory_unexpectedlyHappy: getAnswer("memory_unexpectedlyHappy").trim(),
        memory_unforgettable: getAnswer("memory_unforgettable").trim(),

        see_strongestQuality: getAnswer("see_strongestQuality").trim(),
        see_emotionalPractical: getAnswer("see_emotionalPractical").trim(),
        see_behindSmile: getAnswer("see_behindSmile").trim(),
        see_neverChange: getAnswer("see_neverChange").trim(),
        see_oneImprovement: getAnswer("see_oneImprovement").trim(),

        bond_meaning: getAnswer("bond_meaning").trim(),
        bond_comfortable: getAnswer("bond_comfortable").trim(),
        bond_wishDidTogether: getAnswer("bond_wishDidTogether").trim(),
        bond_neverLose: getAnswer("bond_neverLose").trim(),
        bond_alwaysWantedToTell: getAnswer("bond_alwaysWantedToTell").trim(),

        fun_color: getAnswer("fun_color").trim(),
        fun_song: getAnswer("fun_song").trim(),
        fun_movieCharacter: getAnswer("fun_movieCharacter").trim(),
        fun_nickname: getAnswer("fun_nickname").trim(),
        fun_dayChoice: getAnswer("fun_dayChoice").trim(),

        letter_body: getAnswer("letter_body").trim(),
        letter_wishes: getAnswer("letter_wishes").trim(),
        letter_anythingElse: getAnswer("letter_anythingElse").trim(),

        page9Status: "Completed all 9 pages",
        honeypot: ""
    };
}

// ============================================================
// CHOICE BUTTON HANDLERS (PAGE 7)
// ============================================================
function selectFunOption(opt) {
    const key = opt.getAttribute("data-key");

    const siblings = document.querySelectorAll(
        `.fun-option[data-key="${key}"]`
    );

    siblings.forEach(s => s.classList.remove("selected"));
    opt.classList.add("selected");

    const val = opt.getAttribute("data-value");
    saveAnswer(key, val);

    const hiddenInput = document.getElementById(key);

    if (hiddenInput) {
        hiddenInput.value = val;
    }

    updateNextButtonState(currentPage);
}

function setupChoiceButtons() {
    const funOptions = document.querySelectorAll(".fun-option");

    funOptions.forEach(opt => {
        opt.addEventListener("click", () => {
            selectFunOption(opt);
        });

        opt.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                selectFunOption(opt);
            }
        });
    });
}

// ============================================================
// CLEAR ANSWERS AFTER SUCCESSFUL DELIVERY
// ============================================================
function clearStoredSubmissionAnswers() {
    try {
        const keysToRemove = [];

        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);

            if (key && key.startsWith(STORAGE_PREFIX)) {
                keysToRemove.push(key);
            }
        }

        keysToRemove.forEach(key => {
            localStorage.removeItem(key);
        });

        sessionStorage.removeItem("ch19_current_page");
    } catch (error) {
        console.warn(
            "Could not clear saved Chapter 19 answers:",
            error
        );
    }
}

function clearAnswerFieldsFromPage() {
    const fields = document.querySelectorAll(
        "input[data-key], textarea[data-key], select[data-key]"
    );

    fields.forEach(field => {
        if (field.type === "checkbox" || field.type === "radio") {
            field.checked = false;
        } else {
            field.value = "";
        }
    });

    document.querySelectorAll(".fun-option.selected").forEach(option => {
        option.classList.remove("selected");
    });

    document.querySelectorAll("[data-key].selected").forEach(option => {
        option.classList.remove("selected");
    });

    for (let page = 2; page <= 8; page++) {
        updateNextButtonState(page);
    }
}

function clearAnswersAfterSuccessfulDelivery() {
    clearAnswerFieldsFromPage();
    clearStoredSubmissionAnswers();
}

// ============================================================
// CONFIRMATION MODAL & GOOGLE SHEETS + GMAIL SUBMISSION
// ============================================================
function openConfirmationModal() {
    saveCurrentPageInputs();

    const modal = document.getElementById("confirmModal");
    const name = getAnswer("visitor_name") || "Special Friend";
    const nameEl = document.getElementById("modalVisitorName");

    if (nameEl) {
        nameEl.textContent = name;
    }

    if (modal) {
        modal.classList.add("active");
    }
}

function closeConfirmationModal() {
    const modal = document.getElementById("confirmModal");

    if (modal) {
        modal.classList.remove("active");
    }
}

function showAlreadySubmittedStatus() {
    const statusBox = document.getElementById("submissionStatusBox");
    const surpriseSection = document.getElementById("surpriseSection");
    const subId = getAnswer("submission_id");

    if (statusBox) {
        statusBox.innerHTML = `
            <div style="color: #641B3D; font-weight: bold; font-size: 16px;">
                💌 Delivered Successfully! ✨
            </div>
            <p style="margin-top: 5px; font-size: 13px;">
                Your answers have been saved to Google Sheets and sent to Ramashree's Gmail
                (<strong>vrama1226@gmail.com</strong>).
            </p>
            <p style="margin-top: 4px; font-size: 12px; color: #9A6B80;">
                Submission ID: <code>${subId}</code>
            </p>
        `;
    }

    if (surpriseSection) {
        surpriseSection.style.display = "block";
    }
}

async function confirmAndSubmit() {
    closeConfirmationModal();

    const incompletePage = allRequiredPagesValid();

    if (incompletePage !== true) {
        goToPage(incompletePage);

        const warn = document.getElementById(
            `validation-p${incompletePage}`
        );

        if (warn) {
            warn.style.display = "block";
        }

        return;
    }

    if (hasSubmitted) {
        goToPage(9);
        showAlreadySubmittedStatus();
        return;
    }

    if (isSubmitting) {
        return;
    }

    isSubmitting = true;
    goToPage(9);

    const statusBox = document.getElementById("submissionStatusBox");
    const surpriseSection = document.getElementById("surpriseSection");

    if (surpriseSection) {
        surpriseSection.style.display = "none";
    }

    if (statusBox) {
        statusBox.innerHTML = `
            <div style="font-size: 24px; margin-bottom: 8px;">
                💌 🌸 ✨
            </div>
            <strong style="color: var(--heading-main); font-size: 16px;">
                Saving to Google Sheets & sending to Ramashree's Gmail...
            </strong>
            <p style="font-size: 13px; color: var(--soft-text); margin-top: 5px;">
                Please wait while we confirm both Google Sheets storage and Gmail delivery.
            </p>
        `;
    }

    const payload = collectAllSubmissionData();

    try {
        const response = await fetch(GOOGLE_SCRIPT_WEBAPP_URL, {
            method: "POST",
            headers: {
                "Content-Type": "text/plain;charset=utf-8"
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            throw new Error(
                `HTTP ${response.status} (${response.statusText || "Request failed"})`
            );
        }

        const rawText = await response.text();
        let result;

        try {
            result = JSON.parse(rawText);
        } catch (parseErr) {
            throw new Error(
                "Backend returned an unexpected non-JSON response."
            );
        }

        isSubmitting = false;

        const sheetConfirmed =
            result.sheetSaved !== undefined
                ? Boolean(result.sheetSaved)
                : result.status === "success";

        const emailConfirmed =
            result.emailSent !== undefined
                ? Boolean(result.emailSent)
                : result.status === "success";

        if (
            result.status === "success" &&
            sheetConfirmed &&
            emailConfirmed
        ) {
            hasSubmitted = true;

            saveAnswer("submission_confirmed", "true");

            if (statusBox) {
                statusBox.innerHTML = `
                    <div style="color: #2e7d5b; font-weight: bold; font-size: 16px;">
                        💌 Saved & Delivered Successfully! ✨
                    </div>
                    <p style="margin-top: 6px; font-size: 13px;">
                        Your complete response has been saved in Google Sheets
                        and sent to Ramashree's Gmail
                        (<strong>vrama1226@gmail.com</strong>)!
                    </p>
                    <p style="margin-top: 4px; font-size: 12px; color: #9A6B80;">
                        Submission ID:
                        <code>${result.submissionId || payload.submissionId}</code>
                    </p>
                `;
            }

            if (surpriseSection) {
                surpriseSection.style.display = "block";
            }

            // Clear only after both Sheets and Gmail confirm success.
            clearAnswersAfterSuccessfulDelivery();

            triggerConfetti();

        } else {
            const detailMsg =
                result.message || "Submission could not be confirmed.";

            throw new Error(detailMsg);
        }

    } catch (err) {
        console.error("Submission error:", err);

        isSubmitting = false;
        hasSubmitted = false;

        if (surpriseSection) {
            surpriseSection.style.display = "none";
        }

        if (statusBox) {
            statusBox.innerHTML = `
                <div style="color: #bd2c69; font-weight: bold; font-size: 15px;">
                    ⚠️ Submission Not Confirmed
                </div>
                <p style="margin-top: 6px; font-size: 13px; color: #641B3D;">
                    ${escapeHtmlText(err.message || "Network or backend error occurred.")}
                </p>
                <p style="margin-top: 6px; font-size: 12px; color: var(--soft-text);">
                    Your answers are safely preserved locally
                    (ID: <code>${payload.submissionId}</code>).
                    Retrying uses the same Submission ID to avoid duplicate spreadsheet rows.
                </p>
                <div style="margin-top: 12px; display: flex; gap: 10px; justify-content: center; flex-wrap: wrap;">
                    <button type="button" class="btn-primary"
                        style="width: auto; padding: 8px 18px; font-size: 14px;"
                        onclick="confirmAndSubmit()">
                        Retry Delivery ↻
                    </button>
                    <button type="button" class="btn-secondary"
                        style="padding: 8px 16px; font-size: 14px;"
                        onclick="goToPage(8)">
                        ← Back to Letter
                    </button>
                </div>
            `;
        }
    }
}

function escapeHtmlText(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
}

// ============================================================
// SECRET BIRTHDAY SURPRISE (PAGE 9)
// ============================================================
function unlockBirthdaySurprise() {
    if (!hasSubmitted) {
        return;
    }

    const btn = document.getElementById("unlockSurpriseBtn");
    const container = document.getElementById("surpriseRevealedContainer");

    if (btn) {
        btn.style.display = "none";
    }

    if (container) {
        container.style.display = "block";
    }

    triggerConfetti();
    triggerFloatingBurst();
}

// ============================================================
// LIVE BIRTHDAY COUNTDOWN (DECEMBER 5, 2026 IST)
// ============================================================
function initCountdown() {
    const countdownEl = document.getElementById("countdownDigits");
    const titleEl = document.getElementById("countdownTitle");

    function updateTimer() {
        const now = new Date().getTime();
        const diff = BIRTHDAY_DATE_UTC - now;

        if (diff <= 0) {
            if (titleEl) {
                titleEl.textContent = "🎉 It's My 19th Birthday!";
            }

            if (countdownEl) {
                countdownEl.innerHTML =
                    "Happy Birthday Ramashree! 🎂✨";
            }

            return;
        }

        const days = Math.floor(diff / (1000 * 60 * 60 * 24));

        const hours = Math.floor(
            (diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)
        );

        const minutes = Math.floor(
            (diff % (1000 * 60 * 60)) / (1000 * 60)
        );

        const seconds = Math.floor(
            (diff % (1000 * 60)) / 1000
        );

        if (countdownEl) {
            countdownEl.innerHTML =
                `${days}d : ${padZero(hours)}h : ` +
                `${padZero(minutes)}m : ${padZero(seconds)}s`;
        }
    }

    updateTimer();
    setInterval(updateTimer, 1000);
}

function padZero(num) {
    return num < 10 ? "0" + num : num;
}

// ============================================================
// PROGRESS BAR
// ============================================================
function initProgressBar() {
    updateProgressIndicator(currentPage);
}

// ============================================================
// ROMANTIC BACKGROUND MUSIC PLAYER
// ============================================================
function initMusicPlayer() {
    const toggleBtn = document.getElementById("musicToggleBtn");
    const volSlider = document.getElementById("musicVolume");
    const localAudio = document.getElementById("localAudioPlayer");

    if (toggleBtn) {
        toggleBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            toggleMusic();
        });
    }

    if (volSlider) {
        volSlider.addEventListener("input", (e) => {
            const vol = parseFloat(e.target.value);

            if (localAudio) {
                localAudio.volume = vol;
            }

            if (gainNode && audioCtx) {
                gainNode.gain.setValueAtTime(
                    vol,
                    audioCtx.currentTime
                );
            }
        });
    }

    if (localAudio) {
        localAudio.addEventListener("play", () => {
            isMusicPlaying = true;
            isMusicStarting = false;
            usingLocalAudio = true;

            updateMusicUI(
                true,
                "Romantic Melody Playing ♫",
                "Playing"
            );
        });

        localAudio.addEventListener("pause", () => {
            if (usingLocalAudio) {
                isMusicPlaying = false;

                updateMusicUI(
                    false,
                    "Play Romantic Music ♫",
                    "Paused"
                );
            }
        });

        localAudio.addEventListener("error", () => {
            console.warn(
                "Local audio loading issue, switching to Lo-Fi Synth fallback."
            );

            usingLocalAudio = false;
            isMusicStarting = false;
        });
    }
}

function setupAutoplayUnlock() {
    const unlockHandler = (e) => {
        if (
            e.target &&
            e.target.closest &&
            e.target.closest(".music-player-widget")
        ) {
            return;
        }

        if (!isMusicPlaying && !isMusicStarting) {
            toggleMusic();
        }
    };

    document.addEventListener("click", unlockHandler, {
        once: true
    });
}

function updateMusicUI(playing, title, badge) {
    const toggleBtn = document.getElementById("musicToggleBtn");
    const titleEl = document.getElementById("musicTitle");
    const badgeEl = document.getElementById("musicBadge");

    if (toggleBtn) {
        toggleBtn.textContent = playing ? "⏸" : "▶";
    }

    if (titleEl) {
        titleEl.textContent = title;
    }

    if (badgeEl) {
        badgeEl.textContent = badge;
    }
}

function toggleMusic() {
    if (isMusicStarting) {
        return;
    }

    const localAudio = document.getElementById("localAudioPlayer");
    const volSlider = document.getElementById("musicVolume");
    const vol = volSlider ? parseFloat(volSlider.value) : 0.35;

    if (!isMusicPlaying) {
        if (localAudio) {
            isMusicStarting = true;
            localAudio.volume = vol;

            localAudio.play().then(() => {
                isMusicPlaying = true;
                isMusicStarting = false;
                usingLocalAudio = true;

                updateMusicUI(
                    true,
                    "Romantic Melody Playing ♫",
                    "Playing"
                );

            }).catch(err => {
                console.warn(
                    "Local audio play rejected or unavailable, using Lo-Fi Synth:",
                    err
                );

                isMusicStarting = false;
                usingLocalAudio = false;

                startLoFiChimes();
                isMusicPlaying = true;

                updateMusicUI(
                    true,
                    "Romantic Melody ♫",
                    "Synthesizer"
                );
            });

        } else {
            startLoFiChimes();
            isMusicPlaying = true;

            updateMusicUI(
                true,
                "Romantic Melody ♫",
                "Synthesizer"
            );
        }

    } else {
        if (usingLocalAudio && localAudio) {
            localAudio.pause();
        } else {
            stopLoFiChimes();
        }

        isMusicPlaying = false;

        updateMusicUI(
            false,
            "Play Romantic Music ♫",
            "Paused"
        );
    }
}

const CHORD_NOTES = [
    [523.25, 659.25, 783.99, 1046.50], // C major
    [440.00, 523.25, 659.25, 880.00],  // A minor
    [349.23, 440.00, 523.25, 698.46],  // F major
    [392.00, 493.88, 587.33, 783.99]   // G major
];

let chordIndex = 0;
let noteIndex = 0;

function playSoftChime(freq) {
    if (!audioCtx || !isMusicPlaying || usingLocalAudio) {
        return;
    }

    const osc = audioCtx.createOscillator();
    const noteGain = audioCtx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(
        freq,
        audioCtx.currentTime
    );

    noteGain.gain.setValueAtTime(
        0,
        audioCtx.currentTime
    );

    noteGain.gain.linearRampToValueAtTime(
        0.18,
        audioCtx.currentTime + 0.05
    );

    noteGain.gain.exponentialRampToValueAtTime(
        0.001,
        audioCtx.currentTime + 1.8
    );

    osc.connect(noteGain);
    noteGain.connect(gainNode);

    osc.start();
    osc.stop(audioCtx.currentTime + 1.9);
}

function startLoFiChimes() {
    if (!audioCtx) {
        const AudioContext =
            window.AudioContext || window.webkitAudioContext;

        audioCtx = new AudioContext();
        gainNode = audioCtx.createGain();

        const volSlider = document.getElementById("musicVolume");
        const vol = volSlider ? parseFloat(volSlider.value) : 0.35;

        gainNode.gain.setValueAtTime(
            vol,
            audioCtx.currentTime
        );

        gainNode.connect(audioCtx.destination);
    }

    if (audioCtx.state === "suspended") {
        audioCtx.resume();
    }

    function step() {
        if (!isMusicPlaying || usingLocalAudio) {
            return;
        }

        const currentChord = CHORD_NOTES[chordIndex];
        const freq = currentChord[noteIndex % currentChord.length];

        playSoftChime(freq);

        noteIndex++;

        if (noteIndex % 4 === 0) {
            chordIndex = (chordIndex + 1) % CHORD_NOTES.length;
        }

        musicTimer = setTimeout(step, 450);
    }

    step();
}

function stopLoFiChimes() {
    if (musicTimer) {
        clearTimeout(musicTimer);
        musicTimer = null;
    }
}

// ============================================================
// CONFETTI ANIMATION (CANVAS)
// ============================================================
let confettiParticles = [];
let confettiCtx = null;
let confettiAnimId = null;

function initConfetti() {
    const canvas = document.getElementById("confettiCanvas");

    if (!canvas) {
        return;
    }

    confettiCtx = canvas.getContext("2d");

    function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }

    window.addEventListener("resize", resize);
    resize();
}

function triggerConfetti() {
    const canvas = document.getElementById("confettiCanvas");

    if (!canvas || !confettiCtx) {
        return;
    }

    const colors = [
        "#BD2C69",
        "#E86AA5",
        "#FFD1DC",
        "#FDEAF2",
        "#FFC0CB",
        "#FFFFFF"
    ];

    for (let i = 0; i < 90; i++) {
        confettiParticles.push({
            x: window.innerWidth * 0.5 +
                (Math.random() - 0.5) * 300,

            y: window.innerHeight * 0.35,

            vx: (Math.random() - 0.5) * 10,
            vy: (Math.random() - 1.5) * 8 - 2,

            size: Math.random() * 8 + 4,

            color: colors[
                Math.floor(Math.random() * colors.length)
            ],

            rotation: Math.random() * 360,
            rSpeed: (Math.random() - 0.5) * 8,

            life: 1.0,
            decay: Math.random() * 0.015 + 0.008
        });
    }

    if (!confettiAnimId) {
        renderConfetti();
    }
}

function renderConfetti() {
    if (!confettiCtx) {
        return;
    }

    const canvas = document.getElementById("confettiCanvas");

    confettiCtx.clearRect(
        0,
        0,
        canvas.width,
        canvas.height
    );

    for (let i = confettiParticles.length - 1; i >= 0; i--) {
        const p = confettiParticles[i];

        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.22;
        p.rotation += p.rSpeed;
        p.life -= p.decay;

        if (p.life <= 0 || p.y > canvas.height) {
            confettiParticles.splice(i, 1);
            continue;
        }

        confettiCtx.save();

        confettiCtx.translate(p.x, p.y);

        confettiCtx.rotate(
            (p.rotation * Math.PI) / 180
        );

        confettiCtx.fillStyle = p.color;
        confettiCtx.globalAlpha = p.life;

        confettiCtx.fillRect(
            -p.size / 2,
            -p.size / 2,
            p.size,
            p.size
        );

        confettiCtx.restore();
    }

    if (confettiParticles.length > 0) {
        confettiAnimId = requestAnimationFrame(renderConfetti);
    } else {
        confettiAnimId = null;
    }
}

function triggerFloatingBurst() {
    for (let i = 0; i < 6; i++) {
        const el = document.createElement("div");

        el.className = "floating";
        el.textContent = "💗";

        el.style.left =
            (40 + Math.random() * 20) + "%";

        el.style.top =
            (50 + Math.random() * 20) + "%";

        el.style.fontSize =
            (20 + Math.random() * 25) + "px";

        el.style.animation =
            "floatAround 3s ease-out forwards";

        document.body.appendChild(el);

        setTimeout(() => {
            el.remove();
        }, 3200);
    }
}
