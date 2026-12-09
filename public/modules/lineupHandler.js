import { state } from './state.js';
import { apiRequest } from './api.js';
import { showToast, showConfirm } from './notifications.js';
import { getEl } from './utils.js';
import {
    loadFromLocalStorage,
    copyLineupToClipboard,
    getDisplayName,
    createLineupItemHTML,
    createEmptySlotHTML,
    createReserveItemHTML,
    createCandidateItemHTML,
    createCandidateCutoffDividerHTML,
    calculateSignupQuota,
    getCandidateQuotaSummary,
    evaluateArtistRules,
    findArtistPlacement,
    syncArtistWithDatabase
} from './lineupHelpers.js';
import * as DD from './lineupDragDrop.js';
import { LINEUP_CONFIG } from './config.js';
import { lineupState, saveLineupDraft } from './lineupState.js';
import { getPlacementToastMessage } from './lineupSearch.js';
import { fetchAvailableSheets, fetchAllPastPerformers } from './lineupSessions.js';
import { applyFilters } from './uiHandler.js';

export {
    openSlotSearch,
    openReserveSearch,
    openCandidateSearch,
    closeSlotSearch,
    handleLineupSearch,
    addNewArtistFromSearch,
    selectLineupArtist
} from './lineupSearch.js';

export {
    fetchAllPastPerformers,
    loadCurrentSession,
    fetchAvailableSheets,
    loadPreviousLineup,
    saveLineupToDatabase
} from './lineupSessions.js';

const save = saveLineupDraft;

function syncAllLineupLists() {
    lineupState.currentLineup.forEach(a => syncArtistWithDatabase(a, state.allArtists));
    lineupState.reserveLineup.forEach(a => syncArtistWithDatabase(a, state.allArtists));
    lineupState.candidateLineup.forEach(a => syncArtistWithDatabase(a, state.allArtists));
}

export function resizeLineup(newSize) {
    if (newSize > lineupState.currentLineup.length) {
        while (lineupState.currentLineup.length < newSize) lineupState.currentLineup.push(null);
    } else if (newSize < lineupState.currentLineup.length) {
        lineupState.currentLineup.splice(newSize).forEach(artist => {
            if (artist) lineupState.reserveLineup.push(artist);
        });
    }
    save();
    renderLineupUI();
}

export function openLineupModal() {
    if (lineupState.currentLineup.every(slot => slot === null) && lineupState.reserveLineup.length === 0 && lineupState.candidateLineup.length === 0) {
        const p = loadFromLocalStorage();
        if (p?.main) {
            lineupState.currentLineup = p.main;
            lineupState.reserveLineup = p.reserve || [];
            lineupState.candidateLineup = p.candidates || [];
            lineupState.maidenOverrides = p.maidenOverrides || [];
            lineupState.activeSessionName = p.activeSessionName || '';
        } else if (Array.isArray(p) && p.length === LINEUP_CONFIG.MAX_SLOTS) {
            lineupState.currentLineup = p;
        }
    }
    syncAllLineupLists();
    if (lineupState.activeSessionName) {
        getEl('lineup-editor-container').classList.remove('hidden');
    } else {
        getEl('lineup-editor-container').classList.add('hidden');
    }
    getEl('lineup-modal').classList.remove('hidden');
    renderLineupUI();
    lucide.createIcons();
    fetchAvailableSheets();
    fetchAllPastPerformers();
}

export const closeLineupModal = () => getEl('lineup-modal').classList.add('hidden');

export function addArtistToLineup(rowIndexInput) {
    const rowIndex = parseInt(rowIndexInput); if (isNaN(rowIndex)) return showToast("Selecteer eerst een artiest.", "error");
    const artist = state.allArtists.find(a => a.rowIndex === rowIndex);
    if (!artist) return;
    const emptyIndex = lineupState.currentLineup.findIndex(slot => slot === null);
    if (emptyIndex === -1) return showToast(`Het speelschema is vol (max ${LINEUP_CONFIG.MAX_SLOTS}).`, "error");
    const existingPlacement = findArtistPlacement(artist, lineupState.currentLineup, lineupState.reserveLineup, lineupState.candidateLineup);
    if (existingPlacement) return showToast(getPlacementToastMessage(existingPlacement), "error");
    lineupState.currentLineup[emptyIndex] = artist;
    save();
    renderLineupUI();
}

export function removeArtistFromLineup(index) {
    try { lineupState.currentLineup[index] = null; save(); renderLineupUI(); }
    catch (e) { console.error('Fout bij verwijderen uit speelschema:', e); showToast('Kon artiest niet verwijderen.', 'error'); }
}

