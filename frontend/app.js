// ===============================
// WASHMATE NFSU - COMPLETE FRONTEND
// ===============================
const API_BASE = "https://washmate-nfsu.onrender.com/api";

// State
let accessToken = localStorage.getItem("washwise_token") || null;
let currentStudent = null;
let hostelNameMap = {};
let machinesData = [];
let countdownInterval = null;
let autoRefreshInterval = null;
let tabBlinkInterval = null;
let soundEnabled = true;
let sharedAudioCtx = null;
const originalTitle = document.title;

// Elements
const themeToggleBtn = document.getElementById("themeToggleBtn");
const soundToggleBtn = document.getElementById("soundToggleBtn");
const logoutBtn = document.getElementById("logoutBtn");
const authSection = document.getElementById("authSection");
const dashboardSection = document.getElementById("dashboardSection");
const tabLogin = document.getElementById("tabLogin");
const tabRegister = document.getElementById("tabRegister");
const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");
const authMessage = document.getElementById("authMessage");
const hostelPills = document.getElementById("hostelPills");
const regHostel = document.getElementById("regHostel");

const authMascot = document.getElementById("authMascot");
const loginEmailInput = document.getElementById("loginEmail");
const loginPasswordInput = document.getElementById("loginPassword");
const regPasswordInput = document.getElementById("regPassword");
const toggleLoginPw = document.getElementById("toggleLoginPw");
const toggleRegPw = document.getElementById("toggleRegPw");

const studentGreeting = document.getElementById("studentGreeting");
const hostelInfo = document.getElementById("hostelInfo");
const refreshBtn = document.getElementById("refreshBtn");
const reminderBanner = document.getElementById("reminderBanner");
const reminderText = document.getElementById("reminderText");
const machinesGrid = document.getElementById("machinesGrid");

const bookModal = document.getElementById("bookModal");
const bookModalTitle = document.getElementById("bookModalTitle");
const bookForm = document.getElementById("bookForm");
const bookMachineId = document.getElementById("bookMachineId");
const bookBucketColour = document.getElementById("bookBucketColour");
const bookDuration = document.getElementById("bookDuration");
const cancelBookBtn = document.getElementById("cancelBookBtn");

const foamWave = document.getElementById("foamWave");
const fxLayer = document.getElementById("fxLayer");

// ===============================
// SOUND FX (Web Audio API)
// ===============================
function getAudioCtx() {
    if (!sharedAudioCtx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === "suspended") {
        sharedAudioCtx.resume();
    }
    return sharedAudioCtx;
}

document.addEventListener("pointerdown", () => getAudioCtx(), { once: true });

function playWashChime() {
    if (!soundEnabled) return;
    try {
        const ctx = getAudioCtx();
        if (!ctx) return;
        [523.25, 659.25, 783.99].forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sine";
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.14);
            gain.gain.exponentialRampToValueAtTime(0.32, ctx.currentTime + i * 0.14 + 0.03);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.14 + 0.42);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(ctx.currentTime + i * 0.14);
            osc.stop(ctx.currentTime + i * 0.14 + 0.45);
        });
    } catch (_) {}
}

function playPopSound() {
    if (!soundEnabled) return;
    try {
        const ctx = getAudioCtx();
        if (!ctx) return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(420, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(980, ctx.currentTime + 0.08);
        gain.gain.setValueAtTime(0.28, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.11);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.12);
    } catch (_) {}
}

// ===============================
// NIGHT MODE & SOUND TOGGLES
// ===============================
if (localStorage.getItem("washwise_theme") === "dark") {
    document.body.classList.add("dark-mode");
    themeToggleBtn.textContent = "☀️ Day";
}

themeToggleBtn.addEventListener("click", () => {
    const isDark = document.body.classList.toggle("dark-mode");
    themeToggleBtn.textContent = isDark ? "☀️ Day" : "🌙 Night";
    localStorage.setItem("washwise_theme", isDark ? "dark" : "light");
});

soundToggleBtn.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    soundToggleBtn.textContent = soundEnabled ? "🔔 Sound On" : "🔕 Muted";
    if (soundEnabled) playWashChime();
});

