(() => {
    "use strict";

    const LEGACY_STORAGE_KEY = "pflExposureTracker.v3";
    const LEGACY_BACKUP_STORAGE_KEY = "pflExposureTracker.v3.backup";
    const STORAGE_SCOPE = (() => {
        if (window.location.protocol === "file:") return "";
        const directory = window.location.pathname
            .replace(/[^/]*$/, "/")
            .replace(/\/{2,}/g, "/")
            .toLowerCase();
        return `${window.location.host.toLowerCase()}${directory}`;
    })();
    const STORAGE_KEY = STORAGE_SCOPE ? `${LEGACY_STORAGE_KEY}:${STORAGE_SCOPE}` : LEGACY_STORAGE_KEY;
    const BACKUP_STORAGE_KEY = STORAGE_SCOPE ? `${LEGACY_BACKUP_STORAGE_KEY}:${STORAGE_SCOPE}` : LEGACY_BACKUP_STORAGE_KEY;
    const SCHEMA_VERSION = 3;
    const AUTOSAVE_INTERVAL_MS = 1000;
    const SYNC_DEBOUNCE_MS = 650;
    const MAX_PDF_UPLOAD_BYTES = 5 * 1024 * 1024;
    const DEFAULT_REQUIRED_EXPOSURE_PERCENT = 65;
    const DEFAULT_WARNING_EXPOSURE_PERCENT = 72;
    // Shipped so an operator can open the page and pull a fight card with no setup.
    // These are served to every visitor of the public site and are readable in page
    // source; the bridge is only as private as this key.
    const DEFAULT_APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbxBQyubalDVthVErzb37bHmTz-B1Aew05Lv3hUDSWCTJvbWTg0FK4LrZ7SF5pIwUOITwQ/exec";
    const DEFAULT_SYNC_KEY = "PFL2021!PFL2021!";
    const DEFAULT_THOMAS_STYLE = true;
    const MAX_FIGHT_LOG_ENTRIES = 50;
    const FIGHT_LOG_LABELS = {
        startTotal: "Started total eligible",
        startVisible: "Started on-screen",
        startBoth: "Started both timers",
        autoTotal: "Total started at 100% boundary",
        stopTotal: "Stopped total eligible",
        stopVisible: "Stopped on-screen",
        stopAll: "Stopped all timers",
        save: "Saved fight",
        reset: "Reset fight",
        edit: "Edited times manually",
        rewind: "Set back to an earlier press"
    };

    const $ = (id) => document.getElementById(id);
    const els = {
        eventKicker: $("eventKicker"),
        eventTitle: $("eventTitle"),
        lastSavedText: $("lastSavedText"),
        syncIndicator: $("syncIndicator"),
        syncDot: $("syncDot"),
        syncStatusText: $("syncStatusText"),
        syncDetailText: $("syncDetailText"),
        fightList: $("fightList"),
        completedCount: $("completedCount"),
        completionPercent: $("completionPercent"),
        completionBar: $("completionBar"),
        fightPosition: $("fightPosition"),
        currentFightTitle: $("currentFightTitle"),
        trackedElementLabel: $("trackedElementLabel"),
        totalTimerButton: $("totalTimerButton"),
        visibleTimerButton: $("visibleTimerButton"),
        totalRunState: $("totalRunState"),
        visibleRunState: $("visibleRunState"),
        totalTimer: $("totalTimer"),
        visibleTimer: $("visibleTimer"),
        missingTimer: $("missingTimer"),
        exposureCard: $("exposureCard"),
        exposurePercent: $("exposurePercent"),
        liveExposureStatus: $("liveExposureStatus"),
        exposureFraction: $("exposureFraction"),
        exposureMeter: $("exposureMeter"),
        exposureMeterFill: $("exposureMeterFill"),
        exposureMeterMarker: $("exposureMeterMarker"),
        workflowNote: $("workflowNote"),
        timerModeTitle: $("timerModeTitle"),
        timerModeDescription: $("timerModeDescription"),
        resultsBody: $("resultsBody"),
        emptyResults: $("emptyResults"),
        summaryHero: $("summaryHero"),
        overallExposure: $("overallExposure"),
        overallExposureStatus: $("overallExposureStatus"),
        summaryRing: $("summaryRing"),
        summaryVisible: $("summaryVisible"),
        summaryMissing: $("summaryMissing"),
        summaryTotal: $("summaryTotal"),
        paceBalanceValue: $("paceBalanceValue"),
        paceRecoveryRow: $("paceRecoveryRow"),
        paceRecoveryLabel: $("paceRecoveryLabel"),
        paceRecoveryValue: $("paceRecoveryValue"),
        paceRecoveryDetail: $("paceRecoveryDetail"),
        issuesList: $("issuesList"),
        emptyIssues: $("emptyIssues"),
        toastStack: $("toastStack"),
        matchCardDialog: $("matchCardDialog"),
        matchCardForm: $("matchCardForm"),
        eventNameInput: $("eventNameInput"),
        eventDateInput: $("eventDateInput"),
        eventVenueInput: $("eventVenueInput"),
        elementNameInput: $("elementNameInput"),
        pflUrlInput: $("pflUrlInput"),
        pflEventBrowser: $("pflEventBrowser"),
        pflEventBrowserStatus: $("pflEventBrowserStatus"),
        refreshPflEventsButton: $("refreshPflEventsButton"),
        fightPasteInput: $("fightPasteInput"),
        pullPflButton: $("pullPflButton"),
        matchCardFileInput: $("matchCardFileInput"),
        cardEditorList: $("cardEditorList"),
        editFightDialog: $("editFightDialog"),
        editFightForm: $("editFightForm"),
        editFightTitle: $("editFightTitle"),
        editTotalInput: $("editTotalInput"),
        editVisibleInput: $("editVisibleInput"),
        editNotesInput: $("editNotesInput"),
        editMissingPreview: $("editMissingPreview"),
        editExposurePreview: $("editExposurePreview"),
        editFightError: $("editFightError"),
        issueDialog: $("issueDialog"),
        issueForm: $("issueForm"),
        issueDialogTitle: $("issueDialogTitle"),
        issueTextInput: $("issueTextInput"),
        issueAttachFightInput: $("issueAttachFightInput"),
        issueAttachFightLabel: $("issueAttachFightLabel"),
        deleteIssueButton: $("deleteIssueButton"),
        saveIssueButton: $("saveIssueButton"),
        settingsDialog: $("settingsDialog"),
        settingsForm: $("settingsForm"),
        requiredExposureInput: $("requiredExposureInput"),
        warningExposureInput: $("warningExposureInput"),
        thresholdSettingsError: $("thresholdSettingsError"),
        thomasStyleInput: $("thomasStyleInput"),
        autoSyncInput: $("autoSyncInput"),
        appsScriptUrlInput: $("appsScriptUrlInput"),
        syncKeyInput: $("syncKeyInput"),
        connectionResult: $("connectionResult"),
        sessionIdText: $("sessionIdText"),
        resumeSessionInput: $("resumeSessionInput"),
        resumeSessionButton: $("resumeSessionButton"),
        resumeSessionResult: $("resumeSessionResult"),
        fightHistoryButton: $("fightHistoryButton"),
        fightHistoryDialog: $("fightHistoryDialog"),
        fightHistoryTitle: $("fightHistoryTitle"),
        fightHistorySelect: $("fightHistorySelect"),
        fightHistoryList: $("fightHistoryList"),
        openSheetLink: $("openSheetLink"),
        reportDialog: $("reportDialog"),
        reportContent: $("reportContent"),
        printReportButton: $("printReportButton"),
        restoreFileInput: $("restoreFileInput")
    };

    let storageAvailable = true;
    let recoveredRunningState = false;
    let restoredFromFallback = false;
    let exposureDataRepaired = false;
    let state = loadState();
    let runtime = makeRuntime(state.activeFightId);
    let cardDraft = [];
    let cardDraftSourceUrl = "";
    let cardDraftStartsNewSession = false;
    let pflEventsCache = { today: "", fetchedAt: 0, events: [] };
    let pflEventsRequestId = 0;
    let pflCardRequestId = 0;
    let editingFightId = null;
    let historyFightId = null;
    let editingIssueId = null;
    let renderFrame = null;
    let pdfExporterPromise = null;
    let lastSummaryRender = 0;
    let syncTimer = null;
    let syncInFlight = false;
    let syncQueued = false;
    let lastFightListSelectionKey = "";

    function nowIso() {
        return new Date().toISOString();
    }

    function localDateKey(date = new Date()) {
        const pad = (value) => String(value).padStart(2, "0");
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    }

    function parseDateKey(value) {
        const match = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})(?=$|T)/);
        if (!match) return null;
        const year = Number(match[1]);
        const month = Number(match[2]);
        const day = Number(match[3]);
        if (year < 1900 || year > 2200 || month < 1 || month > 12 || day < 1 || day > 31) return null;
        const normalized = new Date(Date.UTC(year, month - 1, day));
        if (normalized.getUTCFullYear() !== year || normalized.getUTCMonth() !== month - 1 || normalized.getUTCDate() !== day) return null;
        return { key: `${match[1]}-${match[2]}-${match[3]}`, year, month, day };
    }

    function calendarDayDelta(dateValue, todayValue = localDateKey()) {
        const date = parseDateKey(dateValue);
        const today = parseDateKey(todayValue);
        if (!date || !today) return null;
        const dayNumber = (parts) => Math.floor(Date.UTC(parts.year, parts.month - 1, parts.day) / 86400000);
        return dayNumber(date) - dayNumber(today);
    }

    function canonicalPflEventUrl(value) {
        try {
            const url = new URL(String(value || "").trim());
            if (url.protocol !== "https:" || !/^(?:www\.)?pflmma\.com$/i.test(url.hostname) || !/^\/event\//i.test(url.pathname)) return "";
            return `https://pflmma.com${url.pathname.replace(/\/+$/, "")}`;
        } catch (_error) {
            return "";
        }
    }

    function newId(prefix = "id") {
        if (globalThis.crypto && typeof globalThis.crypto.randomUUID === "function") {
            return `${prefix}_${globalThis.crypto.randomUUID()}`;
        }
        return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    }

    function makeDefaultState() {
        const createdAt = nowIso();
        return {
            version: SCHEMA_VERSION,
            sessionId: newId("session"),
            revision: 0,
            event: {
                name: "",
                date: "",
                venue: "",
                sourceUrl: "",
                elementName: "Cloudbet",
                createdAt,
                updatedAt: createdAt
            },
            fights: [],
            activeFightId: null,
            issues: [],
            settings: {
                appsScriptUrl: DEFAULT_APPS_SCRIPT_URL,
                syncKey: DEFAULT_SYNC_KEY,
                autoSync: true,
                thomasStyle: DEFAULT_THOMAS_STYLE,
                requiredExposurePercent: DEFAULT_REQUIRED_EXPOSURE_PERCENT,
                warningExposurePercent: DEFAULT_WARNING_EXPOSURE_PERCENT
            },
            sync: {
                status: "pending",
                lastAttempt: "",
                lastSuccess: "",
                sheetUrl: "",
                tabName: "",
                error: ""
            },
            recovery: {
                totalWasRunning: false,
                visibleWasRunning: false,
                checkpointAt: ""
            },
            lastSavedAt: ""
        };
    }

    function normalizeFight(raw, index) {
        const rawTotalMs = finiteNonNegative(raw && raw.totalMs);
        const rawVisibleMs = finiteNonNegative(raw && raw.visibleMs);
        const repairedExposure = rawVisibleMs > rawTotalMs;
        if (repairedExposure) exposureDataRepaired = true;
        const timing = constrainedTiming(rawTotalMs, rawVisibleMs);
        const { totalMs, visibleMs } = timing;
        const names = splitMatchup(String(raw && (raw.label || "") || ""));
        const fighter1 = cleanText(raw && raw.fighter1) || names.fighter1;
        const fighter2 = cleanText(raw && raw.fighter2) || names.fighter2;
        const label = cleanText(raw && raw.label) || formatMatchup(fighter1, fighter2) || `Fight ${index + 1}`;
        const rawStatus = raw && raw.status;
        const status = rawStatus === "complete" && totalMs > 0
            ? "complete"
            : (totalMs > 0 || visibleMs > 0 ? "draft" : "pending");
        return {
            id: cleanText(raw && raw.id) || newId("fight"),
            remoteId: cleanText(raw && raw.remoteId),
            order: index + 1,
            fighter1,
            fighter2,
            label,
            status,
            totalMs,
            visibleMs,
            notes: cleanText(raw && raw.notes, true),
            log: normalizeFightLog(raw && raw.log),
            updatedAt: repairedExposure ? nowIso() : cleanText(raw && raw.updatedAt),
            revision: (Number.isFinite(Number(raw && raw.revision)) ? Number(raw.revision) : 0) + (repairedExposure ? 1 : 0)
        };
    }

    function normalizeFightLog(raw) {
        if (!Array.isArray(raw)) return [];
        const entries = raw
            .map((item) => {
                const at = cleanText(item && item.at);
                const action = cleanText(item && item.action);
                if (!at || !FIGHT_LOG_LABELS[action]) return null;
                const timing = constrainedTiming(finiteNonNegative(item.totalMs), finiteNonNegative(item.visibleMs));
                return {
                    id: cleanText(item && item.id) || newId("log"),
                    at,
                    action,
                    totalMs: Math.round(timing.totalMs),
                    visibleMs: Math.round(timing.visibleMs)
                };
            })
            .filter(Boolean);
        return entries.length > MAX_FIGHT_LOG_ENTRIES ? entries.slice(-MAX_FIGHT_LOG_ENTRIES) : entries;
    }

    // Captures what the fight had accumulated at the instant of a press, so a run that
    // was left going by accident can be set back to the last deliberate press.
    function logFightAction(fight, action) {
        if (!fight || !FIGHT_LOG_LABELS[action]) return;
        if (!Array.isArray(fight.log)) fight.log = [];
        const timing = constrainedTiming(fight.totalMs, fight.visibleMs);
        fight.log.push({
            id: newId("log"),
            at: nowIso(),
            action,
            // Whole milliseconds only. Sub-millisecond precision is meaningless for a
            // recovery point and the raw floats roughly double each entry on the wire.
            totalMs: Math.round(timing.totalMs),
            visibleMs: Math.round(timing.visibleMs)
        });
        if (fight.log.length > MAX_FIGHT_LOG_ENTRIES) {
            fight.log.splice(0, fight.log.length - MAX_FIGHT_LOG_ENTRIES);
        }
    }

    function normalizeIssue(raw) {
        const createdAt = cleanText(raw && raw.createdAt) || nowIso();
        const fightId = cleanText(raw && raw.fightId);
        return {
            id: cleanText(raw && raw.id) || newId("issue"),
            text: cleanText(raw && raw.text, true),
            fightId,
            fightLabel: fightId ? cleanText(raw && raw.fightLabel) : "",
            createdAt,
            updatedAt: cleanText(raw && raw.updatedAt) || createdAt
        };
    }

    function normalizeLoadedState(raw) {
        const fallback = makeDefaultState();
        if (!raw || typeof raw !== "object") return fallback;

        const fights = Array.isArray(raw.fights)
            ? raw.fights.map(normalizeFight).filter((fight) => fight.label)
            : [];
        const activeFightId = fights.some((fight) => fight.id === raw.activeFightId)
            ? raw.activeFightId
            : (fights[0] ? fights[0].id : null);
        const event = raw.event && typeof raw.event === "object" ? raw.event : {};
        const settings = raw.settings && typeof raw.settings === "object" ? raw.settings : {};
        const thresholds = normalizeExposureThresholds(settings.requiredExposurePercent, settings.warningExposurePercent);
        const sync = raw.sync && typeof raw.sync === "object" ? raw.sync : {};
        const recovery = raw.recovery && typeof raw.recovery === "object" ? raw.recovery : {};

        return {
            version: SCHEMA_VERSION,
            sessionId: cleanText(raw.sessionId) || fallback.sessionId,
            revision: Number.isFinite(Number(raw.revision)) ? Math.max(0, Number(raw.revision)) : 0,
            event: {
                name: cleanText(event.name),
                date: cleanText(event.date),
                venue: cleanText(event.venue),
                sourceUrl: cleanText(event.sourceUrl),
                elementName: cleanText(event.elementName) || "Cloudbet",
                createdAt: cleanText(event.createdAt) || fallback.event.createdAt,
                updatedAt: cleanText(event.updatedAt) || fallback.event.updatedAt
            },
            fights,
            activeFightId,
            issues: Array.isArray(raw.issues) ? raw.issues.map(normalizeIssue).filter((issue) => issue.text) : [],
            settings: {
                appsScriptUrl: cleanText(settings.appsScriptUrl) || DEFAULT_APPS_SCRIPT_URL,
                syncKey: cleanText(settings.syncKey) || DEFAULT_SYNC_KEY,
                autoSync: settings.autoSync !== false,
                thomasStyle: typeof settings.thomasStyle === "boolean" ? settings.thomasStyle : DEFAULT_THOMAS_STYLE,
                requiredExposurePercent: thresholds.requiredExposurePercent,
                warningExposurePercent: thresholds.warningExposurePercent
            },
            sync: {
                status: cleanText(sync.status) || "pending",
                lastAttempt: cleanText(sync.lastAttempt),
                lastSuccess: cleanText(sync.lastSuccess),
                sheetUrl: cleanText(sync.sheetUrl),
                tabName: cleanText(sync.tabName),
                error: cleanText(sync.error, true)
            },
            recovery: {
                totalWasRunning: Boolean(recovery.totalWasRunning),
                visibleWasRunning: Boolean(recovery.visibleWasRunning),
                checkpointAt: cleanText(recovery.checkpointAt)
            },
            lastSavedAt: cleanText(raw.lastSavedAt)
        };
    }

    function loadState() {
        let primaryError = null;
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const normalized = normalizeLoadedState(JSON.parse(raw));
                recoveredRunningState = normalized.recovery.totalWasRunning || normalized.recovery.visibleWasRunning;
                normalized.recovery.totalWasRunning = false;
                normalized.recovery.visibleWasRunning = false;
                return normalized;
            }
        } catch (error) {
            primaryError = error;
            console.error("Could not load the primary stopwatch state", error);
        }

        try {
            const fallback = localStorage.getItem(BACKUP_STORAGE_KEY);
            if (fallback) {
                const normalized = normalizeLoadedState(JSON.parse(fallback));
                recoveredRunningState = normalized.recovery.totalWasRunning || normalized.recovery.visibleWasRunning;
                normalized.recovery.totalWasRunning = false;
                normalized.recovery.visibleWasRunning = false;
                restoredFromFallback = true;
                return normalized;
            }
        } catch (error) {
            console.error("Could not load the fallback stopwatch state", error);
        }

        if (primaryError) storageAvailable = false;
        return makeDefaultState();
    }

    function finiteNonNegative(value) {
        const number = Number(value);
        return Number.isFinite(number) && number > 0 ? number : 0;
    }

    function normalizeExposureThresholds(requiredValue, warningValue) {
        const requiredExposurePercent = Number(requiredValue);
        const warningExposurePercent = Number(warningValue);
        if (Number.isFinite(requiredExposurePercent)
            && Number.isFinite(warningExposurePercent)
            && requiredExposurePercent > 0
            && requiredExposurePercent < warningExposurePercent
            && warningExposurePercent <= 100) {
            return { requiredExposurePercent, warningExposurePercent };
        }
        return {
            requiredExposurePercent: DEFAULT_REQUIRED_EXPOSURE_PERCENT,
            warningExposurePercent: DEFAULT_WARNING_EXPOSURE_PERCENT
        };
    }

    function constrainedTiming(totalValue, visibleValue) {
        const visibleMs = finiteNonNegative(visibleValue);
        return {
            totalMs: Math.max(finiteNonNegative(totalValue), visibleMs),
            visibleMs
        };
    }

    function cleanText(value, keepNewlines = false) {
        if (value === null || value === undefined) return "";
        const text = String(value).replace(/\u0000/g, "");
        return keepNewlines ? text.trim() : text.replace(/\s+/g, " ").trim();
    }

    function makeRuntime(fightId) {
        const fight = state.fights.find((item) => item.id === fightId);
        const timing = fight ? constrainedTiming(fight.totalMs, fight.visibleMs) : { totalMs: 0, visibleMs: 0 };
        return {
            fightId: fight ? fight.id : null,
            totalMs: timing.totalMs,
            visibleMs: timing.visibleMs,
            totalRunning: false,
            visibleRunning: false,
            totalStartedAt: 0,
            visibleStartedAt: 0
        };
    }

    function enforceExposureLimit(at = performance.now()) {
        if (!runtime.fightId || !runtime.visibleRunning || runtime.totalRunning) return false;

        const visibleMs = runtime.visibleMs + Math.max(0, at - runtime.visibleStartedAt);
        if (visibleMs < runtime.totalMs) return false;

        // Start total at the exact 100% boundary. Backdating the start to that
        // boundary keeps both clocks synchronized even when a render frame arrives late.
        const timeUntilBoundary = Math.max(0, runtime.totalMs - runtime.visibleMs);
        runtime.totalStartedAt = Math.min(at, runtime.visibleStartedAt + timeUntilBoundary);
        runtime.totalRunning = true;
        state.recovery.totalWasRunning = true;
        state.recovery.visibleWasRunning = true;
        state.recovery.checkpointAt = nowIso();
        return true;
    }

    function getRuntimeValues(at = performance.now()) {
        enforceExposureLimit(at);
        const rawTotal = runtime.totalMs + (runtime.totalRunning ? Math.max(0, at - runtime.totalStartedAt) : 0);
        const rawVisible = runtime.visibleMs + (runtime.visibleRunning ? Math.max(0, at - runtime.visibleStartedAt) : 0);
        return {
            totalMs: Math.max(rawTotal, rawVisible),
            visibleMs: rawVisible
        };
    }

    function checkpointRuntime({ stopTotal = false, stopVisible = false, markDraft = true } = {}) {
        if (!runtime.fightId) return false;
        const at = performance.now();
        const values = getRuntimeValues(at);
        const fight = state.fights.find((item) => item.id === runtime.fightId);
        if (!fight) return false;

        const changed = Math.abs(values.totalMs - fight.totalMs) >= 0.5
            || Math.abs(values.visibleMs - fight.visibleMs) >= 0.5;
        fight.totalMs = values.totalMs;
        fight.visibleMs = values.visibleMs;
        if (changed && markDraft) {
            fight.status = values.totalMs > 0 || values.visibleMs > 0 ? "draft" : "pending";
            fight.updatedAt = nowIso();
        }

        runtime.totalMs = values.totalMs;
        runtime.visibleMs = values.visibleMs;
        runtime.totalStartedAt = at;
        runtime.visibleStartedAt = at;
        if (stopTotal) runtime.totalRunning = false;
        if (stopVisible) runtime.visibleRunning = false;
        state.recovery.totalWasRunning = runtime.totalRunning;
        state.recovery.visibleWasRunning = runtime.visibleRunning;
        state.recovery.checkpointAt = nowIso();
        return changed;
    }

    function persistState({ checkpoint = true, quiet = true } = {}) {
        if (checkpoint) checkpointRuntime();
        state.lastSavedAt = nowIso();
        try {
            const serialized = JSON.stringify(state);
            if (restoredFromFallback) {
                localStorage.setItem(BACKUP_STORAGE_KEY, serialized);
                restoredFromFallback = false;
            } else {
                const previous = localStorage.getItem(STORAGE_KEY);
                if (previous) localStorage.setItem(BACKUP_STORAGE_KEY, previous);
            }
            localStorage.setItem(STORAGE_KEY, serialized);
            storageAvailable = true;
            renderSaveStatus();
            if (!quiet) toast("Saved safely in this browser.", "success");
            return true;
        } catch (error) {
            storageAvailable = false;
            console.error("Could not save stopwatch state", error);
            renderSaveStatus();
            if (!quiet) toast("Local save failed. Download a backup before closing.", "error");
            return false;
        }
    }

    function touchRevision() {
        state.revision += 1;
        state.event.updatedAt = nowIso();
    }

    function getActiveFight() {
        return state.fights.find((fight) => fight.id === state.activeFightId) || null;
    }

    function ensureActiveFight() {
        if (getActiveFight()) return true;
        toast("Add or select a fight before starting the timers.", "warning");
        openMatchCard();
        return false;
    }

    function activateFight(fightId, { announce = true } = {}) {
        const next = state.fights.find((fight) => fight.id === fightId);
        if (!next) return;
        const wasRunning = runtime.totalRunning || runtime.visibleRunning;
        checkpointRuntime({ stopTotal: true, stopVisible: true });
        state.activeFightId = next.id;
        runtime = makeRuntime(next.id);
        persistState({ checkpoint: false });
        renderAll();
        if (wasRunning && announce) toast("Timers were paused before switching fights.", "warning");
    }

    function startTotal() {
        if (!ensureActiveFight() || runtime.totalRunning) return;
        const at = performance.now();
        runtime.totalStartedAt = at;
        runtime.totalRunning = true;
        state.recovery.totalWasRunning = true;
        state.recovery.checkpointAt = nowIso();
        logFightAction(getActiveFight(), "startTotal");
        persistState({ checkpoint: false });
        renderAll();
        ensureRenderLoop();
    }

    function startVisible() {
        if (!ensureActiveFight() || runtime.visibleRunning) return;
        const at = performance.now();
        if (state.settings.thomasStyle && !runtime.totalRunning) {
            runtime.totalStartedAt = at;
            runtime.totalRunning = true;
            state.recovery.totalWasRunning = true;
        }
        runtime.visibleStartedAt = at;
        runtime.visibleRunning = true;
        const totalAutoStarted = enforceExposureLimit(at);
        state.recovery.visibleWasRunning = true;
        state.recovery.checkpointAt = nowIso();
        logFightAction(getActiveFight(), "startVisible");
        if (totalAutoStarted) logFightAction(getActiveFight(), "autoTotal");
        persistState({ checkpoint: false });
        renderAll();
        ensureRenderLoop();
        if (totalAutoStarted) toast("Total eligible started automatically at 100% exposure.", "info");
    }

    function startBoth() {
        if (!ensureActiveFight()) return;
        const at = performance.now();
        if (!runtime.totalRunning) {
            runtime.totalStartedAt = at;
            runtime.totalRunning = true;
        }
        if (!runtime.visibleRunning) {
            runtime.visibleStartedAt = at;
            runtime.visibleRunning = true;
        }
        state.recovery.totalWasRunning = true;
        state.recovery.visibleWasRunning = true;
        state.recovery.checkpointAt = nowIso();
        logFightAction(getActiveFight(), "startBoth");
        persistState({ checkpoint: false });
        renderAll();
        ensureRenderLoop();
    }

    function stopVisible() {
        if (!runtime.visibleRunning) return;
        checkpointRuntime({ stopVisible: true });
        logFightAction(getActiveFight(), "stopVisible");
        persistState({ checkpoint: false });
        renderAll();
    }

    function stopTotal() {
        if (!runtime.totalRunning) return;
        checkpointRuntime({ stopTotal: true, stopVisible: state.settings.thomasStyle });
        logFightAction(getActiveFight(), "stopTotal");
        persistState({ checkpoint: false });
        renderAll();
    }

    function stopAll() {
        if (!runtime.totalRunning && !runtime.visibleRunning) return;
        checkpointRuntime({ stopTotal: true, stopVisible: true });
        logFightAction(getActiveFight(), "stopAll");
        persistState({ checkpoint: false });
        renderAll();
    }

    function toggleTotal() {
        if (runtime.totalRunning) stopTotal();
        else startTotal();
    }

    function toggleVisible() {
        if (runtime.visibleRunning) stopVisible();
        else startVisible();
    }

    function resetDraft() {
        const fight = getActiveFight();
        if (!fight) return;
        const values = getRuntimeValues();
        if (values.totalMs <= 0 && values.visibleMs <= 0) return;
        if (!window.confirm(`Reset all timing for ${fight.label}?`)) return;
        const wasComplete = fight.status === "complete";
        runtime = {
            fightId: fight.id,
            totalMs: 0,
            visibleMs: 0,
            totalRunning: false,
            visibleRunning: false,
            totalStartedAt: 0,
            visibleStartedAt: 0
        };
        fight.totalMs = 0;
        fight.visibleMs = 0;
        fight.status = "pending";
        fight.updatedAt = nowIso();
        logFightAction(fight, "reset");
        if (wasComplete) {
            fight.revision += 1;
            touchRevision();
        }
        state.recovery.totalWasRunning = false;
        state.recovery.visibleWasRunning = false;
        persistState({ checkpoint: false });
        if (wasComplete) scheduleSync();
        renderAll();
        toast("Current measurement reset.", "warning");
    }

    function saveActiveFight(goToNext = false) {
        const fight = getActiveFight();
        if (!fight) {
            ensureActiveFight();
            return;
        }
        checkpointRuntime({ stopTotal: true, stopVisible: true });
        if (fight.totalMs <= 0) {
            persistState({ checkpoint: false });
            renderAll();
            toast("Total eligible time must be greater than zero before saving.", "warning");
            return;
        }
        fight.status = "complete";
        fight.updatedAt = nowIso();
        fight.revision += 1;
        logFightAction(fight, "save");
        touchRevision();
        persistState({ checkpoint: false });
        scheduleSync();
        toast(`${fight.label} saved.`, "success");

        if (goToNext) {
            const currentIndex = state.fights.findIndex((item) => item.id === fight.id);
            const laterIncomplete = state.fights.find((item, index) => index > currentIndex && item.status !== "complete");
            const immediateNext = state.fights[currentIndex + 1];
            const next = laterIncomplete || immediateNext;
            if (next) activateFight(next.id, { announce: false });
            else renderAll();
        } else {
            renderAll();
        }
    }

    function formatClock(ms, includeCentiseconds = true) {
        const rawMs = Math.max(0, Number(ms) || 0);
        const safeMs = includeCentiseconds ? rawMs : Math.round(rawMs / 1000) * 1000;
        const totalCentiseconds = Math.floor(safeMs / 10);
        const centiseconds = totalCentiseconds % 100;
        const totalSeconds = Math.floor(totalCentiseconds / 100);
        const seconds = totalSeconds % 60;
        const totalMinutes = Math.floor(totalSeconds / 60);
        const minutes = totalMinutes % 60;
        const hours = Math.floor(totalMinutes / 60);
        const base = hours > 0
            ? `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
            : `${String(totalMinutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
        return includeCentiseconds ? `${base}.${String(centiseconds).padStart(2, "0")}` : base;
    }

    function roundedReportSeconds(ms) {
        return Math.max(0, Math.round((Number(ms) || 0) / 1000));
    }

    function formatReportMmSs(ms) {
        const totalSeconds = roundedReportSeconds(ms);
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;
        return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
    }

    function formatReportHhMmSs(ms) {
        const totalSeconds = roundedReportSeconds(ms);
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor(totalSeconds / 60) % 60;
        const seconds = totalSeconds % 60;
        return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
    }

    function exposureRatio(visibleMs, totalMs) {
        return totalMs > 0 ? Math.min(Math.max(visibleMs / totalMs, 0), 1) : 0;
    }

    function exposureAssessment(visibleMs, totalMs) {
        if (!(totalMs > 0)) {
            return { key: "neutral", label: "Not measured", percent: 0 };
        }
        const percent = Number((exposureRatio(visibleMs, totalMs) * 100).toFixed(1));
        if (percent < state.settings.requiredExposurePercent) {
            return { key: "critical", label: "Under minimum", percent };
        }
        if (percent < state.settings.warningExposurePercent) {
            return { key: "warning", label: "Warning", percent };
        }
        return { key: "good", label: "On target", percent };
    }

    function setExposureLevel(element, assessment) {
        if (element) element.dataset.exposureLevel = assessment.key;
    }

    function setTextIfChanged(element, value) {
        if (element && element.textContent !== value) element.textContent = value;
    }

    function exposurePaceMetrics(visibleMs, totalMs) {
        if (!(totalMs > 0)) return null;
        const requiredRatio = state.settings.requiredExposurePercent / 100;
        const warningRatio = state.settings.warningExposurePercent / 100;
        const balanceMs = visibleMs - requiredRatio * totalMs;
        const deficitMs = Math.max(0, -balanceMs);
        const recoveryEligibleMs = deficitMs > 0 ? deficitMs / (warningRatio - requiredRatio) : 0;
        return {
            balanceMs,
            deficitMs,
            recoveryEligibleMs,
            recoveryVisibleMs: recoveryEligibleMs * warningRatio
        };
    }

    function formatRecoveryClock(ms) {
        return formatReportMmSs(ms);
    }

    function formatThresholdPercent(value) {
        return Number(value).toFixed(1).replace(/\.0$/, "");
    }

    function formatPercent(visibleMs, totalMs, decimals = 1) {
        const ratio = exposureRatio(visibleMs, totalMs);
        return `${(ratio * 100).toFixed(decimals)}%`;
    }

    function formatFriendlyTime(iso) {
        if (!iso) return "Waiting for changes";
        const date = new Date(iso);
        if (Number.isNaN(date.getTime())) return "Saved";
        return `at ${date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" })}`;
    }

    function renderSaveStatus() {
        els.lastSavedText.textContent = storageAvailable
            ? formatFriendlyTime(state.lastSavedAt)
            : "Storage unavailable";
    }

    function renderHeader() {
        const title = state.event.name || "Set up an event to begin";
        const metadata = [state.event.date ? formatEventDate(state.event.date) : "", state.event.venue].filter(Boolean);
        els.eventTitle.textContent = title;
        els.eventKicker.textContent = metadata.join(" • ") || "No event configured";
        document.title = state.event.name ? `${state.event.name} — Exposure Tracker` : "PFL Exposure Tracker";
        renderSaveStatus();
        renderSyncStatus();
    }

    function renderSyncStatus() {
        const configured = Boolean(state.settings.appsScriptUrl);
        let status = configured ? state.sync.status : "unconfigured";
        if (!navigator.onLine && configured) status = "pending";
        const map = {
            unconfigured: ["unconfigured", "Sheets not linked", "Local mode"],
            pending: ["pending", navigator.onLine ? "Sync pending" : "Waiting for internet", state.sync.lastAttempt ? formatFriendlyTime(state.sync.lastAttempt) : "Queued"],
            sending: ["pending", "Sending to Sheets", "Please wait"],
            sent: ["pending", "Verifying save", "Sheet received update"],
            synced: ["synced", "Google Sheet current", state.sync.lastSuccess ? formatFriendlyTime(state.sync.lastSuccess) : "Up to date"],
            error: ["error", "Sheets sync error", state.sync.error || "Retry from settings"]
        };
        const display = map[status] || map.pending;
        els.syncDot.className = `status-dot ${display[0]}`;
        els.syncStatusText.textContent = display[1];
        els.syncDetailText.textContent = display[2];
        els.syncIndicator.title = state.sync.error || display[2];
    }

    function renderFightList() {
        const previousScrollTop = els.fightList.scrollTop;
        const previousScrollLeft = els.fightList.scrollLeft;
        const activeIndex = state.fights.findIndex((fight) => fight.id === state.activeFightId);
        const selectionKey = state.activeFightId ? `${state.activeFightId}:${activeIndex}:${state.fights.length}` : "";
        const shouldRevealSelection = selectionKey !== lastFightListSelectionKey;
        let activeButton = null;
        els.fightList.replaceChildren();
        const completeCount = state.fights.filter((fight) => fight.status === "complete").length;
        const percent = state.fights.length ? Math.round((completeCount / state.fights.length) * 100) : 0;
        els.completedCount.textContent = `${completeCount} of ${state.fights.length} saved`;
        els.completionPercent.textContent = `${percent}%`;
        els.completionBar.style.width = `${percent}%`;

        state.fights.forEach((fight, index) => {
            const button = document.createElement("button");
            const timing = constrainedTiming(fight.totalMs, fight.visibleMs);
            const assessment = exposureAssessment(timing.visibleMs, timing.totalMs);
            button.type = "button";
            button.className = `fight-list-button${fight.id === state.activeFightId ? " active" : ""}`;
            if (fight.id === state.activeFightId) activeButton = button;
            setExposureLevel(button, assessment);
            button.setAttribute("aria-current", fight.id === state.activeFightId ? "true" : "false");

            const number = document.createElement("span");
            number.className = "fight-number";
            number.textContent = String(index + 1).padStart(2, "0");

            const names = document.createElement("span");
            names.className = "fight-names";
            const strong = document.createElement("strong");
            strong.textContent = fight.label;
            const small = document.createElement("small");
            small.textContent = timing.totalMs > 0
                ? `${formatPercent(timing.visibleMs, timing.totalMs)} exposure • ${assessment.label}`
                : "Not measured";
            names.append(strong, small);

            const status = document.createElement("span");
            status.className = `fight-status-icon ${fight.status}`;
            status.setAttribute("aria-label", fight.status);
            button.append(number, names, status);
            button.addEventListener("click", () => activateFight(fight.id));
            els.fightList.append(button);
        });

        els.fightList.scrollTop = previousScrollTop;
        els.fightList.scrollLeft = previousScrollLeft;
        lastFightListSelectionKey = selectionKey;
        if (shouldRevealSelection && activeButton) keepFightSelectionVisible(activeButton);
    }

    function keepFightSelectionVisible(button) {
        const listBounds = els.fightList.getBoundingClientRect();
        const buttonBounds = button.getBoundingClientRect();
        const inset = 4;

        if (buttonBounds.top < listBounds.top + inset) {
            els.fightList.scrollTop -= listBounds.top + inset - buttonBounds.top;
        } else if (buttonBounds.bottom > listBounds.bottom - inset) {
            els.fightList.scrollTop += buttonBounds.bottom - (listBounds.bottom - inset);
        }

        if (buttonBounds.left < listBounds.left + inset) {
            els.fightList.scrollLeft -= listBounds.left + inset - buttonBounds.left;
        } else if (buttonBounds.right > listBounds.right - inset) {
            els.fightList.scrollLeft += buttonBounds.right - (listBounds.right - inset);
        }
    }

    function renderCurrentFight() {
        const fight = getActiveFight();
        const index = fight ? state.fights.findIndex((item) => item.id === fight.id) : -1;
        els.fightPosition.textContent = fight ? `Fight ${index + 1} of ${state.fights.length} • ${fight.status}` : "Select a fight";
        els.currentFightTitle.textContent = fight ? fight.label : "No fight selected";
        els.trackedElementLabel.textContent = `Partner: ${state.event.elementName || "Cloudbet"}`;
        $("previousFightButton").disabled = index <= 0;
        $("nextFightButton").disabled = index < 0 || index >= state.fights.length - 1;
        [els.totalTimerButton, els.visibleTimerButton, $("startBothButton"), $("stopBothButton"), $("resetDraftButton"), $("saveFightButton"), $("saveNextButton")]
            .forEach((button) => { button.disabled = !fight; });
    }

    function renderLive(at = performance.now()) {
        const fight = getActiveFight();
        const totalAutoStarted = Boolean(fight && runtime.fightId === fight.id && enforceExposureLimit(at));
        if (totalAutoStarted) {
            checkpointRuntime();
            persistState({ checkpoint: false });
            toast("Total eligible started automatically at 100% exposure.", "info");
        }
        const values = fight && runtime.fightId === fight.id ? getRuntimeValues(at) : { totalMs: 0, visibleMs: 0 };
        const missingMs = Math.max(0, values.totalMs - values.visibleMs);
        const exposure = exposureRatio(values.visibleMs, values.totalMs);
        const assessment = exposureAssessment(values.visibleMs, values.totalMs);

        els.totalTimer.textContent = formatClock(values.totalMs);
        els.visibleTimer.textContent = formatClock(values.visibleMs);
        els.missingTimer.textContent = formatClock(missingMs);
        els.exposurePercent.textContent = `${assessment.percent.toFixed(1)}%`;
        setTextIfChanged(els.liveExposureStatus, assessment.label);
        setExposureLevel(els.exposureCard, assessment);
        setExposureLevel(els.exposureMeter, assessment);
        els.exposureFraction.textContent = `${(values.visibleMs / 1000).toFixed(2)} / ${(values.totalMs / 1000).toFixed(2)} seconds`;
        els.exposureMeterFill.style.width = `${exposure * 100}%`;
        els.exposureMeterMarker.style.left = `${exposure * 100}%`;
        els.totalTimerButton.classList.toggle("running", runtime.totalRunning);
        els.visibleTimerButton.classList.toggle("running", runtime.visibleRunning);
        els.totalRunState.textContent = runtime.totalRunning ? "Running" : "Paused";
        els.visibleRunState.textContent = runtime.visibleRunning ? "Visible" : "Paused";

        if (at - lastSummaryRender > 200) {
            renderSummary(values);
            lastSummaryRender = at;
        }
    }

    function ensureRenderLoop() {
        if (renderFrame !== null) return;
        const tick = (at) => {
            renderLive(at);
            if (runtime.totalRunning || runtime.visibleRunning) {
                renderFrame = requestAnimationFrame(tick);
            } else {
                renderFrame = null;
            }
        };
        renderFrame = requestAnimationFrame(tick);
    }

    function totalsWithLive(activeValues = null) {
        let totalMs = 0;
        let visibleMs = 0;
        state.fights.forEach((fight) => {
            const source = activeValues && fight.id === state.activeFightId && runtime.fightId === fight.id
                ? activeValues
                : fight;
            const timing = constrainedTiming(source.totalMs, source.visibleMs);
            totalMs += timing.totalMs;
            visibleMs += timing.visibleMs;
        });
        return { totalMs, visibleMs, missingMs: Math.max(0, totalMs - visibleMs) };
    }

    function renderSummary(activeValues = null) {
        const activeFight = getActiveFight();
        const liveActiveValues = activeValues || (activeFight ? getRuntimeValues() : null);
        const totals = totalsWithLive(liveActiveValues);
        const exposure = exposureRatio(totals.visibleMs, totals.totalMs);
        const assessment = exposureAssessment(totals.visibleMs, totals.totalMs);
        const pace = exposurePaceMetrics(totals.visibleMs, totals.totalMs);
        els.overallExposure.textContent = `${assessment.percent.toFixed(1)}%`;
        setTextIfChanged(els.overallExposureStatus, assessment.label);
        setExposureLevel(els.summaryHero, assessment);
        setExposureLevel(els.paceBalanceValue, assessment);
        els.summaryRing.style.setProperty("--ring", `${exposure * 100}%`);
        els.summaryVisible.textContent = formatClock(totals.visibleMs);
        els.summaryMissing.textContent = formatClock(totals.missingMs);
        els.summaryTotal.textContent = formatClock(totals.totalMs);

        if (!pace) {
            els.paceBalanceValue.textContent = "—";
            els.paceRecoveryRow.hidden = true;
        } else {
            const roundedBalanceMs = Math.abs(pace.balanceMs) < 500 ? 0 : pace.balanceMs;
            els.paceBalanceValue.textContent = roundedBalanceMs < 0
                ? `${formatClock(Math.abs(roundedBalanceMs), false)} behind`
                : (roundedBalanceMs > 0 ? `${formatClock(roundedBalanceMs, false)} ahead` : "On pace");
            const showRecovery = assessment.key === "critical" && pace.deficitMs > 0;
            els.paceRecoveryRow.hidden = !showRecovery;
            if (showRecovery) {
                const warning = formatThresholdPercent(state.settings.warningExposurePercent);
                els.paceRecoveryLabel.textContent = `Next Fight Requirements @ ${warning}% Exposure`;
                els.paceRecoveryValue.textContent = `Ad Time: ${formatRecoveryClock(pace.recoveryVisibleMs)}\nFight Time: ${formatRecoveryClock(pace.recoveryEligibleMs)}`;
                els.paceRecoveryDetail.textContent = "To reach minimum exposure percentage";
                setExposureLevel(els.paceRecoveryRow, assessment);
            }
        }
    }

    function renderResults() {
        els.resultsBody.replaceChildren();
        els.emptyResults.classList.toggle("show", state.fights.length === 0);
        $("copyReportButton").disabled = state.fights.length === 0;
        $("downloadCsvButton").disabled = state.fights.length === 0;
        $("reportButton").disabled = state.fights.length === 0;

        state.fights.forEach((fight, index) => {
            const row = document.createElement("tr");
            const timing = constrainedTiming(fight.totalMs, fight.visibleMs);
            const assessment = exposureAssessment(timing.visibleMs, timing.totalMs);
            setExposureLevel(row, assessment);
            const missingMs = Math.max(0, timing.totalMs - timing.visibleMs);
            const values = [
                String(index + 1),
                fight.label,
                formatClock(timing.visibleMs),
                formatClock(missingMs),
                formatClock(timing.totalMs),
                formatPercent(timing.visibleMs, timing.totalMs)
            ];
            values.forEach((value, valueIndex) => {
                const cell = document.createElement("td");
                if (valueIndex === 5) {
                    cell.className = "table-exposure";
                    const exposureValue = document.createElement("span");
                    exposureValue.className = "table-exposure-value";
                    exposureValue.textContent = value;
                    const exposureState = document.createElement("small");
                    exposureState.className = "table-exposure-state";
                    exposureState.textContent = assessment.label;
                    cell.setAttribute("aria-label", `${value}, ${assessment.label}`);
                    cell.append(exposureValue, exposureState);
                } else {
                    cell.textContent = value;
                    if (valueIndex === 1) cell.className = "table-fight-name";
                }
                row.append(cell);
            });

            const statusCell = document.createElement("td");
            const badge = document.createElement("span");
            badge.className = `status-badge ${fight.status}`;
            badge.textContent = fight.status;
            statusCell.append(badge);
            row.append(statusCell);

            const actionCell = document.createElement("td");
            const editButton = document.createElement("button");
            editButton.type = "button";
            editButton.className = "row-action";
            editButton.textContent = "Edit";
            editButton.addEventListener("click", () => openEditFight(fight.id));
            const historyButton = document.createElement("button");
            historyButton.type = "button";
            historyButton.className = "row-action";
            historyButton.textContent = "History";
            historyButton.addEventListener("click", () => openFightHistory(fight.id));
            actionCell.append(editButton, historyButton);
            row.append(actionCell);
            els.resultsBody.append(row);
        });
    }

    function renderIssues() {
        els.issuesList.replaceChildren();
        els.emptyIssues.hidden = state.issues.length > 0;
        state.issues.forEach((issue) => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "issue-item";
            const matchup = issueFightLabel(issue);
            if (matchup) button.append(dom("span", "issue-matchup", matchup));
            button.append(dom("span", "issue-text", issue.text));
            button.addEventListener("click", () => openIssueDialog(issue.id));
            els.issuesList.append(button);
        });
    }

    function renderAll() {
        renderHeader();
        renderFightList();
        renderCurrentFight();
        renderTimerMode();
        renderResults();
        renderIssues();
        renderLive();
        renderSummary(getActiveFight() ? getRuntimeValues() : null);
        lastSummaryRender = performance.now();
        updateOpenSheetLink();
    }

    function renderTimerMode() {
        if (state.settings.thomasStyle) {
            els.timerModeTitle.textContent = "Thomas Style is on.";
            els.timerModeDescription.textContent = "Starting On-screen also starts Total eligible, and stopping Total eligible stops On-screen. The 100% exposure limit remains active.";
            return;
        }
        els.timerModeTitle.textContent = "Independent timers with a 100% limit.";
        els.timerModeDescription.textContent = "Either timer can be stopped on its own. If On-screen reaches 100% while Total eligible is paused, Total eligible starts automatically and both continue together.";
    }

    function splitMatchup(label) {
        const cleaned = cleanText(label)
            .replace(/^\[|\]$/g, "")
            .replace(/^\s*\d+[.)-]\s*/, "");
        const match = cleaned.match(/^(.+?)\s+(?:vs\.?|v\.?|versus)\s+(.+)$/i);
        if (!match) return { fighter1: cleaned, fighter2: "" };
        return { fighter1: cleanText(match[1]), fighter2: cleanText(match[2]) };
    }

    function formatMatchup(fighter1, fighter2) {
        const first = cleanText(fighter1);
        const second = cleanText(fighter2);
        if (first && second) return `${first} vs ${second}`;
        return first || second;
    }

    function normalizedName(value) {
        return cleanText(value)
            .normalize("NFKD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, " ")
            .trim();
    }

    function matchupKey(fight) {
        const parsed = splitMatchup(fight.label || formatMatchup(fight.fighter1, fight.fighter2));
        const names = [fight.fighter1 || parsed.fighter1, fight.fighter2 || parsed.fighter2]
            .map(normalizedName)
            .filter(Boolean)
            .sort();
        return names.join("|");
    }

    function makeFight(input, index = 0) {
        const parsed = splitMatchup(cleanText(input && input.label));
        const fighter1 = cleanText(input && input.fighter1) || parsed.fighter1;
        const fighter2 = cleanText(input && input.fighter2) || parsed.fighter2;
        return normalizeFight({
            id: cleanText(input && input.id) || newId("fight"),
            remoteId: cleanText(input && input.remoteId),
            fighter1,
            fighter2,
            label: formatMatchup(fighter1, fighter2) || cleanText(input && input.label) || `Fight ${index + 1}`,
            totalMs: finiteNonNegative(input && input.totalMs),
            visibleMs: finiteNonNegative(input && input.visibleMs),
            status: input && input.status,
            notes: cleanText(input && input.notes, true),
            updatedAt: cleanText(input && input.updatedAt),
            revision: Number(input && input.revision) || 0
        }, index);
    }

    function mergeImportedCard(imported) {
        const existingByKey = new Map(cardDraft.map((fight) => [matchupKey(fight), fight]));
        const existingByRemote = new Map(cardDraft.filter((fight) => fight.remoteId).map((fight) => [fight.remoteId, fight]));
        const merged = [];
        const seen = new Set();
        imported.forEach((rawFight, index) => {
            const incoming = makeFight(rawFight, index);
            const key = matchupKey(incoming);
            if (!key || seen.has(key)) return;
            seen.add(key);
            const existing = (incoming.remoteId && existingByRemote.get(incoming.remoteId)) || existingByKey.get(key);
            merged.push(existing
                ? { ...existing, ...incoming, id: existing.id, totalMs: existing.totalMs, visibleMs: existing.visibleMs, status: existing.status, notes: existing.notes, revision: existing.revision }
                : incoming);
        });
        const preserved = cardDraft.filter((fight) => {
            const key = matchupKey(fight);
            return key && !seen.has(key) && (fight.totalMs > 0 || fight.status === "complete" || fight.notes);
        });
        preserved.forEach((fight) => merged.push(fight));
        cardDraft = merged.map((fight, index) => ({ ...fight, order: index + 1 }));
        renderCardEditor();
        if (preserved.length) {
            toast(`${preserved.length} previously measured fight${preserved.length === 1 ? " was" : "s were"} kept at the end of the card.`, "warning", 6000);
        }
    }

    function openMatchCard() {
        if (runtime.totalRunning || runtime.visibleRunning) {
            checkpointRuntime({ stopTotal: true, stopVisible: true });
            persistState({ checkpoint: false });
            toast("Timers paused while editing the match card.", "warning");
        }
        cardDraft = state.fights.map((fight) => ({ ...fight }));
        cardDraftSourceUrl = canonicalPflEventUrl(state.event.sourceUrl);
        cardDraftStartsNewSession = false;
        els.eventNameInput.value = state.event.name;
        els.eventDateInput.value = state.event.date;
        els.eventVenueInput.value = state.event.venue;
        els.elementNameInput.value = state.event.elementName || "Cloudbet";
        els.pflUrlInput.value = state.event.sourceUrl;
        els.fightPasteInput.value = "";
        renderCardEditor();
        if (!els.matchCardDialog.open) els.matchCardDialog.showModal();
        void loadPflEvents();
    }

    function renderCardEditor() {
        els.cardEditorList.replaceChildren();
        if (cardDraft.length === 0) {
            const empty = document.createElement("p");
            empty.className = "empty-copy";
            empty.style.padding = "12px";
            empty.textContent = "No fights added yet.";
            els.cardEditorList.append(empty);
            return;
        }

        cardDraft.forEach((fight, index) => {
            const row = document.createElement("div");
            row.className = "card-edit-row";
            const order = document.createElement("span");
            order.textContent = String(index + 1).padStart(2, "0");
            const input = document.createElement("input");
            input.value = fight.label;
            input.setAttribute("aria-label", `Fight ${index + 1} matchup`);
            input.placeholder = "Fighter A vs Fighter B";
            input.addEventListener("input", () => {
                const parsed = splitMatchup(input.value);
                fight.label = cleanText(input.value);
                fight.fighter1 = parsed.fighter1;
                fight.fighter2 = parsed.fighter2;
            });
            const up = makeCardRowButton("↑", "Move up", () => moveCardFight(index, index - 1));
            const down = makeCardRowButton("↓", "Move down", () => moveCardFight(index, index + 1));
            const remove = makeCardRowButton("×", "Remove fight", () => removeCardFight(index), "delete");
            up.disabled = index === 0;
            down.disabled = index === cardDraft.length - 1;
            row.append(order, input, up, down, remove);
            els.cardEditorList.append(row);
        });
    }

    function makeCardRowButton(text, label, handler, extraClass = "") {
        const button = document.createElement("button");
        button.type = "button";
        button.className = `card-row-button ${extraClass}`.trim();
        button.textContent = text;
        button.setAttribute("aria-label", label);
        button.addEventListener("click", handler);
        return button;
    }

    function moveCardFight(from, to) {
        if (to < 0 || to >= cardDraft.length) return;
        const [fight] = cardDraft.splice(from, 1);
        cardDraft.splice(to, 0, fight);
        renderCardEditor();
    }

    function removeCardFight(index) {
        const fight = cardDraft[index];
        if (!fight) return;
        if ((fight.totalMs > 0 || fight.status === "complete") && !window.confirm(`Remove ${fight.label} and its saved measurement?`)) return;
        cardDraft.splice(index, 1);
        renderCardEditor();
    }

    function addBlankFight() {
        cardDraft.push(makeFight({ label: `Fight ${cardDraft.length + 1}` }, cardDraft.length));
        renderCardEditor();
        const inputs = els.cardEditorList.querySelectorAll("input");
        const last = inputs[inputs.length - 1];
        if (last) {
            last.select();
            last.scrollIntoView({ block: "nearest" });
        }
    }

    function parseCsvLine(line) {
        const cells = [];
        let cell = "";
        let quoted = false;
        for (let index = 0; index < line.length; index += 1) {
            const character = line[index];
            if (character === '"') {
                if (quoted && line[index + 1] === '"') {
                    cell += '"';
                    index += 1;
                } else {
                    quoted = !quoted;
                }
            } else if ((character === "," || character === "\t") && !quoted) {
                cells.push(cleanText(cell));
                cell = "";
            } else {
                cell += character;
            }
        }
        cells.push(cleanText(cell));
        return cells;
    }

    function parseCardText(text) {
        const source = String(text || "").trim();
        if (!source) return [];

        if (source.startsWith("[") || source.startsWith("{")) {
            try {
                const parsed = JSON.parse(source);
                const items = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.fights) ? parsed.fights : []);
                const jsonFights = items.map((item, index) => {
                    if (typeof item === "string") return makeFight({ label: item }, index);
                    return makeFight(item, index);
                }).filter((fight) => fight.label);
                if (jsonFights.length) return jsonFights;
            } catch (error) {
                console.debug("Input was not match-card JSON", error);
            }
        }

        const headings = /^(main card|prelims?|preliminary card|early card|fight card|bout|matchup|fighters?)\s*:?[\s-]*$/i;
        const results = [];
        source.split(/\r?\n/).forEach((rawLine) => {
            const line = cleanText(rawLine)
                .replace(/^[•●▪◦*-]\s*/, "")
                .replace(/^\d+[.)]\s*/, "")
                .replace(/^\[|\]$/g, "");
            if (!line || headings.test(line)) return;
            const vsMatch = line.match(/^(.+?)\s+(?:vs\.?|v\.?|versus)\s+(.+)$/i);
            if (vsMatch) {
                results.push(makeFight({ fighter1: vsMatch[1], fighter2: vsMatch[2] }, results.length));
                return;
            }
            const cells = parseCsvLine(line).filter(Boolean);
            if (cells.length >= 2 && !/fighter|matchup/i.test(cells[0])) {
                results.push(makeFight({ fighter1: cells[0], fighter2: cells[1] }, results.length));
            }
        });

        const seen = new Set();
        return results.filter((fight) => {
            const key = matchupKey(fight);
            if (!key || seen.has(key)) return false;
            seen.add(key);
            return true;
        });
    }

    function usePastedCard(text = els.fightPasteInput.value) {
        const parsed = parseCardText(text);
        if (!parsed.length) {
            toast("No matchups found. Use one “Fighter A vs Fighter B” line per fight.", "warning");
            return;
        }
        mergeImportedCard(parsed);
        toast(`${parsed.length} fights loaded into the card editor.`, "success");
    }

    function setPflBrowserStatus(message, status = "ready") {
        els.pflEventBrowserStatus.textContent = message;
        els.pflEventBrowserStatus.dataset.state = status;
    }

    function normalizeDiscoveredEvent(raw) {
        const parsedDate = parseDateKey(raw && (raw.date || raw.startDate));
        return {
            name: cleanText(raw && raw.name) || "PFL event",
            date: parsedDate ? parsedDate.key : "",
            startDate: cleanText(raw && raw.startDate),
            venue: cleanText(raw && raw.venue),
            broadcast: cleanText(raw && (raw.broadcast || raw.timeLabel)),
            status: cleanText(raw && raw.status),
            sourceUrl: canonicalPflEventUrl(raw && (raw.sourceUrl || raw.url))
        };
    }

    function renderPflEventBrowser(rawEvents) {
        const groups = [
            { key: "today", label: "Today", events: [] },
            { key: "yesterday", label: "Yesterday", events: [] },
            { key: "upcoming", label: "Upcoming", events: [] }
        ];
        const byKey = new Map(groups.map((group) => [group.key, group]));
        const seen = new Set();

        (Array.isArray(rawEvents) ? rawEvents : []).forEach((raw) => {
            const event = normalizeDiscoveredEvent(raw);
            const delta = calendarDayDelta(event.date);
            const status = event.status.toLowerCase();
            if (delta === null || delta < -1 || status.includes("cancelled") || status.includes("canceled")) return;
            if (delta > 0 && status.includes("completed")) return;
            const key = event.sourceUrl || `${event.date}|${event.name.toLowerCase()}`;
            if (seen.has(key)) return;
            seen.add(key);
            event.postponed = status.includes("postponed");
            event.bucket = delta === 0 ? "today" : (delta === -1 ? "yesterday" : "upcoming");
            byKey.get(event.bucket).events.push(event);
        });

        groups.forEach((group) => {
            group.events.sort((left, right) => left.date.localeCompare(right.date)
                || left.startDate.localeCompare(right.startDate)
                || left.name.localeCompare(right.name, undefined, { sensitivity: "base" }));
        });

        els.pflEventBrowser.replaceChildren();
        const monthNames = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
        groups.forEach((group) => {
            const section = document.createElement("section");
            section.className = "pfl-event-group";
            const heading = document.createElement("div");
            heading.className = "pfl-event-group-heading";
            const title = document.createElement("h4");
            title.textContent = group.label;
            const count = document.createElement("span");
            count.className = "pfl-event-count";
            count.textContent = String(group.events.length);
            heading.append(title, count);
            section.append(heading);

            if (!group.events.length) {
                const empty = document.createElement("p");
                empty.className = "pfl-event-empty";
                empty.textContent = group.key === "upcoming" ? "No upcoming cards are listed." : `No PFL event ${group.key}.`;
                section.append(empty);
            } else {
                const list = document.createElement("div");
                list.className = "pfl-event-list";
                group.events.forEach((event) => {
                    const date = parseDateKey(event.date);
                    const button = document.createElement("button");
                    button.type = "button";
                    button.className = "pfl-event-option";
                    button.dataset.selectable = event.sourceUrl && !event.postponed ? "true" : "false";
                    button.disabled = button.dataset.selectable !== "true";
                    const dateBlock = document.createElement("span");
                    dateBlock.className = "pfl-event-date";
                    const month = document.createElement("span");
                    month.textContent = date ? monthNames[date.month - 1] : "DATE";
                    const day = document.createElement("strong");
                    day.textContent = date ? String(date.day) : "—";
                    dateBlock.append(month, day);

                    const copy = document.createElement("span");
                    copy.className = "pfl-event-copy";
                    const name = document.createElement("strong");
                    name.textContent = event.name;
                    const meta = document.createElement("span");
                    meta.textContent = [event.broadcast, event.venue].filter(Boolean).join(" · ") || event.date;
                    copy.append(name, meta);

                    const action = document.createElement("span");
                    action.className = "pfl-event-action";
                    action.textContent = event.postponed ? "Postponed" : (event.sourceUrl ? "Load card →" : "Card unavailable");
                    button.append(dateBlock, copy, action);
                    if (!button.disabled) button.addEventListener("click", () => importPflCard(event.sourceUrl, button, event));
                    list.append(button);
                });
                section.append(list);
            }
            els.pflEventBrowser.append(section);
        });
    }

    async function loadPflEvents({ force = false } = {}) {
        if (!state.settings.appsScriptUrl) {
            els.pflEventBrowser.replaceChildren();
            setPflBrowserStatus("Connect the Google Apps Script bridge in Settings to browse official events.", "ready");
            const connectButton = document.createElement("button");
            connectButton.type = "button";
            connectButton.className = "secondary-button full";
            connectButton.textContent = "Open Settings";
            connectButton.addEventListener("click", () => {
                els.matchCardDialog.close();
                openSettings();
            });
            els.pflEventBrowser.append(connectButton);
            return;
        }
        const today = localDateKey();
        const cacheIsFresh = !force && pflEventsCache.today === today
            && Date.now() - pflEventsCache.fetchedAt < 5 * 60 * 1000;
        if (cacheIsFresh) {
            renderPflEventBrowser(pflEventsCache.events);
            setPflBrowserStatus("Official schedule loaded. Choose an event to populate its card.", "ready");
            return;
        }

        const requestId = ++pflEventsRequestId;
        setButtonBusy(els.refreshPflEventsButton, true, "Loading…");
        els.pflEventBrowser.setAttribute("aria-busy", "true");
        setPflBrowserStatus("Checking the official PFL schedule…", "loading");
        try {
            const response = await jsonpRequest("events", { today, refresh: force ? "1" : "" });
            if (requestId !== pflEventsRequestId) return;
            if (!response || !response.ok) throw new Error(response && response.error ? response.error : "PFL schedule lookup failed");
            const events = Array.isArray(response.events) ? response.events : [];
            pflEventsCache = { today, fetchedAt: Date.now(), events };
            renderPflEventBrowser(events);
            setPflBrowserStatus(events.length
                ? "Official schedule loaded. Choose an event to populate its card."
                : "The official schedule did not return any selectable events.", events.length ? "ready" : "error");
        } catch (error) {
            if (requestId !== pflEventsRequestId) return;
            if (!pflEventsCache.events.length) els.pflEventBrowser.replaceChildren();
            const detail = error && error.message ? error.message : "Could not load the PFL schedule.";
            setPflBrowserStatus(`${detail} If the bridge was already deployed, publish a new Apps Script version.`, "error");
        } finally {
            if (requestId === pflEventsRequestId) {
                els.pflEventBrowser.removeAttribute("aria-busy");
                setButtonBusy(els.refreshPflEventsButton, false);
            }
        }
    }

    function setPflImportBusy(busy, triggerButton) {
        els.pflEventBrowser.setAttribute("aria-busy", busy ? "true" : "false");
        els.pflEventBrowser.querySelectorAll(".pfl-event-option").forEach((button) => {
            button.disabled = busy || button.dataset.selectable !== "true";
        });
        els.refreshPflEventsButton.disabled = busy;
        if (triggerButton === els.pullPflButton) {
            setButtonBusy(els.pullPflButton, busy, "Pulling card…");
        } else {
            els.pullPflButton.disabled = busy;
        }
    }

    function cancelPflDialogRequests() {
        pflEventsRequestId += 1;
        pflCardRequestId += 1;
        setPflImportBusy(false, els.pullPflButton);
        setButtonBusy(els.refreshPflEventsButton, false);
        els.pflEventBrowser.removeAttribute("aria-busy");
    }

    function draftHasMeasurements() {
        return cardDraft.some((fight) => fight.totalMs > 0 || fight.visibleMs > 0 || fight.status === "complete" || cleanText(fight.notes));
    }

    async function importPflCard(inputUrl, triggerButton = els.pullPflButton, summary = null) {
        const url = canonicalPflEventUrl(inputUrl);
        if (!url) {
            toast("Use an official https://pflmma.com/event/… URL.", "warning");
            return;
        }
        if (!state.settings.appsScriptUrl) {
            toast("Connect the Google Apps Script bridge in Settings before pulling a PFL page.", "warning");
            return;
        }
        const hasExistingDraft = Boolean(cardDraft.length || cardDraftSourceUrl || state.event.name || state.issues.length);
        const switchingEvents = hasExistingDraft && url !== cardDraftSourceUrl;
        if (switchingEvents && (draftHasMeasurements() || state.issues.length || state.event.name)) {
            const eventName = summary && summary.name ? summary.name : "this PFL event";
            const confirmed = window.confirm(`Switch to ${eventName}? Your current measurements stay untouched until you save. Saving starts a separate event session and Google report so the existing report is not overwritten.`);
            if (!confirmed) return;
        }

        const requestId = ++pflCardRequestId;
        setPflImportBusy(true, triggerButton);
        setPflBrowserStatus(`Loading ${summary && summary.name ? summary.name : "the official match card"}…`, "loading");
        try {
            const response = await jsonpRequest("card", { url });
            if (requestId !== pflCardRequestId || !els.matchCardDialog.open) return;
            if (!response || !response.ok) throw new Error(response && response.error ? response.error : "PFL import failed");
            const officialStatus = cleanText(response.event && response.event.status).toLowerCase();
            if (officialStatus.includes("cancelled") || officialStatus.includes("canceled")) throw new Error("PFL marks this event as cancelled, so its card was not loaded.");
            if (officialStatus.includes("postponed")) throw new Error("PFL marks this event as postponed, so its card was not loaded.");
            const imported = Array.isArray(response.fights) ? response.fights : [];
            if (response.event) {
                els.eventNameInput.value = cleanText(response.event.name) || els.eventNameInput.value;
                const parsedDate = parseDateKey(response.event.date || response.event.startDate);
                els.eventDateInput.value = parsedDate ? parsedDate.key : els.eventDateInput.value;
                els.eventVenueInput.value = cleanText(response.event.venue) || els.eventVenueInput.value;
            }
            const canonicalResponseUrl = canonicalPflEventUrl(response.event && response.event.sourceUrl) || url;
            els.pflUrlInput.value = canonicalResponseUrl;
            if (switchingEvents) {
                cardDraft = imported.map((fight, index) => makeFight(fight, index));
                renderCardEditor();
            } else if (imported.length) {
                mergeImportedCard(imported);
            }
            cardDraftSourceUrl = canonicalResponseUrl;
            const originalSourceUrl = canonicalPflEventUrl(state.event.sourceUrl);
            const stateHasEventData = Boolean(state.event.name || state.fights.length || state.issues.length);
            cardDraftStartsNewSession = stateHasEventData && canonicalResponseUrl !== originalSourceUrl;
            const loadedName = cleanText(response.event && response.event.name) || cleanText(summary && summary.name) || "PFL event";
            if (imported.length) {
                const fightWord = imported.length === 1 ? "fight" : "fights";
                setPflBrowserStatus(`${loadedName} loaded with ${imported.length} ${fightWord}. Review the order, then save.`, "ready");
                toast(`${imported.length} ${fightWord} pulled from PFL. Review the order, then save.`, "success");
            } else {
                if (switchingEvents) renderCardEditor();
                setPflBrowserStatus(`${loadedName} details loaded, but PFL has not published any matchups yet.`, "ready");
                toast("Event details loaded. No matchups are published yet; you can add fights manually.", "warning", 6500);
            }
        } catch (error) {
            if (requestId !== pflCardRequestId) return;
            setPflBrowserStatus(error.message || "Could not pull that PFL match card.", "error");
            toast(error.message || "Could not pull that PFL match card.", "error");
        } finally {
            if (requestId === pflCardRequestId) setPflImportBusy(false, triggerButton);
        }
    }

    function pullPflCard() {
        return importPflCard(els.pflUrlInput.value, els.pullPflButton);
    }

    function saveMatchCard() {
        const cleanedFights = cardDraft
            .map((fight, index) => {
                const parsed = splitMatchup(fight.label);
                return normalizeFight({ ...fight, fighter1: parsed.fighter1, fighter2: parsed.fighter2, label: formatMatchup(parsed.fighter1, parsed.fighter2) || fight.label }, index);
            })
            .filter((fight) => cleanText(fight.label));
        const duplicateKeys = new Set();
        for (const fight of cleanedFights) {
            const key = matchupKey(fight);
            if (key && duplicateKeys.has(key)) {
                toast(`Remove the duplicate matchup: ${fight.label}.`, "warning");
                return false;
            }
            duplicateKeys.add(key);
        }

        const startingNewSession = cardDraftStartsNewSession;
        if (startingNewSession) {
            window.clearTimeout(syncTimer);
            syncTimer = null;
            state.sessionId = newId("session");
            state.revision = 0;
            state.issues = [];
            state.activeFightId = null;
            state.sync = {
                status: state.settings.appsScriptUrl ? "pending" : "unconfigured",
                lastAttempt: "",
                lastSuccess: "",
                sheetUrl: "",
                tabName: "",
                error: ""
            };
            state.recovery = { totalWasRunning: false, visibleWasRunning: false, checkpointAt: "" };
            state.event.createdAt = nowIso();
        }

        state.event.name = cleanText(els.eventNameInput.value) || "Untitled PFL Event";
        state.event.date = cleanText(els.eventDateInput.value);
        state.event.venue = cleanText(els.eventVenueInput.value);
        state.event.elementName = cleanText(els.elementNameInput.value) || "Cloudbet";
        state.event.sourceUrl = cardDraftSourceUrl;
        els.pflUrlInput.value = cardDraftSourceUrl;
        state.fights = cleanedFights.map((fight, index) => ({ ...fight, order: index + 1 }));
        state.issues.forEach((issue) => {
            const attachedFight = issue.fightId ? state.fights.find((fight) => fight.id === issue.fightId) : null;
            if (attachedFight) issue.fightLabel = attachedFight.label;
        });
        if (!state.fights.some((fight) => fight.id === state.activeFightId)) {
            state.activeFightId = state.fights[0] ? state.fights[0].id : null;
        }
        runtime = makeRuntime(state.activeFightId);
        touchRevision();
        persistState({ checkpoint: false });
        scheduleSync();
        renderAll();
        cardDraftStartsNewSession = false;
        toast(startingNewSession
            ? "New event session saved. Its Google report will stay separate from the previous event."
            : "Event and match card saved.", "success", startingNewSession ? 6500 : 4000);
        return true;
    }

    function setButtonBusy(button, busy, busyText = "Working…") {
        if (!button) return;
        if (busy) {
            if (!("originalText" in button.dataset)) button.dataset.originalText = button.textContent;
            button.textContent = busyText;
            button.disabled = true;
        } else {
            button.textContent = button.dataset.originalText || button.textContent;
            button.disabled = false;
            delete button.dataset.originalText;
        }
    }

    function parseTimeInput(value) {
        const text = String(value || "").trim().replace(/,/g, "");
        if (!text) return Number.NaN;
        if (/^\d+(?:\.\d+)?$/.test(text)) return Number(text) * 1000;
        const parts = text.split(":");
        if (parts.length < 2 || parts.length > 3 || parts.some((part) => !/^\d+(?:\.\d+)?$/.test(part))) return Number.NaN;
        const numbers = parts.map(Number);
        if (numbers[numbers.length - 1] >= 60) return Number.NaN;
        if (parts.length === 3 && numbers[1] >= 60) return Number.NaN;
        const seconds = parts.length === 3
            ? numbers[0] * 3600 + numbers[1] * 60 + numbers[2]
            : numbers[0] * 60 + numbers[1];
        return seconds * 1000;
    }

    function formatEditValue(ms) {
        return (Math.max(0, Number(ms) || 0) / 1000).toFixed(2);
    }

    function openEditFight(fightId) {
        const fight = state.fights.find((item) => item.id === fightId);
        if (!fight) return;
        if (fightId === state.activeFightId && (runtime.totalRunning || runtime.visibleRunning)) {
            stopAll();
            toast("Timers paused before editing this record.", "warning");
        } else if (fightId === state.activeFightId) {
            checkpointRuntime();
        }
        editingFightId = fightId;
        els.editFightTitle.textContent = fight.label;
        els.editTotalInput.value = formatEditValue(fight.totalMs);
        els.editVisibleInput.value = formatEditValue(fight.visibleMs);
        els.editNotesInput.value = fight.notes;
        els.editFightError.textContent = "";
        updateEditPreview();
        if (!els.editFightDialog.open) els.editFightDialog.showModal();
        requestAnimationFrame(() => els.editTotalInput.select());
    }

    function updateEditPreview() {
        const totalMs = parseTimeInput(els.editTotalInput.value);
        const visibleMs = parseTimeInput(els.editVisibleInput.value);
        const validNumbers = Number.isFinite(totalMs) && Number.isFinite(visibleMs) && totalMs >= 0 && visibleMs >= 0;
        const valid = validNumbers && visibleMs <= totalMs && (totalMs > 0 || visibleMs === 0);
        els.editMissingPreview.textContent = valid ? formatClock(Math.max(0, totalMs - visibleMs)) : "—";
        els.editExposurePreview.textContent = valid ? formatPercent(visibleMs, totalMs) : "—";
        if (validNumbers && totalMs === 0 && visibleMs > 0) {
            els.editFightError.textContent = "Total eligible time must be greater than zero.";
        } else if (validNumbers && visibleMs > totalMs) {
            els.editFightError.textContent = "On-screen time cannot be greater than total eligible time.";
        } else {
            els.editFightError.textContent = "";
        }
    }

    function saveFightEdit() {
        const fight = state.fights.find((item) => item.id === editingFightId);
        if (!fight) return false;
        const totalMs = parseTimeInput(els.editTotalInput.value);
        const visibleMs = parseTimeInput(els.editVisibleInput.value);
        if (!Number.isFinite(totalMs) || !Number.isFinite(visibleMs) || totalMs < 0 || visibleMs < 0) {
            els.editFightError.textContent = "Enter non-negative seconds or a time such as 4:21.25.";
            return false;
        }
        if (totalMs === 0 && visibleMs > 0) {
            els.editFightError.textContent = "Total eligible time must be greater than zero.";
            return false;
        }
        if (visibleMs > totalMs) {
            els.editFightError.textContent = "On-screen time cannot be greater than total eligible time.";
            return false;
        }

        fight.totalMs = totalMs;
        fight.visibleMs = visibleMs;
        fight.notes = cleanText(els.editNotesInput.value, true);
        fight.status = totalMs > 0 ? "complete" : "pending";
        fight.updatedAt = nowIso();
        fight.revision += 1;
        if (fight.id === state.activeFightId) runtime = makeRuntime(fight.id);
        touchRevision();
        persistState({ checkpoint: false });
        scheduleSync();
        renderAll();
        toast(`${fight.label} updated.`, "success");
        return true;
    }

    function clearEditedFight() {
        const fight = state.fights.find((item) => item.id === editingFightId);
        if (!fight || !window.confirm(`Clear the saved measurement for ${fight.label}?`)) return;
        fight.totalMs = 0;
        fight.visibleMs = 0;
        fight.status = "pending";
        fight.updatedAt = nowIso();
        fight.revision += 1;
        if (fight.id === state.activeFightId) runtime = makeRuntime(fight.id);
        touchRevision();
        persistState({ checkpoint: false });
        scheduleSync();
        renderAll();
        els.editFightDialog.close();
        toast("Measurement cleared.", "warning");
    }

    function openIssueDialog(issueId = null) {
        editingIssueId = issueId;
        const issue = state.issues.find((item) => item.id === issueId);
        const activeFight = getActiveFight();
        const attachedFight = issue && issue.fightId
            ? state.fights.find((fight) => fight.id === issue.fightId)
            : null;
        const candidateId = issue && issue.fightId ? issue.fightId : (activeFight ? activeFight.id : "");
        const candidateLabel = issue && issue.fightId
            ? ((attachedFight && attachedFight.label) || issue.fightLabel)
            : (activeFight ? activeFight.label : "");
        els.issueDialogTitle.textContent = issue ? "Edit issue" : "Add issue";
        els.issueTextInput.value = issue ? issue.text : "";
        els.issueAttachFightInput.dataset.fightId = candidateId;
        els.issueAttachFightInput.dataset.fightLabel = candidateLabel;
        els.issueAttachFightInput.disabled = !candidateId;
        els.issueAttachFightInput.checked = Boolean(issue && issue.fightId && candidateId);
        els.issueAttachFightLabel.textContent = candidateId
            ? `${issue && issue.fightId ? "Attached matchup" : "Current matchup"}: ${candidateLabel || "Matchup unavailable"}`
            : "Select a fight first to enable this option.";
        els.deleteIssueButton.hidden = !issue;
        els.saveIssueButton.textContent = issue ? "Save changes" : "Save issue";
        if (!els.issueDialog.open) els.issueDialog.showModal();
        requestAnimationFrame(() => els.issueTextInput.focus());
    }

    function issueFightLabel(issue) {
        if (!issue || !issue.fightId) return "";
        const fight = state.fights.find((item) => item.id === issue.fightId);
        return cleanText((fight && fight.label) || issue.fightLabel);
    }

    function saveIssue() {
        const text = cleanText(els.issueTextInput.value, true);
        if (!text) {
            toast("Enter an issue before saving.", "warning");
            return false;
        }
        const existing = state.issues.find((item) => item.id === editingIssueId);
        const attachToFight = els.issueAttachFightInput.checked && !els.issueAttachFightInput.disabled;
        const fightId = attachToFight ? cleanText(els.issueAttachFightInput.dataset.fightId) : "";
        const fightLabel = attachToFight ? cleanText(els.issueAttachFightInput.dataset.fightLabel) : "";
        if (existing) {
            existing.text = text;
            existing.fightId = fightId;
            existing.fightLabel = fightId ? fightLabel : "";
            existing.updatedAt = nowIso();
        } else {
            state.issues.push(normalizeIssue({
                id: newId("issue"),
                text,
                fightId,
                fightLabel,
                createdAt: nowIso(),
                updatedAt: nowIso()
            }));
        }
        touchRevision();
        persistState();
        scheduleSync();
        renderAll();
        toast(existing ? "Issue updated." : "Issue added.", "success");
        return true;
    }

    function deleteIssue() {
        const issue = state.issues.find((item) => item.id === editingIssueId);
        if (!issue || !window.confirm("Delete this issue?")) return;
        state.issues = state.issues.filter((item) => item.id !== issue.id);
        touchRevision();
        persistState();
        scheduleSync();
        renderAll();
        els.issueDialog.close();
        toast("Issue deleted.", "warning");
    }

    function isValidAppsScriptUrl(value) {
        try {
            const url = new URL(value);
            return url.protocol === "https:"
                && url.hostname === "script.google.com"
                && /^\/macros\/s\/[^/]+\/(?:exec|dev)$/.test(url.pathname);
        } catch (_error) {
            return false;
        }
    }

    function jsonpRequest(action, params = {}, overrides = {}) {
        const endpoint = cleanText(overrides.url || state.settings.appsScriptUrl);
        const key = overrides.key !== undefined ? cleanText(overrides.key) : state.settings.syncKey;
        if (!isValidAppsScriptUrl(endpoint)) return Promise.reject(new Error("Enter a valid Apps Script /exec URL"));

        return new Promise((resolve, reject) => {
            const callbackName = `__pflExposureCallback_${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`;
            const script = document.createElement("script");
            const timeout = window.setTimeout(() => finish(new Error("The Apps Script request timed out")), 25000);
            let settled = false;

            function finish(error, value) {
                if (settled) return;
                settled = true;
                window.clearTimeout(timeout);
                script.remove();
                try { delete window[callbackName]; } catch (_error) { window[callbackName] = undefined; }
                if (error) reject(error);
                else resolve(value);
            }

            window[callbackName] = (payload) => finish(null, payload);
            script.onerror = () => finish(new Error("Could not reach the Apps Script web app"));
            const url = new URL(endpoint);
            url.searchParams.set("action", action);
            url.searchParams.set("callback", callbackName);
            if (key) url.searchParams.set("key", key);
            Object.entries(params).forEach(([name, value]) => {
                if (value !== undefined && value !== null && value !== "") url.searchParams.set(name, String(value));
            });
            script.src = url.toString();
            document.head.append(script);
        });
    }

    function makeSyncPayload() {
        checkpointRuntime();
        return {
            action: "sync",
            schemaVersion: 1,
            syncKey: state.settings.syncKey,
            sessionId: state.sessionId,
            requestId: newId("sync"),
            revision: state.revision,
            sentAt: nowIso(),
            event: {
                name: state.event.name || "Untitled PFL Event",
                date: state.event.date,
                venue: state.event.venue,
                sourceUrl: state.event.sourceUrl,
                elementName: state.event.elementName || "Cloudbet"
            },
            thresholds: {
                requiredExposurePercent: state.settings.requiredExposurePercent,
                warningExposurePercent: state.settings.warningExposurePercent
            },
            fights: state.fights.map((fight, index) => {
                const timing = constrainedTiming(fight.totalMs, fight.visibleMs);
                return {
                    id: fight.id,
                    remoteId: fight.remoteId,
                    order: index + 1,
                    fighter1: fight.fighter1,
                    fighter2: fight.fighter2,
                    label: fight.label,
                    status: fight.status,
                    totalMs: timing.totalMs,
                    visibleMs: timing.visibleMs,
                    notes: fight.notes,
                    log: Array.isArray(fight.log) ? fight.log : [],
                    updatedAt: fight.updatedAt,
                    revision: fight.revision
                };
            }),
            issues: state.issues.map((issue) => ({ ...issue, fightLabel: issueFightLabel(issue) }))
        };
    }

    function scheduleSync({ immediate = false } = {}) {
        if (!state.settings.appsScriptUrl) {
            state.sync.status = "unconfigured";
            persistState({ checkpoint: false });
            renderSyncStatus();
            return;
        }
        state.sync.status = "pending";
        state.sync.error = "";
        persistState({ checkpoint: false });
        renderSyncStatus();
        if (!state.settings.autoSync && !immediate) return;
        window.clearTimeout(syncTimer);
        syncTimer = window.setTimeout(() => syncNow(), immediate ? 0 : SYNC_DEBOUNCE_MS);
    }

    function syncStatusMatchesRequest(status, expectedRequestId, expectedSentAt) {
        const statusRequestId = cleanText(status && status.requestId);
        if (statusRequestId) return statusRequestId === expectedRequestId;

        const statusTime = Date.parse(status && status.syncedAt ? status.syncedAt : "");
        const requestTime = Date.parse(expectedSentAt || "");
        if (Number.isFinite(statusTime) && Number.isFinite(requestTime)) {
            return statusTime >= requestTime;
        }

        const statusError = cleanText(status && status.error);
        const hasNoStoredStatus = (status.revision === undefined || status.revision === null)
            && !cleanText(status.syncedAt);
        return Boolean(
            statusError
            && statusError !== "No sync status found for this session."
            && hasNoStoredStatus
        );
    }

    function syncStatusConfirmsRequest(status, expectedRevision, expectedRequestId, expectedSentAt) {
        if (!status || !status.ok) return false;
        const statusRevision = Number(status.revision);
        const expectedRevisionNumber = Number(expectedRevision);
        if (!Number.isFinite(statusRevision) || !Number.isFinite(expectedRevisionNumber)) return false;
        return statusRevision > expectedRevisionNumber
            || (
                statusRevision === expectedRevisionNumber
                && syncStatusMatchesRequest(status, expectedRequestId, expectedSentAt)
            );
    }

    async function verifySync(expectedRevision, expectedSessionId, expectedRequestId, expectedSentAt, attempt = 0) {
        const maxAttempts = 20;
        await delay(Math.min(1000 + attempt * 500, 3000));
        if (state.sessionId !== expectedSessionId) return false;
        let status;
        try {
            status = await jsonpRequest("status", {
                sessionId: expectedSessionId,
                requestId: expectedRequestId
            });
        } catch (error) {
            if (attempt >= maxAttempts) throw error;
            return verifySync(expectedRevision, expectedSessionId, expectedRequestId, expectedSentAt, attempt + 1);
        }

        if (state.sessionId !== expectedSessionId) return false;
        if (syncStatusConfirmsRequest(status, expectedRevision, expectedRequestId, expectedSentAt)) {
            state.sync.status = "synced";
            state.sync.lastSuccess = cleanText(status.syncedAt) || nowIso();
            state.sync.sheetUrl = cleanText(status.sheetUrl) || state.sync.sheetUrl;
            state.sync.tabName = cleanText(status.tabName) || state.sync.tabName;
            state.sync.error = "";
            persistState({ checkpoint: false });
            renderHeader();
            updateOpenSheetLink();
            return true;
        }
        if (status && status.error && syncStatusMatchesRequest(status, expectedRequestId, expectedSentAt)) {
            const backendVersion = cleanText(status.version);
            throw new Error(`${status.error}${backendVersion ? ` [Backend ${backendVersion}]` : ""}`);
        }
        if (attempt >= maxAttempts) {
            throw new Error("The current update was sent, but its confirmation is still pending");
        }
        return verifySync(expectedRevision, expectedSessionId, expectedRequestId, expectedSentAt, attempt + 1);
    }

    async function syncNow({ showToast = false } = {}) {
        if (syncInFlight) {
            syncQueued = true;
            return;
        }
        if (!isValidAppsScriptUrl(state.settings.appsScriptUrl)) {
            state.sync.status = "unconfigured";
            renderSyncStatus();
            if (showToast) toast("Add a valid Apps Script /exec URL in Settings.", "warning");
            return;
        }
        if (!navigator.onLine) {
            state.sync.status = "pending";
            persistState({ checkpoint: false });
            renderSyncStatus();
            if (showToast) toast("Offline. The Sheet update is queued.", "warning");
            return;
        }

        syncInFlight = true;
        syncQueued = false;
        const payload = makeSyncPayload();
        const expectedRevision = payload.revision;
        const expectedSessionId = payload.sessionId;
        const expectedRequestId = payload.requestId;
        const expectedSentAt = payload.sentAt;
        state.sync.status = "sending";
        state.sync.lastAttempt = nowIso();
        state.sync.error = "";
        persistState({ checkpoint: false });
        renderSyncStatus();

        try {
            const body = JSON.stringify(payload);
            // fetch rejects keepalive requests whose body exceeds 64 KB with a bare
            // "Failed to fetch". Press history can push a full snapshot past that, so
            // keepalive is kept only for payloads small enough to qualify — it matters
            // for a send started as the page unloads, not for a routine sync.
            const request = {
                method: "POST",
                mode: "no-cors",
                cache: "no-store",
                headers: { "Content-Type": "text/plain;charset=UTF-8" },
                body
            };
            if (body.length < 50000) request.keepalive = true;
            await fetch(state.settings.appsScriptUrl, request);
            if (state.sessionId !== expectedSessionId) return;
            state.sync.status = "sent";
            persistState({ checkpoint: false });
            renderSyncStatus();
            const verified = await verifySync(
                expectedRevision,
                expectedSessionId,
                expectedRequestId,
                expectedSentAt
            );
            if (!verified) return;
            if (showToast) toast("Google Sheet is up to date.", "success");
        } catch (error) {
            if (state.sessionId !== expectedSessionId) return;
            state.sync.status = "error";
            state.sync.error = error.message || "Could not sync to Google Sheets";
            persistState({ checkpoint: false });
            renderSyncStatus();
            if (showToast) toast(state.sync.error, "error");
        } finally {
            syncInFlight = false;
            const sessionChanged = state.sessionId !== expectedSessionId;
            if (syncQueued || state.revision > expectedRevision) scheduleSync({ immediate: true });
            else if (sessionChanged) scheduleSync({ immediate: state.settings.autoSync });
        }
    }

    function delay(ms) {
        return new Promise((resolve) => window.setTimeout(resolve, ms));
    }

    function getHistoryFight() {
        return state.fights.find((fight) => fight.id === historyFightId) || null;
    }

    function openFightHistory(fightId) {
        if (!state.fights.length) {
            ensureActiveFight();
            return;
        }
        const wanted = cleanText(fightId);
        historyFightId = state.fights.some((fight) => fight.id === wanted)
            ? wanted
            : (state.activeFightId || state.fights[0].id);
        renderFightHistorySelect();
        renderFightHistory();
        if (!els.fightHistoryDialog.open) els.fightHistoryDialog.showModal();
    }

    function renderFightHistorySelect() {
        els.fightHistorySelect.replaceChildren();
        state.fights.forEach((fight, index) => {
            const option = document.createElement("option");
            option.value = fight.id;
            const count = Array.isArray(fight.log) ? fight.log.length : 0;
            option.textContent = `${index + 1}. ${fight.label} (${count} press${count === 1 ? "" : "es"})`;
            if (fight.id === historyFightId) option.selected = true;
            els.fightHistorySelect.append(option);
        });
    }

    function renderFightHistory() {
        const fight = getHistoryFight();
        els.fightHistoryList.replaceChildren();
        if (!fight) return;
        const suffix = fight.id === state.activeFightId ? " (selected fight)" : ` (${fight.status})`;
        els.fightHistoryTitle.textContent = `Press history — ${fight.label}${suffix}`;
        const entries = Array.isArray(fight.log) ? fight.log : [];
        if (!entries.length) {
            const empty = document.createElement("p");
            empty.className = "form-help";
            empty.textContent = "No presses recorded for this fight yet. Start a timer and the presses appear here.";
            els.fightHistoryList.append(empty);
            return;
        }
        entries.slice().reverse().forEach((entry) => {
            const row = document.createElement("div");
            row.className = "history-row";

            const meta = document.createElement("div");
            meta.className = "history-meta";
            const what = document.createElement("b");
            what.textContent = FIGHT_LOG_LABELS[entry.action] || entry.action;
            const when = document.createElement("span");
            when.textContent = formatFriendlyTime(entry.at);
            const times = document.createElement("span");
            times.className = "history-times";
            times.textContent = `Total ${formatClock(entry.totalMs, false)} · On-screen ${formatClock(entry.visibleMs, false)}`;
            meta.append(what, when, times);

            const apply = document.createElement("button");
            apply.type = "button";
            apply.className = "secondary-button";
            apply.textContent = "Set fight to this point";
            apply.addEventListener("click", () => rewindFightToLogEntry(entry.id));

            row.append(meta, apply);
            els.fightHistoryList.append(row);
        });
    }

    function rewindFightToLogEntry(entryId) {
        const fight = getHistoryFight();
        if (!fight) return;
        const entry = (fight.log || []).find((item) => item.id === entryId);
        if (!entry) return;
        const label = FIGHT_LOG_LABELS[entry.action] || entry.action;
        const summary = `Total ${formatClock(entry.totalMs, false)}, on-screen ${formatClock(entry.visibleMs, false)}`;
        if (!window.confirm(`Set ${fight.label} back to "${label}" ${formatFriendlyTime(entry.at)}?\n\n${summary}\n\nAnything timed after that point is discarded.`)) return;
        // Only the selected fight owns the running timers; correcting an already saved
        // fight must leave the live runtime alone.
        const isActive = fight.id === state.activeFightId;
        if (isActive) checkpointRuntime({ stopTotal: true, stopVisible: true });
        const timing = constrainedTiming(entry.totalMs, entry.visibleMs);
        fight.totalMs = timing.totalMs;
        fight.visibleMs = timing.visibleMs;
        fight.updatedAt = nowIso();
        fight.revision += 1;
        logFightAction(fight, "rewind");
        if (isActive) {
            runtime = makeRuntime(fight.id);
            state.recovery.totalWasRunning = false;
            state.recovery.visibleWasRunning = false;
        }
        touchRevision();
        persistState({ checkpoint: false });
        scheduleSync();
        renderAll();
        renderFightHistorySelect();
        renderFightHistory();
        toast(`${fight.label} set back to ${summary}.`, "success", 5000);
    }

    // Rebuilds local state from the snapshot the bridge stored for this session, so a
    // pasted ID continues the event on another browser and keeps writing to its sheet.
    function stateFromSnapshot(snapshot, sessionId) {
        const thresholds = snapshot.thresholds && typeof snapshot.thresholds === "object" ? snapshot.thresholds : {};
        return normalizeLoadedState({
            version: SCHEMA_VERSION,
            sessionId: cleanText(snapshot.sessionId) || sessionId,
            revision: snapshot.revision,
            event: snapshot.event,
            fights: snapshot.fights,
            issues: snapshot.issues,
            settings: {
                appsScriptUrl: state.settings.appsScriptUrl,
                syncKey: state.settings.syncKey,
                autoSync: state.settings.autoSync,
                thomasStyle: state.settings.thomasStyle,
                requiredExposurePercent: thresholds.requiredExposurePercent,
                warningExposurePercent: thresholds.warningExposurePercent
            },
            sync: { status: "pending" }
        });
    }

    // Accepts a bare ID or anything containing one. Copying the Session ID out of the
    // report sheet easily picks up the label cell too, and a pasted "Session ID
    // session_abc..." is otherwise sent verbatim and matches nothing.
    function extractSessionId(text) {
        const cleaned = cleanText(text);
        const match = cleaned.match(/session_[A-Za-z0-9_-]+/);
        return match ? match[0] : cleaned;
    }

    async function resumeSession() {
        const wanted = extractSessionId(els.resumeSessionInput.value);
        els.resumeSessionResult.className = "connection-result";
        if (!wanted) {
            els.resumeSessionResult.textContent = "Paste the Session ID you copied from the other browser.";
            els.resumeSessionResult.classList.add("error");
            return;
        }
        if (wanted === state.sessionId) {
            els.resumeSessionResult.textContent = "That is already this browser's session.";
            return;
        }
        if (!isValidAppsScriptUrl(state.settings.appsScriptUrl)) {
            els.resumeSessionResult.textContent = "Add a valid Apps Script /exec URL before resuming.";
            els.resumeSessionResult.classList.add("error");
            return;
        }
        els.resumeSessionResult.textContent = `Looking up ${wanted}…`;
        els.resumeSessionButton.disabled = true;
        try {
            const response = await jsonpRequest("snapshot", { sessionId: wanted });
            if (!response || response.ok !== true || !response.snapshot) {
                const detail = (response && response.error) || "No stored session was found for that ID.";
                throw new Error(`${detail} Looked up: ${wanted}`);
            }
            const incoming = stateFromSnapshot(response.snapshot, wanted);
            const eventName = incoming.event.name || "Untitled event";
            const confirmed = window.confirm(
                `Continue “${eventName}” with ${incoming.fights.length} fight(s)?\n\nThis replaces what is currently in this browser. Download a backup first if you need it.`
            );
            if (!confirmed) {
                els.resumeSessionResult.textContent = "Resume cancelled.";
                return;
            }
            checkpointRuntime({ stopTotal: true, stopVisible: true });
            state = incoming;
            runtime = makeRuntime(state.activeFightId);
            persistState({ checkpoint: false });
            renderAll();
            els.resumeSessionInput.value = "";
            els.resumeSessionResult.textContent = `Resumed “${eventName}”. This browser now updates the same Google Sheet.`;
            els.resumeSessionResult.classList.add("success");
            toast(`Resumed ${eventName}.`, "success", 6000);
            scheduleSync({ immediate: true });
        } catch (error) {
            els.resumeSessionResult.textContent = error.message || "That session could not be resumed.";
            els.resumeSessionResult.classList.add("error");
        } finally {
            els.resumeSessionButton.disabled = false;
        }
    }

    function openSettings() {
        els.requiredExposureInput.value = String(state.settings.requiredExposurePercent);
        els.warningExposureInput.value = String(state.settings.warningExposurePercent);
        els.thresholdSettingsError.textContent = "";
        els.thomasStyleInput.checked = state.settings.thomasStyle;
        els.autoSyncInput.checked = state.settings.autoSync;
        els.appsScriptUrlInput.value = state.settings.appsScriptUrl;
        els.syncKeyInput.value = state.settings.syncKey;
        els.sessionIdText.textContent = state.sessionId;
        els.resumeSessionInput.value = "";
        els.resumeSessionResult.textContent = "";
        els.resumeSessionResult.className = "connection-result";
        els.connectionResult.textContent = "";
        els.connectionResult.className = "connection-result";
        updateOpenSheetLink();
        if (!els.settingsDialog.open) els.settingsDialog.showModal();
    }

    function saveSettings() {
        const requiredExposurePercent = Number(els.requiredExposureInput.value);
        const warningExposurePercent = Number(els.warningExposureInput.value);
        if (!Number.isFinite(requiredExposurePercent)
            || !Number.isFinite(warningExposurePercent)
            || requiredExposurePercent <= 0
            || requiredExposurePercent >= warningExposurePercent
            || warningExposurePercent > 100) {
            els.thresholdSettingsError.textContent = "Enter a required minimum above 0%, then a higher warning threshold up to 100%.";
            return false;
        }
        els.thresholdSettingsError.textContent = "";

        const endpoint = cleanText(els.appsScriptUrlInput.value);
        if (endpoint && !isValidAppsScriptUrl(endpoint)) {
            els.connectionResult.textContent = "Use the deployed Apps Script URL ending in /exec.";
            els.connectionResult.className = "connection-result error";
            return false;
        }
        const endpointChanged = endpoint !== state.settings.appsScriptUrl;
        const syncKey = cleanText(els.syncKeyInput.value);
        const connectionChanged = endpointChanged || syncKey !== state.settings.syncKey;
        const thomasStyle = els.thomasStyleInput.checked;
        const thresholdsChanged = requiredExposurePercent !== state.settings.requiredExposurePercent
            || warningExposurePercent !== state.settings.warningExposurePercent;
        state.settings.appsScriptUrl = endpoint;
        state.settings.syncKey = syncKey;
        state.settings.autoSync = els.autoSyncInput.checked;
        state.settings.thomasStyle = thomasStyle;
        state.settings.requiredExposurePercent = requiredExposurePercent;
        state.settings.warningExposurePercent = warningExposurePercent;
        let thomasStyleStartedTotal = false;
        if (thomasStyle && runtime.visibleRunning && !runtime.totalRunning) {
            const at = performance.now();
            runtime.totalStartedAt = at;
            runtime.totalRunning = true;
            state.recovery.totalWasRunning = true;
            state.recovery.checkpointAt = nowIso();
            thomasStyleStartedTotal = true;
        }
        if (connectionChanged) {
            pflEventsCache = { today: "", fetchedAt: 0, events: [] };
            pflEventsRequestId += 1;
            pflCardRequestId += 1;
        }
        if (!endpoint) {
            state.sync.status = "unconfigured";
            state.sync.error = "";
        } else if (endpointChanged) {
            state.sync.status = "pending";
            state.sync.sheetUrl = "";
            state.sync.tabName = "";
            state.sync.error = "";
        }
        if (thresholdsChanged) {
            touchRevision();
            if (endpoint) {
                state.sync.status = "pending";
                state.sync.error = "";
            }
        }
        persistState();
        renderAll();
        if (endpoint && state.settings.autoSync) scheduleSync();
        toast(thomasStyleStartedTotal
            ? "Thomas Style enabled. Total eligible started with the running On-screen timer."
            : (endpoint ? "Settings saved." : "Settings saved in local-only mode."), "success");
        return true;
    }

    async function testConnection() {
        const endpoint = cleanText(els.appsScriptUrlInput.value);
        const key = cleanText(els.syncKeyInput.value);
        els.connectionResult.textContent = "Testing connection…";
        els.connectionResult.className = "connection-result";
        setButtonBusy($("testConnectionButton"), true, "Testing…");
        try {
            const response = await jsonpRequest("health", {}, { url: endpoint, key });
            if (!response || !response.ok) throw new Error(response && response.error ? response.error : "Connection was rejected");
            const backendVersion = cleanText(response.version);
            els.connectionResult.textContent = backendVersion
                ? `Connected. Backend ${backendVersion} is ready to write your exposure report.`
                : "Connected, but this deployment does not report a backend version. Deploy the latest google_apps_script.gs before syncing.";
            els.connectionResult.className = "connection-result success";
        } catch (error) {
            els.connectionResult.textContent = error.message || "Connection test failed.";
            els.connectionResult.className = "connection-result error";
        } finally {
            setButtonBusy($("testConnectionButton"), false);
        }
    }

    function updateOpenSheetLink() {
        if (!els.openSheetLink) return;
        if (state.sync.sheetUrl) {
            els.openSheetLink.href = state.sync.sheetUrl;
            els.openSheetLink.classList.remove("disabled");
            els.openSheetLink.setAttribute("aria-disabled", "false");
        } else {
            els.openSheetLink.href = "#";
            els.openSheetLink.classList.add("disabled");
            els.openSheetLink.setAttribute("aria-disabled", "true");
        }
    }

    function deleteLocalSession() {
        if (!window.confirm("Delete this local event and every saved measurement? This cannot be undone without a backup.")) return;
        window.clearTimeout(syncTimer);
        localStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem(BACKUP_STORAGE_KEY);
        state = makeDefaultState();
        runtime = makeRuntime(null);
        els.settingsDialog.close();
        renderAll();
        toast("Local session deleted.", "warning");
        window.setTimeout(openMatchCard, 250);
    }

    function formatEventDate(dateString) {
        const match = String(dateString || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (!match) return cleanText(dateString);
        const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
        return date.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
    }

    function dom(tag, className = "", text = "") {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (text !== "") element.textContent = text;
        return element;
    }

    function buildReport() {
        checkpointRuntime();
        const totals = totalsWithLive();
        const partnerName = state.event.elementName || "Cloudbet";
        const page = dom("article", "report-page");

        const masthead = dom("header", "report-masthead");
        const titleBlock = dom("div");
        titleBlock.append(dom("span", "eyebrow", "PFL exposure report"), dom("h2", "", state.event.name || "Untitled PFL Event"));
        const meta = dom("div", "report-meta");
        [state.event.date ? formatEventDate(state.event.date) : "", state.event.venue, `Partner: ${partnerName}`]
            .filter(Boolean)
            .forEach((line) => meta.append(dom("div", "", line)));
        masthead.append(titleBlock, meta);
        page.append(masthead);

        const summary = dom("section", "report-summary-grid");
        const stats = [
            ["Overall exposure", formatPercent(totals.visibleMs, totals.totalMs, 2)],
            ["Total exposure (HH:MM:SS)", formatReportHhMmSs(totals.visibleMs)]
        ];
        stats.forEach(([label, value]) => {
            const card = dom("div", "report-stat");
            card.append(dom("span", "", label), dom("strong", "", value));
            summary.append(card);
        });
        page.append(summary);

        const table = dom("table", "exposure-report-table");
        const head = dom("thead");
        const headRow = dom("tr");
        ["#", "Fighters", `${partnerName} on-screen (MM:SS)`, `${partnerName} exposure`]
            .forEach((label) => headRow.append(dom("th", "", label)));
        head.append(headRow);
        table.append(head);
        const body = dom("tbody");
        state.fights.forEach((fight, index) => {
            const timing = constrainedTiming(fight.totalMs, fight.visibleMs);
            const row = dom("tr");
            const hasMeasurement = timing.totalMs > 0 || timing.visibleMs > 0;
            const values = [
                String(index + 1),
                fight.label,
                hasMeasurement ? formatReportMmSs(timing.visibleMs) : "",
                hasMeasurement ? formatPercent(timing.visibleMs, timing.totalMs, 2) : ""
            ];
            values.forEach((value) => row.append(dom("td", "", value)));
            body.append(row);
        });
        const totalRow = dom("tr", "total-row");
        ["", "Total exposure (HH:MM:SS)", formatReportHhMmSs(totals.visibleMs), formatPercent(totals.visibleMs, totals.totalMs, 2)]
            .forEach((value) => totalRow.append(dom("td", "", value)));
        body.append(totalRow);
        table.append(body);
        page.append(table);

        els.reportContent.replaceChildren(page);
    }

    function openReport() {
        if (!state.fights.length) return;
        buildReport();
        if (!els.reportDialog.open) els.reportDialog.showModal();
    }

    function reportOutputName() {
        const dateMatch = cleanText(state.event.date).match(/^(\d{4})-(\d{2})-(\d{2})/);
        const datePart = dateMatch ? `${dateMatch[2]}.${dateMatch[3]}.${dateMatch[1].slice(-2)}` : "Undated";
        const tokens = cleanText(state.event.name).match(/[A-Za-z0-9]+/g) || [];
        if (tokens.length && tokens[0].toUpperCase() === "PFL") tokens.shift();
        return `${datePart}_PFL_${tokens.join("") || "Event"}_Exposure_Report`;
    }

    function loadPdfExporter() {
        if (typeof window.html2pdf === "function") return Promise.resolve(window.html2pdf);
        if (pdfExporterPromise) return pdfExporterPromise;

        pdfExporterPromise = new Promise((resolve, reject) => {
            const script = document.createElement("script");
            script.src = "https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js";
            script.integrity = "sha512-GsLlZN/3F2ErC5ifS5QtgpiJtWd43JWSuIgh7mbzZ8zBps+dvLusV+eNQATqgA/HdeKFVgA5v3S/cIrLF7QnIg==";
            script.crossOrigin = "anonymous";
            script.referrerPolicy = "no-referrer";
            script.addEventListener("load", () => {
                if (typeof window.html2pdf === "function") resolve(window.html2pdf);
                else reject(new Error("The PDF exporter did not initialize."));
            }, { once: true });
            script.addEventListener("error", () => reject(new Error("The PDF exporter could not be loaded.")), { once: true });
            document.head.append(script);
        }).catch((error) => {
            pdfExporterPromise = null;
            throw error;
        });
        return pdfExporterPromise;
    }

    function reportPdfOptions() {
        return {
            margin: [0.35, 0.35, 0.35, 0.35],
            filename: `${reportOutputName()}.pdf`,
            image: { type: "jpeg", quality: 0.98 },
            html2canvas: {
                scale: 2,
                backgroundColor: "#ffffff",
                useCORS: true,
                scrollX: 0,
                scrollY: 0
            },
            jsPDF: { unit: "in", format: "letter", orientation: "landscape" },
            pagebreak: { mode: ["css", "legacy"], avoid: ["tr", ".report-stat"] }
        };
    }

    async function createReportPdfBlob() {
        buildReport();
        const page = els.reportContent.querySelector(".report-page");
        if (!page) throw new Error("The report could not be prepared.");
        const html2pdf = await loadPdfExporter();
        const exportHost = dom("div", "pdf-export-host");
        const exportPage = page.cloneNode(true);
        exportPage.classList.add("pdf-export-page");
        exportHost.append(exportPage);
        document.body.append(exportHost);
        try {
            await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            const blob = await html2pdf().set(reportPdfOptions()).from(exportPage).outputPdf("blob");
            if (!(blob instanceof Blob) || blob.type !== "application/pdf" || blob.size <= 0) {
                throw new Error("The PDF exporter returned an invalid file.");
            }
            return blob;
        } finally {
            exportHost.remove();
        }
    }

    function blobToBase64(blob) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.addEventListener("load", () => {
                const result = String(reader.result || "");
                const comma = result.indexOf(",");
                if (comma < 0) reject(new Error("The PDF could not be encoded for upload."));
                else resolve(result.slice(comma + 1));
            }, { once: true });
            reader.addEventListener("error", () => reject(new Error("The PDF could not be read for upload.")), { once: true });
            reader.readAsDataURL(blob);
        });
    }

    async function verifyPdfUpload(uploadId, expectedSessionId, attempt = 0) {
        await delay(700 + attempt * 600);
        if (state.sessionId !== expectedSessionId) throw new Error("The active event changed before the PDF upload finished.");
        let status;
        try {
            status = await jsonpRequest("pdfstatus", { sessionId: expectedSessionId });
        } catch (error) {
            if (attempt >= 5) throw error;
        }
        if (status && status.uploadId === uploadId) {
            if (status.ok) return status;
            if (status.error) throw new Error(status.error);
        }
        if (attempt >= 5) throw new Error("The PDF was sent, but Google Drive has not confirmed it yet.");
        return verifyPdfUpload(uploadId, expectedSessionId, attempt + 1);
    }

    async function uploadPdfBlobToDrive(blob) {
        if (blob.size > MAX_PDF_UPLOAD_BYTES) throw new Error("The PDF is larger than the 5 MB Drive upload limit.");
        const expectedSessionId = state.sessionId;
        const uploadId = newId("pdf");
        const payload = {
            action: "uploadPdf",
            schemaVersion: 1,
            syncKey: state.settings.syncKey,
            sessionId: expectedSessionId,
            revision: state.revision,
            uploadId,
            sentAt: nowIso(),
            event: {
                name: state.event.name || "Untitled PFL Event",
                date: state.event.date,
                venue: state.event.venue,
                sourceUrl: state.event.sourceUrl,
                elementName: state.event.elementName || "Cloudbet"
            },
            pdfBase64: await blobToBase64(blob)
        };
        await fetch(state.settings.appsScriptUrl, {
            method: "POST",
            mode: "no-cors",
            cache: "no-store",
            headers: { "Content-Type": "text/plain;charset=UTF-8" },
            body: JSON.stringify(payload)
        });
        return verifyPdfUpload(uploadId, expectedSessionId);
    }

    function printReportFallback() {
        const previousTitle = document.title;
        document.title = reportOutputName();
        try {
            window.print();
        } finally {
            document.title = previousTitle;
        }
    }

    async function saveReportPdf() {
        if (!state.fights.length) return;
        const originalLabel = els.printReportButton.textContent;
        els.printReportButton.disabled = true;
        els.printReportButton.textContent = "Creating PDF…";

        let blob;
        try {
            blob = await createReportPdfBlob();
            downloadBlob(blob, `${reportOutputName()}.pdf`);
        } catch (error) {
            toast(`${error.message || "Direct PDF download was unavailable"} Use Save as PDF in the browser dialog.`, "warning");
            printReportFallback();
            els.printReportButton.disabled = false;
            els.printReportButton.textContent = originalLabel;
            return;
        }

        if (blob.size > MAX_PDF_UPLOAD_BYTES) {
            toast("PDF downloaded locally, but it is larger than the 5 MB Drive upload limit.", "warning", 6500);
        } else if (!isValidAppsScriptUrl(state.settings.appsScriptUrl) || !state.settings.syncKey) {
            toast("PDF downloaded locally. Add the Apps Script URL and sync key in Settings to also upload it to Drive.", "warning", 6500);
        } else if (!navigator.onLine) {
            toast("PDF downloaded locally. Drive upload was skipped because the browser is offline.", "warning", 6500);
        } else {
            els.printReportButton.textContent = "Uploading to Drive…";
            try {
                const status = await uploadPdfBlobToDrive(blob);
                toast(`PDF downloaded and uploaded to Google Drive as ${status.fileName || `${reportOutputName()}.pdf`}.`, "success", 6000);
            } catch (error) {
                toast(`PDF downloaded, but the Drive upload failed: ${error.message || "Unknown error"}`, "error", 7500);
            }
        }

        try {
            // Release the in-memory PDF promptly; it is never stored in local backups or routine Sheet syncs.
            blob = null;
        } finally {
            els.printReportButton.disabled = false;
            els.printReportButton.textContent = originalLabel;
        }
    }

    function reportRows() {
        const elementName = state.event.elementName || "Cloudbet";
        const rows = [["Card #", "Fighters", `${elementName} on-screen seconds`, "Not visible seconds", "Total duration seconds", `${elementName} exposure`, "On-screen m:ss", "Status", "Notes"]];
        state.fights.forEach((fight, index) => {
            const timing = constrainedTiming(fight.totalMs, fight.visibleMs);
            const missingMs = Math.max(0, timing.totalMs - timing.visibleMs);
            rows.push([
                index + 1,
                fight.label,
                (timing.visibleMs / 1000).toFixed(2),
                (missingMs / 1000).toFixed(2),
                (timing.totalMs / 1000).toFixed(2),
                timing.totalMs > 0 ? exposureRatio(timing.visibleMs, timing.totalMs).toFixed(6) : "",
                formatClock(timing.visibleMs, false),
                fight.status,
                fight.notes
            ]);
        });
        const totals = totalsWithLive();
        rows.push([
            "",
            "EVENT TOTAL",
            (totals.visibleMs / 1000).toFixed(2),
            (totals.missingMs / 1000).toFixed(2),
            (totals.totalMs / 1000).toFixed(2),
            totals.totalMs > 0 ? exposureRatio(totals.visibleMs, totals.totalMs).toFixed(6) : "",
            formatClock(totals.visibleMs, false),
            "",
            ""
        ]);
        return rows;
    }

    function safeSpreadsheetText(value) {
        const text = String(value === null || value === undefined ? "" : value);
        return /^[=+\-@]/.test(text) ? `'${text}` : text;
    }

    async function copyReport() {
        const text = reportRows().map((row) => row.map(safeSpreadsheetText).join("\t")).join("\n");
        try {
            await copyText(text);
            toast("Report copied as spreadsheet-ready columns.", "success");
        } catch (_error) {
            toast("Clipboard access was blocked. Use Download CSV instead.", "error");
        }
    }

    function csvCell(value) {
        const text = safeSpreadsheetText(value).replace(/\r?\n/g, " ");
        return `"${text.replace(/"/g, '""')}"`;
    }

    function downloadCsv() {
        const csv = `\uFEFF${reportRows().map((row) => row.map(csvCell).join(",")).join("\r\n")}`;
        downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), `${fileBaseName()}_Exposure_Report.csv`);
        toast("CSV report downloaded.", "success");
    }

    function fileBaseName() {
        const date = state.event.date ? `${state.event.date}_` : "";
        const name = (state.event.name || "PFL_Event").replace(/[^a-z0-9]+/gi, "_").replace(/^_+|_+$/g, "");
        return `${date}${name || "PFL_Event"}`;
    }

    function downloadBlob(blob, fileName) {
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = fileName;
        document.body.append(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function downloadBackup() {
        checkpointRuntime();
        persistState({ checkpoint: false });
        const backup = JSON.parse(JSON.stringify(state));
        backup.exportedAt = nowIso();
        backup.settings.syncKey = "";
        backup.recovery.totalWasRunning = false;
        backup.recovery.visibleWasRunning = false;
        downloadBlob(new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }), `${fileBaseName()}_Tracker_Backup.json`);
        toast("Backup downloaded. The private sync key was left out.", "success");
    }

    async function restoreBackupFile(file) {
        if (!file) return;
        try {
            const parsed = JSON.parse(await file.text());
            if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.fights)) throw new Error("This is not a tracker backup");
            if (!window.confirm(`Replace the current local session with the backup “${cleanText(parsed.event && parsed.event.name) || "Untitled event"}”?`)) return;
            checkpointRuntime({ stopTotal: true, stopVisible: true });
            const currentKey = state.settings.syncKey;
            const currentThresholds = {
                requiredExposurePercent: state.settings.requiredExposurePercent,
                warningExposurePercent: state.settings.warningExposurePercent
            };
            const backupSettings = parsed.settings && typeof parsed.settings === "object" ? parsed.settings : {};
            const backupHasThresholds = Object.prototype.hasOwnProperty.call(backupSettings, "requiredExposurePercent")
                && Object.prototype.hasOwnProperty.call(backupSettings, "warningExposurePercent");
            exposureDataRepaired = false;
            const restored = normalizeLoadedState(parsed);
            const repairedBackupExposure = exposureDataRepaired;
            exposureDataRepaired = false;
            if (!restored.settings.syncKey) restored.settings.syncKey = currentKey;
            if (!backupHasThresholds) {
                restored.settings.requiredExposurePercent = currentThresholds.requiredExposurePercent;
                restored.settings.warningExposurePercent = currentThresholds.warningExposurePercent;
            }
            if (repairedBackupExposure) {
                restored.revision += 1;
                restored.event.updatedAt = nowIso();
            }
            restored.recovery.totalWasRunning = false;
            restored.recovery.visibleWasRunning = false;
            restored.sync.status = restored.settings.appsScriptUrl ? "pending" : "unconfigured";
            state = restored;
            runtime = makeRuntime(state.activeFightId);
            persistState({ checkpoint: false });
            renderAll();
            toast(repairedBackupExposure
                ? "Backup restored. Older over-100% timing was corrected to 100%; review it before syncing."
                : "Backup restored. Review it before syncing to Google Sheets.", "success", 6500);
        } catch (error) {
            toast(error.message || "Could not restore that backup.", "error");
        } finally {
            els.restoreFileInput.value = "";
        }
    }

    async function copyText(text) {
        if (navigator.clipboard && window.isSecureContext) {
            return navigator.clipboard.writeText(text);
        }
        const area = document.createElement("textarea");
        area.value = text;
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.append(area);
        area.select();
        const success = document.execCommand("copy");
        area.remove();
        if (!success) throw new Error("Copy failed");
    }

    function toast(message, type = "info", duration = 4200) {
        if (!els.toastStack) return;
        const item = dom("div", `toast ${type}`);
        item.setAttribute("role", type === "error" ? "alert" : "status");
        const text = dom("span");
        text.textContent = cleanText(message, true);
        item.append(text);
        els.toastStack.append(item);
        window.setTimeout(() => item.remove(), duration);
    }

    function changeFight(offset) {
        const index = state.fights.findIndex((fight) => fight.id === state.activeFightId);
        const next = state.fights[index + offset];
        if (next) activateFight(next.id);
    }

    function keyboardHandler(event) {
        if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
        if (document.querySelector("dialog[open]")) return;
        const target = event.target;
        if (target instanceof HTMLElement && (target.matches("input, textarea, select, button") || target.isContentEditable)) return;
        const key = event.key.toLowerCase();
        const recognized = ["1", "2", "w", "q", "r", "c", "h"].includes(key);
        if (!recognized) return;
        event.preventDefault();
        if (key === "1") toggleTotal();
        else if (key === "2") toggleVisible();
        else if (key === "w") startBoth();
        else if (key === "q") stopAll();
        else if (key === "r") resetDraft();
        else if (key === "h") openFightHistory();
        else if (key === "c") saveActiveFight(event.shiftKey);
    }

    function bindEvents() {
        $("settingsButton").addEventListener("click", openSettings);
        $("matchCardButton").addEventListener("click", openMatchCard);
        $("quickAddFightButton").addEventListener("click", openMatchCard);
        $("previousFightButton").addEventListener("click", () => changeFight(-1));
        $("nextFightButton").addEventListener("click", () => changeFight(1));
        els.totalTimerButton.addEventListener("click", toggleTotal);
        els.visibleTimerButton.addEventListener("click", toggleVisible);
        $("startBothButton").addEventListener("click", startBoth);
        $("stopBothButton").addEventListener("click", stopAll);
        $("resetDraftButton").addEventListener("click", resetDraft);
        $("saveFightButton").addEventListener("click", () => saveActiveFight(false));
        $("saveNextButton").addEventListener("click", () => saveActiveFight(true));
        $("copyReportButton").addEventListener("click", copyReport);
        $("downloadCsvButton").addEventListener("click", downloadCsv);
        $("reportButton").addEventListener("click", openReport);
        $("addIssueButton").addEventListener("click", () => openIssueDialog());
        $("backupButton").addEventListener("click", downloadBackup);
        $("restoreButton").addEventListener("click", () => els.restoreFileInput.click());
        els.restoreFileInput.addEventListener("change", () => restoreBackupFile(els.restoreFileInput.files[0]));

        $("pullPflButton").addEventListener("click", pullPflCard);
        els.refreshPflEventsButton.addEventListener("click", () => loadPflEvents({ force: true }));
        $("parsePastedButton").addEventListener("click", () => usePastedCard());
        $("reverseCardButton").addEventListener("click", () => {
            cardDraft.reverse();
            renderCardEditor();
        });
        $("addBlankFightButton").addEventListener("click", addBlankFight);
        els.matchCardFileInput.addEventListener("change", async () => {
            const file = els.matchCardFileInput.files[0];
            if (!file) return;
            try {
                const text = await file.text();
                usePastedCard(text);
            } catch (_error) {
                toast("Could not read that match-card file.", "error");
            } finally {
                els.matchCardFileInput.value = "";
            }
        });
        els.matchCardForm.addEventListener("submit", (event) => {
            if (event.submitter && event.submitter.value === "cancel") return;
            event.preventDefault();
            if (saveMatchCard()) els.matchCardDialog.close();
        });
        els.matchCardDialog.addEventListener("close", cancelPflDialogRequests);

        els.editTotalInput.addEventListener("input", updateEditPreview);
        els.editVisibleInput.addEventListener("input", updateEditPreview);
        $("clearFightButton").addEventListener("click", clearEditedFight);
        els.editFightForm.addEventListener("submit", (event) => {
            if (event.submitter && event.submitter.value === "cancel") return;
            event.preventDefault();
            if (saveFightEdit()) els.editFightDialog.close();
        });

        $("deleteIssueButton").addEventListener("click", deleteIssue);
        els.issueForm.addEventListener("submit", (event) => {
            if (event.submitter && event.submitter.value === "cancel") return;
            event.preventDefault();
            if (saveIssue()) els.issueDialog.close();
        });

        $("testConnectionButton").addEventListener("click", testConnection);
        [els.requiredExposureInput, els.warningExposureInput].forEach((input) => {
            input.addEventListener("input", () => { els.thresholdSettingsError.textContent = ""; });
        });
        $("syncNowButton").addEventListener("click", () => {
            if (saveSettings()) syncNow({ showToast: true });
        });
        $("copySessionIdButton").addEventListener("click", async () => {
            try {
                await copyText(state.sessionId);
                toast("Session ID copied.", "success");
            } catch (_error) {
                toast("Could not copy the session ID.", "error");
            }
        });
        $("resumeSessionButton").addEventListener("click", resumeSession);
        els.fightHistoryButton.addEventListener("click", () => openFightHistory());
        els.fightHistorySelect.addEventListener("change", () => {
            historyFightId = els.fightHistorySelect.value;
            renderFightHistory();
        });
        $("closeFightHistoryButton").addEventListener("click", () => els.fightHistoryDialog.close());
        $("deleteSessionButton").addEventListener("click", deleteLocalSession);
        els.settingsForm.addEventListener("submit", (event) => {
            if (event.submitter && event.submitter.value === "cancel") return;
            event.preventDefault();
            if (saveSettings()) els.settingsDialog.close();
        });

        $("closeReportButton").addEventListener("click", () => els.reportDialog.close());
        els.printReportButton.addEventListener("click", saveReportPdf);
        document.addEventListener("keydown", keyboardHandler);
        window.addEventListener("online", () => {
            if (state.settings.appsScriptUrl && state.sync.status !== "synced") scheduleSync({ immediate: true });
            renderSyncStatus();
        });
        window.addEventListener("offline", renderSyncStatus);
        window.addEventListener("pagehide", () => persistState());
        document.addEventListener("visibilitychange", () => {
            if (document.visibilityState === "hidden") persistState();
        });
        window.addEventListener("storage", (event) => {
            if (event.key === STORAGE_KEY && event.newValue) {
                toast("This session changed in another tab. Reload before continuing to avoid overwriting it.", "warning", 7000);
            }
        });
    }

    function initialize() {
        const didRestoreFallback = restoredFromFallback;
        const repairedSavedExposure = exposureDataRepaired;
        exposureDataRepaired = false;
        if (repairedSavedExposure) {
            state.revision += 1;
            state.event.updatedAt = nowIso();
            state.sync.status = state.settings.appsScriptUrl ? "pending" : "unconfigured";
            state.sync.error = "";
        }
        bindEvents();
        renderAll();
        persistState({ checkpoint: false });
        window.setInterval(() => {
            if (runtime.totalRunning || runtime.visibleRunning) {
                checkpointRuntime();
                persistState({ checkpoint: false });
                renderFightList();
                renderResults();
                renderSummary();
            }
        }, AUTOSAVE_INTERVAL_MS);

        if (recoveredRunningState) {
            window.setTimeout(() => toast("Recovered the latest timer checkpoint. Timers were restored paused so closed time was not counted.", "success", 6500), 250);
        }
        if (didRestoreFallback) {
            window.setTimeout(() => toast("The latest save was damaged, so the previous local checkpoint was restored.", "warning", 7000), 300);
        }
        if (repairedSavedExposure) {
            window.setTimeout(() => toast("Older over-100% timing was corrected to 100% and queued for sync.", "warning", 7000), 325);
        }
        if (!storageAvailable) {
            window.setTimeout(() => toast("Browser storage is unavailable. Keep a downloaded backup before closing.", "error", 7000), 350);
        }
        if (!state.fights.length && !state.event.name) {
            window.setTimeout(openMatchCard, 450);
        }
        // Only sync on load once the session holds something worth a report. The bridge
        // now ships preconfigured, so without this an empty first visit would create an
        // Undated_PFL_Event workbook before the operator picks a card.
        const hasSyncableContent = Boolean(state.fights.length || state.event.name);
        if (state.settings.appsScriptUrl && state.sync.status === "pending" && navigator.onLine && state.settings.autoSync && hasSyncableContent) {
            scheduleSync({ immediate: true });
        }
    }

    initialize();
})();