export function removeArtistFromReserve(index) {
    try { lineupState.reserveLineup.splice(index, 1); save(); renderLineupUI(); }
    catch (e) { console.error('Fout bij verwijderen uit reservelijst:', e); showToast('Kon artiest niet verwijderen uit reserve.', 'error'); }
}

export function removeArtistFromCandidates(index) {
    try { lineupState.candidateLineup.splice(index, 1); save(); renderLineupUI(); }
    catch (e) { console.error('Fout bij verwijderen uit aanmeldingslijst:', e); showToast('Kon artiest niet verwijderen.', 'error'); }
}

export function toggleMaidenOverride(artistId) {
    const idStr = String(artistId);
    const idx = lineupState.maidenOverrides.findIndex(id => String(id) === idStr);
    if (idx === -1) { lineupState.maidenOverrides.push(idStr); showToast("Artiest aangemerkt als eerste-keer optredende.", "success"); }
    else { lineupState.maidenOverrides.splice(idx, 1); showToast("Historie-check hersteld.", "info"); }
    save();
    renderLineupUI();
}

export async function toggleLineupNoPhotoFilm(listName, index) {
    const listMap = { main: lineupState.currentLineup, reserve: lineupState.reserveLineup, candidates: lineupState.candidateLineup };
    const list = listMap[listName];
    const artist = list ? list[index] : null;
    if (!artist) return;

    const prevValue = Boolean(artist.noPhotoFilm);
    const nextValue = !prevValue;
    artist.noPhotoFilm = nextValue;
    save();

    const contact = artist.rowIndex != null ? state.allArtists.find(a => a.rowIndex === artist.rowIndex) : null;
    if (contact) {
        contact.noPhotoFilm = nextValue;
        applyFilters();
    }
    renderLineupUI();

    const label = getDisplayName(artist);
    if (artist.rowIndex == null) {
        showToast(nextValue ? `${label}: geen foto/film ingesteld` : `${label}: foto/film toegestaan`, 'success');
        return;
    }

    try {
        const res = await apiRequest({ _action: 'edit', _rowIndex: artist.rowIndex, 'Geen foto/film (Ja/Nee)': nextValue });
        if (res?.status !== 'success') throw new Error(res?.message || 'Opslaan mislukt');
        showToast(nextValue ? `${label}: geen foto/film ingesteld` : `${label}: foto/film toegestaan`, 'success');
    } catch (e) {
        artist.noPhotoFilm = prevValue;
        if (contact) { contact.noPhotoFilm = prevValue; applyFilters(); }
        save();
        renderLineupUI();
        showToast('Kon geen foto/film voorkeur niet opslaan.', 'error');
    }
}

export async function clearLineup() {
    try {
        if (lineupState.currentLineup.every(slot => slot === null) && lineupState.reserveLineup.length === 0 && lineupState.candidateLineup.length === 0) return;
        if (await showConfirm("Weet je zeker dat je het hele speelschema en de aanmeldingslijst wilt wissen?")) {
            lineupState.currentLineup.fill(null);
            lineupState.reserveLineup = [];
            lineupState.candidateLineup = [];
            lineupState.maidenOverrides = [];
            save();
            renderLineupUI();
            showToast("Speelschema en aanmeldingslijst leeggemaakt.", "success");
        }
    } catch (e) { console.error('Fout bij wissen speelschema:', e); showToast('Kon speelschema niet wissen.', 'error'); }
}

export async function exportLineupToClipboard() {
    syncAllLineupLists();
    if (await copyLineupToClipboard(lineupState.currentLineup)) showToast("Lijst gekopieerd naar klembord!", "success");
    else showToast("Kon niet kopiëren of lijst is leeg.", "error");
}

let pendingDOMRebuild = false;

export function handleDragStart(event, index, list) {
    DD.setSnapshots(lineupState.currentLineup, lineupState.reserveLineup, lineupState.candidateLineup);
    pendingDOMRebuild = true;
    DD.handleDragStart(event, index, list);
}

export function handleDropOnMain(event, targetIndex) {
    event.preventDefault();
    event.currentTarget.classList.remove('border-blue-400', 'bg-blue-50/50');
    if (DD.processDropOnMain(targetIndex, lineupState.currentLineup, lineupState.reserveLineup, lineupState.candidateLineup)) {
        pendingDOMRebuild = false; save(); DD.resetDraggedItem(); renderLineupUI();
    }
}

export function handleDropOnReserve(event) {
    event.preventDefault();
    event.currentTarget.classList.remove('border-blue-400', 'bg-blue-50/50');
    if (DD.processDropOnReserve(lineupState.currentLineup, lineupState.reserveLineup, lineupState.candidateLineup)) {
        pendingDOMRebuild = false; save(); DD.resetDraggedItem(); renderLineupUI();
    }
}