// ===============================
// LOGIN INTERACTIVITY & FX
// ===============================
function setupPasswordToggle(btn, input) {
    btn.addEventListener("click", () => {
        const hidden = input.type === "password";
        input.type = hidden ? "text" : "password";
        btn.textContent = hidden ? "🙈" : "👁️";
    });
}
setupPasswordToggle(toggleLoginPw, loginPasswordInput);
setupPasswordToggle(toggleRegPw, regPasswordInput);

loginEmailInput.addEventListener("input", () => {
    authMascot.classList.remove("look-left", "look-right");
    authMascot.classList.add(loginEmailInput.value.length % 2 === 0 ? "look-left" : "look-right");
});
loginEmailInput.addEventListener("blur", () => {
    authMascot.classList.remove("look-left", "look-right");
});

[loginPasswordInput, regPasswordInput].forEach((input) => {
    input.addEventListener("focus", () => {
        authMascot.classList.add("shy", "spinning");
    });
    input.addEventListener("blur", () => {
        authMascot.classList.remove("shy", "spinning");
    });
});

// Clickable popping background bubbles
document.querySelectorAll(".soap-bubble").forEach((bubble) => {
    bubble.addEventListener("click", (e) => {
        playPopSound();
        const ring = document.createElement("span");
        ring.className = "pop-ring";
        ring.style.left = `${e.clientX}px`;
        ring.style.top = `${e.clientY}px`;
        document.body.appendChild(ring);
        setTimeout(() => ring.remove(), 420);
        bubble.style.opacity = "0";
        setTimeout(() => { bubble.style.opacity = ""; }, 1800);
    });
});

// Cursor-following bubble trail on auth screen
let lastBubbleTime = 0;
document.addEventListener("mousemove", (e) => {
    if (authSection.classList.contains("hidden")) return;
    const now = Date.now();
    if (now - lastBubbleTime < 45) return;
    lastBubbleTime = now;

    const bubble = document.createElement("span");
    bubble.className = "cursor-bubble";
    const size = Math.floor(Math.random() * 16) + 12;
    bubble.style.width = `${size}px`;
    bubble.style.height = `${size}px`;
    bubble.style.left = `${e.clientX + (Math.random() - 0.5) * 16}px`;
    bubble.style.top = `${e.clientY + (Math.random() - 0.5) * 16}px`;
    document.body.appendChild(bubble);
    setTimeout(() => bubble.remove(), 1100);
});

function triggerFoamWave() {
    foamWave.classList.remove("hidden", "active");
    void foamWave.offsetWidth;
    foamWave.classList.add("active");
    setTimeout(() => {
        foamWave.classList.add("hidden");
        foamWave.classList.remove("active");
    }, 900);
}

function launchConfetti(count = 26) {
    const colours = ["#1da1f2", "#ffd166", "#ff6b9d", "#06d6a0", "#a78bfa", "#fb923c"];
    for (let i = 0; i < count; i++) {
        const piece = document.createElement("span");
        piece.className = "confetti-piece";
        piece.style.left = `${Math.random() * 100}vw`;
        piece.style.top = `-20px`;
        piece.style.background = colours[i % colours.length];
        piece.style.setProperty("--dx", `${(Math.random() - 0.5) * 180}px`);
        piece.style.animationDelay = `${Math.random() * 0.35}s`;
        fxLayer.appendChild(piece);
        setTimeout(() => piece.remove(), 2200);
    }
}

function updateTabTitleBlink(hasFinishedMine) {
    if (hasFinishedMine && !tabBlinkInterval) {
        let toggle = false;
        tabBlinkInterval = setInterval(() => {
            document.title = toggle ? "🔔 Wash Done!" : originalTitle;
            toggle = !toggle;
        }, 900);
    } else if (!hasFinishedMine && tabBlinkInterval) {
        clearInterval(tabBlinkInterval);
        tabBlinkInterval = null;
        document.title = originalTitle;
    }
}

// ===============================
// INITIALIZE & HOSTEL PILLS
// ===============================
async function init() {
    await loadHostels();
    if (accessToken) {
        const ok = await loadDashboard();
        if (!ok) handleLogout();
    } else {
        showAuth();
    }
}

async function loadHostels() {
    try {
        const res = await fetch(`${API_BASE}/hostels`);
        const hostels = await res.json();
        hostelPills.innerHTML = "";

        hostels.forEach((h) => {
            hostelNameMap[h.id] = h.name;
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "hostel-pill";
            btn.textContent = h.name;
            btn.addEventListener("click", () => {
                hostelPills.querySelectorAll(".hostel-pill").forEach((b) => b.classList.remove("selected"));
                btn.classList.add("selected");
                regHostel.value = h.id;
            });
            hostelPills.appendChild(btn);
        });
    } catch (err) {
        console.error("Could not load hostels:", err);
    }
}

// ===============================
// AUTH FLOW
// ===============================
function showAuth() {
    authSection.classList.remove("hidden");
    dashboardSection.classList.add("hidden");
    logoutBtn.classList.add("hidden");
    stopTimers();
}

function showDashboard() {
    authSection.classList.add("hidden");
    dashboardSection.classList.remove("hidden");
    logoutBtn.classList.remove("hidden");
}

function setAuthMessage(text, isSuccess = false) {
    authMessage.textContent = text;
    authMessage.classList.toggle("success", isSuccess);
}

tabLogin.addEventListener("click", () => {
    tabLogin.classList.add("active");
    tabRegister.classList.remove("active");
    loginForm.classList.remove("hidden");
    registerForm.classList.add("hidden");
    setAuthMessage("");
});

tabRegister.addEventListener("click", () => {
    tabRegister.classList.add("active");
    tabLogin.classList.remove("active");
    registerForm.classList.remove("hidden");
    loginForm.classList.add("hidden");
    setAuthMessage("");
});

loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    setAuthMessage("Logging in...", true);
    triggerFoamWave();

    try {
        const res = await fetch(`${API_BASE}/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                email: loginEmailInput.value.trim(),
                password: loginPasswordInput.value
            })
        });
        const data = await res.json();
        if (!res.ok) return setAuthMessage(data.message || "Login failed");

        accessToken = data.accessToken;
        localStorage.setItem("washwise_token", accessToken);
        setAuthMessage("");
        await loadDashboard();
    } catch (_) {
        setAuthMessage("Cannot reach backend server. Make sure Node is running!");
    }
});

registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!regHostel.value) return setAuthMessage("Please select your hostel first.");
    setAuthMessage("Creating account...", true);

    try {
        const res = await fetch(`${API_BASE}/register`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                fullName: document.getElementById("regName").value.trim(),
                studentId: document.getElementById("regStudentId").value.trim(),
                email: document.getElementById("regEmail").value.trim(),
                phone: document.getElementById("regPhone").value.trim(),
                hostelId: Number(regHostel.value),
                password: regPasswordInput.value
            })
        });
        const data = await res.json();
        if (!res.ok) return setAuthMessage(data.message || "Registration failed");

        setAuthMessage(data.message || "Check your email for verification!", true);
        registerForm.reset();
        hostelPills.querySelectorAll(".hostel-pill").forEach((b) => b.classList.remove("selected"));
    } catch (_) {
        setAuthMessage("Cannot reach backend server. Make sure Node is running!");
    }
});

logoutBtn.addEventListener("click", handleLogout);

function handleLogout() {
    accessToken = null;
    currentStudent = null;
    localStorage.removeItem("washwise_token");
    updateTabTitleBlink(false);
    showAuth();
}

// ===============================
// DASHBOARD & MACHINES
// ===============================
async function loadDashboard() {
    try {
        const meRes = await fetch(`${API_BASE}/me`, {
            headers: { Authorization: `Bearer ${accessToken}` }
        });
        if (!meRes.ok) return false;
        currentStudent = await meRes.json();

        studentGreeting.textContent = `Hi, ${currentStudent.fullName}! 👋`;
        const hostelName = hostelNameMap[currentStudent.hostelId] || `Hostel ${currentStudent.hostelId}`;
        hostelInfo.textContent = currentStudent.isVerified
            ? `Assigned Hostel: ${hostelName}`
            : `⏳ Waiting for hostel verification`;

        showDashboard();
        await fetchMachineStatus();
        startTimers();
        return true;
    } catch (_) {
        return false;
    }
}

async function fetchMachineStatus() {
    if (!accessToken) return;
    refreshBtn.innerHTML = `<span class="spin-icon">🫧</span> Syncing...`;

    try {
        const res = await fetch(`${API_BASE}/machine-status`, {
            headers: { Authorization: `Bearer ${accessToken}` }
        });

        if (res.status === 403) {
            const errData = await res.json();
            machinesGrid.innerHTML = `
                <div class="card" style="grid-column: 1 / -1; text-align: center;">
                    <h3>⏳ Almost There!</h3>
                    <p style="margin-top: 8px;">${errData.message}</p>
                </div>
            `;
            reminderBanner.classList.add("hidden");
            return;
        }
        if (!res.ok) return;

        const data = await res.json();
        machinesData = data.machines || [];
        renderMachines();
    } catch (err) {
        console.error("Status fetch error:", err);
    } finally {
        refreshBtn.innerHTML = `↻ Refresh Status`;
    }
}

refreshBtn.addEventListener("click", fetchMachineStatus);

function formatTime(totalSeconds) {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function renderMachines() {
    machinesGrid.innerHTML = "";
    const myFinishedMachines = [];
    const speechMap = {
        EMPTY: "I'm free! Feed me clothes! 🧺",
        WORKING: "Spinning hard... almost clean! 🫧",
        FINISHED: "Hey! Take me out! ⏰"
    };
    const colourMap = {
        Red: "#ef4444", Blue: "#3b82f6", Yellow: "#facc15",
        Green: "#22c55e", Pink: "#ec4899", Purple: "#a855f7",
        Orange: "#f97316", Black: "#1e293b", White: "#f8fafc"
    };

    machinesData.forEach((m) => {
        const isMine = m.session && m.session.isMine;
        if (m.status === "FINISHED" && isMine) myFinishedMachines.push(m.machineNumber);

        const radius = 59;
        const circumference = 2 * Math.PI * radius;
        let pct = 1;
        let waterAlpha = 0.72;

        if (m.status === "WORKING" && m.session) {
            const totalMs = new Date(m.session.finishTime) - new Date(m.session.startTime);
            pct = totalMs > 0 ? Math.min(1, Math.max(0, (m.session.remainingSeconds * 1000) / totalMs)) : 0;
            waterAlpha = (0.36 + pct * 0.42).toFixed(2);
        }

        let detailsHTML = "";
        let actionHTML = "";

        if (m.status === "EMPTY") {
            detailsHTML = `
                <div class="timer-display">READY</div>
                <div class="details-box" style="text-align: center;">
                    This machine is empty and ready for your clothes! 🫧
                </div>
            `;
            actionHTML = `
                <button class="btn-primary" style="width: 100%;" onclick="openBookModal(${m.machineId}, '${m.machineNumber}')">
                    Book ${m.machineNumber}
                </button>
            `;
        } else {
            const s = m.session;
            const startedText = new Date(s.startTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
            const finishText = new Date(s.finishTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
            const timerText = m.status === "WORKING" ? formatTime(Math.max(0, s.remainingSeconds)) : "00:00";
            const hex = colourMap[s.bucketColour] || "#94a3b8";

            let contactHTML = "";
            if (!isMine && s.studentPhone) {
                const digits = s.studentPhone.replace(/\D/g, "");
                const waNum = digits.length === 10 ? `91${digits}` : digits;
                const waMsg = encodeURIComponent(`Hi ${s.studentName}! Your clothes in WashMate Machine ${m.machineNumber} are ${m.status === "FINISHED" ? "finished and ready to collect" : "currently washing"}. 🧺`);
                contactHTML = `
                    <div class="contact-actions">
                        <a class="chip-btn chip-call" href="tel:${s.studentPhone}">📞 Call</a>
                        <a class="chip-btn chip-wa" href="https://wa.me/${waNum}?text=${waMsg}" target="_blank" rel="noopener">💬 WhatsApp</a>
                    </div>
                `;
            }

            detailsHTML = `
                <div class="timer-display" id="timer-${m.machineId}">${timerText}</div>
                ${m.status === "WORKING" ? `<div class="ready-clock">Ready at ~${finishText}</div>` : ""}
                <div class="details-box">
                    <div><strong>Name:</strong> ${s.studentName} ${isMine ? "(You)" : ""}</div>
                    <div><strong>Started:</strong> ${startedText} &nbsp;|&nbsp; <strong>Ends:</strong> ${finishText}</div>
                    <div><span class="bucket-badge"><span class="bucket-swatch" style="background:${hex};"></span>${s.bucketColour} Bucket</span></div>
                    ${contactHTML}
                </div>
            `;

            actionHTML = isMine
                ? `<button class="btn-success" onclick="markAsEmpty(${m.machineId})">✅ Mark ${m.machineNumber} as Empty</button>`
                : `<div style="font-size: 0.9rem; color: var(--muted); text-align: center;">
                    ${m.status === "FINISHED" ? "Clothes are still inside. Call or WhatsApp the student." : "Wash in progress — please check back when the timer ends."}
                   </div>`;
        }

        const card = document.createElement("div");
        card.className = `machine-card ${m.status === "FINISHED" ? "finished-glow" : ""}`;
        card.innerHTML = `
            <div class="machine-header">
                <span class="machine-title">Machine ${m.machineNumber}</span>
                <span class="status-badge ${m.status}">${m.status}</span>
            </div>

            <div class="speech-bubble">${speechMap[m.status] || ""}</div>

            <div class="washer ${m.status}">
                <div class="steam-layer">
                    <span class="steam-puff">✨</span>
                    <span class="steam-puff">☁️</span>
                    <span class="steam-puff">✨</span>
                </div>
                <div class="washer-panel">
                    <div class="knob"></div>
                    <div class="light"></div>
                </div>
                <div class="drum-ring-wrap">
                    <svg class="progress-ring" viewBox="0 0 128 128">
                        <circle class="progress-ring-bg" cx="64" cy="64" r="${radius}"></circle>
                        <circle class="progress-ring-fill" cx="64" cy="64" r="${radius}"
                            stroke-dasharray="${circumference}"
                            stroke-dashoffset="${circumference * (1 - pct)}"></circle>
                    </svg>
                    <div class="drum-frame">
                        <div class="drum">
                            <div class="water" style="background: rgba(29, 161, 242, ${waterAlpha});"></div>
                            <span class="drum-bubble db1"></span>
                            <span class="drum-bubble db2"></span>
                            <span class="drum-bubble db3"></span>
                            <div class="clothes">
                                <div class="shirt"></div>
                                <div class="towel"></div>
                                <div class="sock"></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            ${detailsHTML}
            ${actionHTML}
        `;
        machinesGrid.appendChild(card);
    });

    if (myFinishedMachines.length > 0) {
        reminderText.textContent = `Your wash in ${myFinishedMachines.join(" & ")} is finished! Please take out your clothes and mark it as empty.`;
        reminderBanner.classList.remove("hidden");
        updateTabTitleBlink(true);
    } else {
        reminderBanner.classList.add("hidden");
        updateTabTitleBlink(false);
    }
}

// ===============================
// TIMERS, BOOKING & MARK EMPTY
// ===============================
function startTimers() {
    stopTimers();
    countdownInterval = setInterval(() => {
        let stateChanged = false;
        machinesData.forEach((m) => {
            if (m.status === "WORKING" && m.session && m.session.remainingSeconds > 0) {
                m.session.remainingSeconds -= 1;
                const el = document.getElementById(`timer-${m.machineId}`);
                if (el) el.textContent = formatTime(m.session.remainingSeconds);
                if (m.session.remainingSeconds <= 0) {
                    m.status = "FINISHED";
                    stateChanged = true;
                    if (m.session.isMine) {
                        playWashChime();
                        launchConfetti(32);
                    }
                }
            }
        });
        if (stateChanged) renderMachines();
    }, 1000);

    autoRefreshInterval = setInterval(fetchMachineStatus, 15000);
}

function stopTimers() {
    if (countdownInterval) clearInterval(countdownInterval);
    if (autoRefreshInterval) clearInterval(autoRefreshInterval);
}

window.openBookModal = function (machineId, machineNumber) {
    bookMachineId.value = machineId;
    bookModalTitle.textContent = `Book Machine ${machineNumber} 🧺`;
    bookModal.classList.remove("hidden");
};

cancelBookBtn.addEventListener("click", () => {
    bookModal.classList.add("hidden");
});

bookForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
        const res = await fetch(`${API_BASE}/book-machine`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${accessToken}`
            },
            body: JSON.stringify({
                machineId: Number(bookMachineId.value),
                bucketColour: bookBucketColour.value,
                durationMinutes: Number(bookDuration.value)
            })
        });
        const data = await res.json();
        if (!res.ok) return alert(data.message || "Could not book machine");

        bookModal.classList.add("hidden");
        playWashChime();
        await fetchMachineStatus();
    } catch (_) {
        alert("Failed to reach server. Please try again.");
    }
});