export function handleDropOnCandidate(event) {
    event.preventDefault();
    event.currentTarget.classList.remove('border-blue-400', 'bg-blue-50/50');
    if (DD.processDropOnCandidate(lineupState.currentLineup, lineupState.reserveLineup, lineupState.candidateLineup)) {
        pendingDOMRebuild = false; save(); DD.resetDraggedItem(); renderLineupUI();
    }
}

export function handleDragEnd(event) {
    DD.handleDragEnd(event);
    if (pendingDOMRebuild) {
        const { newMain, newReserve, newCandidates } = DD.rebuildFromDOM(
            getEl('lineup-list-container'),
            getEl('reserve-list-content'),
            getEl('candidate-list-content')
        );
        for (let i = 0; i < newMain.length; i++) lineupState.currentLineup[i] = newMain[i];
        lineupState.reserveLineup.length = 0;
        newReserve.forEach(x => lineupState.reserveLineup.push(x));
        lineupState.candidateLineup.length = 0;
        if (newCandidates) newCandidates.forEach(x => lineupState.candidateLineup.push(x));
        save();
        renderLineupUI();
    }
    pendingDOMRebuild = false;
}

export const { handleDragOver, handleDragEnter, handleDragLeave } = DD;

export function renderLineupUI() {
    syncAllLineupLists();
    const ruleContext = {
        previousReserveList: state.previousReserveList,
        allPastPerformers: lineupState.allPastPerformers,
        playedLastMonth: lineupState.playedLastMonth,
        maidenOverrides: lineupState.maidenOverrides
    };
    const container = getEl('lineup-list-container');
    let html = '';
    for (let i = 0; i < LINEUP_CONFIG.MAX_SLOTS; i++) {
        if (i === LINEUP_CONFIG.PAUSE_INDEX) html += `<div class="pauze-divider flex items-center justify-center py-3 my-2 border-y border-dashed border-gray-300 dark:border-gray-600 bg-gray-50/50 dark:bg-gray-700/30 rounded-lg"><span class="text-gray-500 dark:text-gray-400 font-medium text-sm">☕ Pauze</span></div>`;
        const artist = lineupState.currentLineup[i];
        if (artist) {
            const { starred, isFirstTimer, playedLast, isOverridden, matchedPastNames } = evaluateArtistRules(artist, ruleContext);
            html += createLineupItemHTML(i, artist, i + 1, starred, isFirstTimer, playedLast, isOverridden, matchedPastNames);
        } else {
            html += createEmptySlotHTML(i, i + 1);
        }
    }
    container.innerHTML = html;

    getEl('reserve-list-content').innerHTML = lineupState.reserveLineup.length === 0
        ? '<div class="text-sm text-orange-800/50 dark:text-orange-400/50 italic text-center py-2">Sleep artiesten hierheen voor de reservelijst</div>'
        : lineupState.reserveLineup.map((artist, i) => {
            const { starred, isFirstTimer, playedLast, isOverridden, matchedPastNames } = evaluateArtistRules(artist, ruleContext);
            return createReserveItemHTML(i, artist, starred, isFirstTimer, playedLast, isOverridden, matchedPastNames);
        }).join('');

    const reserveCountEl = getEl('reserve-count');
    if (reserveCountEl) reserveCountEl.textContent = lineupState.reserveLineup.length > 0 ? `(${lineupState.reserveLineup.length})` : '';

    const quota = calculateSignupQuota(lineupState.currentLineup, lineupState.candidateLineup);
    const quotaSummaryEl = getEl('candidate-quota-summary');
    if (quotaSummaryEl) {
        const { text, className, title } = getCandidateQuotaSummary(quota);
        quotaSummaryEl.textContent = text;
        quotaSummaryEl.className = className;
        if (title) quotaSummaryEl.title = title;
        else quotaSummaryEl.removeAttribute('title');
    }

    const candidateListContent = getEl('candidate-list-content');
    if (candidateListContent) {
        candidateListContent.innerHTML = lineupState.candidateLineup.length === 0
            ? '<div class="text-sm text-blue-800/50 dark:text-blue-400/50 italic text-center py-2">Noteer hier eerst alle aanmeldingen</div>'
            : lineupState.candidateLineup.map((artist, i) => {
                const { starred, isFirstTimer, playedLast, isOverridden, matchedPastNames } = evaluateArtistRules(artist, ruleContext);
                const divider = quota.overflowCount > 0 && i === quota.remainingSpots ? createCandidateCutoffDividerHTML(quota) : '';
                return divider + createCandidateItemHTML(i, artist, i + 1, i >= quota.remainingSpots, starred, isFirstTimer, playedLast, isOverridden, matchedPastNames);
            }).join('');
    }
    lucide.createIcons();
}

lineupState.onRender = renderLineupUI;