window.markAsEmpty = async function (machineId) {
    if (!confirm("Have you taken all your clothes out of this machine?")) return;
    try {
        const res = await fetch(`${API_BASE}/collect-clothes`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${accessToken}`
            },
            body: JSON.stringify({ machineId })
        });
        const data = await res.json();
        if (!res.ok) return alert(data.message || "Could not update machine");

        playWashChime();
        launchConfetti(28);
        await fetchMachineStatus();
    } catch (_) {
        alert("Failed to reach server. Please try again.");
    }
};

// Start the app
init();

// ===============================
// HOME SCREEN INTERACTIVE UPGRADES
// ===============================
let activeFilter = "ALL";
let toastTimeout = null;

function showToast(msg) {
    const toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.remove("hidden");
    if (toastTimeout) clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => toast.classList.add("hidden"), 2200);
}

// 1. Copy polite reminder message to clipboard
window.copyReminder = function (studentName, machineNumber) {
    const text = `Hey ${studentName}! Your clothes in WashMate Machine ${machineNumber} have finished washing—could you pick them up when you're free? 🧺`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => showToast("Reminder copied! ✅"));
    } else {
        showToast("Reminder ready to copy!");
    }
};

// 2. Quick Filter Buttons
document.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
        document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        activeFilter = btn.dataset.filter || "ALL";
        renderMachines();
    });
});

// 3. Laundry Tips Rotator
const laundryTips = [
    "Tip: Empty your pockets before putting clothes in the machine!",
    "Tip: Mark your machine as empty right after taking out your clothes.",
    "Tip: Double-check your bucket colour so others can spot it easily.",
    "Tip: Use the exact minutes shown on the physical washing machine screen.",
    "Tip: Turn on 🔔 Sound in the top bar so you don't miss the finish chime!"
];
let tipIndex = 0;

function nextLaundryTip() {
    const tipText = document.getElementById("tipText");
    if (!tipText) return;
    tipIndex = (tipIndex + 1) % laundryTips.length;
    tipText.textContent = laundryTips[tipIndex];
}

const nextTipBtn = document.getElementById("nextTipBtn");
const tipCard = document.getElementById("tipCard");
if (nextTipBtn) nextTipBtn.addEventListener("click", (e) => { e.stopPropagation(); nextLaundryTip(); });
if (tipCard) tipCard.addEventListener("click", nextLaundryTip);

// 4. Enhance renderMachines with Summary Counts, Filters & Copy Button
const _baseRenderMachines = renderMachines;
renderMachines = function () {
    // Update live counts
    const freeCount = machinesData.filter((m) => m.status === "EMPTY").length;
    const workingCount = machinesData.filter((m) => m.status === "WORKING").length;
    const finishedCount = machinesData.filter((m) => m.status === "FINISHED").length;

    const cFree = document.getElementById("countFree");
    const cWork = document.getElementById("countWorking");
    const cFin = document.getElementById("countFinished");
    if (cFree) cFree.textContent = freeCount;
    if (cWork) cWork.textContent = workingCount;
    if (cFin) cFin.textContent = finishedCount;

    _baseRenderMachines();

    // Apply filter visibility and inject Copy Reminder button on finished machines
    const cards = machinesGrid.querySelectorAll(".machine-card");
    let visibleCount = 0;

    machinesData.forEach((m, idx) => {
        const card = cards[idx];
        if (!card) return;

        const isMine = m.session && m.session.isMine;
        const show =
            activeFilter === "ALL" ||
            (activeFilter === "EMPTY" && m.status === "EMPTY") ||
            (activeFilter === "MINE" && isMine);

        card.style.display = show ? "" : "none";
        if (show) visibleCount++;

        // Add "Copy Reminder" button for someone else's FINISHED machine
        if (m.status === "FINISHED" && m.session && !isMine) {
            const actions = card.querySelector(".contact-actions");
            if (actions && !actions.querySelector(".chip-copy")) {
                const copyBtn = document.createElement("button");
                copyBtn.type = "button";
                copyBtn.className = "chip-btn chip-copy";
                copyBtn.textContent = "👋 Copy";
                copyBtn.onclick = () => window.copyReminder(m.session.studentName, m.machineNumber);
                actions.appendChild(copyBtn);
            }
        }
    });

    // Show friendly message if filter has 0 matching machines
    const oldEmpty = document.getElementById("filterEmptyMsg");
    if (oldEmpty) oldEmpty.remove();
    if (visibleCount === 0 && machinesData.length > 0) {
        const msg = document.createElement("div");
        msg.id = "filterEmptyMsg";
        msg.className = "card";
        msg.style.cssText = "grid-column: 1 / -1; text-align: center; padding: 28px;";
        msg.innerHTML = `<h3>No machines match this filter right now 🫧</h3><p style="margin-top:6px; color:var(--muted);">Try switching back to <strong>All Machines</strong>.</p>`;
        machinesGrid.appendChild(msg);
    }
};


// ===============================
// PRIVACY POLICY & TERMS MODAL
// ===============================
const infoModal = document.getElementById("infoModal");
const infoModalTitle = document.getElementById("infoModalTitle");
const infoModalBody = document.getElementById("infoModalBody");
const closeInfoBtn = document.getElementById("closeInfoBtn");
const openPrivacyBtn = document.getElementById("openPrivacyBtn");
const openTermsBtn = document.getElementById("openTermsBtn");

const modalContent = {
    privacy: {
        title: "Privacy Policy 🔒",
        html: `
            <p><strong>WashMate</strong> keeps your hostel laundry simple and private.</p>
            <ul>
                <li><strong>What we collect:</strong> Your name, Student ID, email, phone number, assigned hostel, and bucket colour.</li>
                <li><strong>Who can see it:</strong> Only verified residents of your same hostel can see your name, phone number, and bucket colour while you have an active wash—so they can reach you if your wash is finished.</li>
                <li><strong>Password safety:</strong> Passwords are encrypted and managed securely by Supabase Auth. No student or admin can view them.</li>
                <li><strong>No sharing or ads:</strong> Your details are never sold, shared outside the hostel, or used for advertising.</li>
            </ul>
        `
    },
    terms: {
        title: "Terms & Hostel Rules 📋",
        html: `
            <p>By using <strong>WashMate</strong>, you agree to keep laundry smooth for everyone:</p>
            <ul>
                <li><strong>Collect promptly:</strong> Pick up your clothes as soon as your timer ends and tap <em>Mark as Empty</em> right away.</li>
                <li><strong>Accurate timers:</strong> Enter the actual minutes remaining on the physical washing machine screen.</li>
                <li><strong>Respectful contact:</strong> Use Call, WhatsApp, and Copy Reminder buttons strictly for laundry coordination.</li>
                <li><strong>Disclaimer:</strong> WashMate is a student-built utility for NFSU Dharwad hostels and is not responsible for lost, damaged, or unattended clothes.</li>
            </ul>
        `
    }
};

function openInfoModal(type) {
    const content = modalContent[type];
    if (!infoModal || !content) return;
    infoModalTitle.textContent = content.title;
    infoModalBody.innerHTML = content.html;
    infoModal.classList.remove("hidden");
}

if (openPrivacyBtn) {
    openPrivacyBtn.addEventListener("click", (e) => {
        e.preventDefault();
        openInfoModal("privacy");
    });
}

if (openTermsBtn) {
    openTermsBtn.addEventListener("click", (e) => {
        e.preventDefault();
        openInfoModal("terms");
    });
}

if (closeInfoBtn) {
    closeInfoBtn.addEventListener("click", () => infoModal.classList.add("hidden"));
}

if (infoModal) {
    infoModal.addEventListener("click", (e) => {
        if (e.target === infoModal) infoModal.classList.add("hidden");
    });
}
