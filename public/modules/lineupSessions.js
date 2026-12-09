import { state } from './state.js';
import { apiRequest } from './api.js';
import { showToast } from './notifications.js';
import { getEl, toggleButtonLoading } from './utils.js';
import { clearLocalStorage, relinkSavedArtist, parseNoPhotoFilmFromNotes } from './lineupHelpers.js';
import { LINEUP_CONFIG } from './config.js';
import { lineupState, saveLineupDraft } from './lineupState.js';

function triggerRender() {
    if (typeof lineupState.onRender === 'function') lineupState.onRender();
}

export async function fetchAllPastPerformers() {
    if (!lineupState.activeSessionName) return;
    try {
        const reqSessionName = lineupState.activeSessionName;
        const res = await apiRequest({ _action: 'get_all_past_performers', currentSheetName: reqSessionName });
        if (res.status === 'success' && Array.isArray(res.names)) {
            if (lineupState.activeSessionName === reqSessionName) {
                lineupState.allPastPerformers = res.names || [];
                triggerRender();
            }
        }
    } catch (e) {
        console.error("Kon eerdere artiestengeschiedenis niet laden:", e);
    }
}

export async function loadCurrentSession(event) {
    const sessionName = getEl('current-session-name').value.trim();
    if (!sessionName) return showToast("Kies eerst een sessie.", "error");
    const btn = event.currentTarget; const orig = btn.innerHTML; toggleButtonLoading(btn, true);
    try {
        const res = await apiRequest({ _action: 'get_current_lineup', sheetName: sessionName });
        if (res.status !== "success") return showToast("Fout: " + res.message, "error");
        lineupState.currentLineup = new Array(LINEUP_CONFIG.MAX_SLOTS).fill(null);
        lineupState.reserveLineup = [];
        lineupState.candidateLineup = [];
        lineupState.maidenOverrides = [];

        const mapSheetItem = (item) => {
            const searchName = item.name.toLowerCase();
            const artist = state.allArtists.find(a => (a.artistName?.toLowerCase() === searchName) || (`${a.firstName} ${a.lastName}`.toLowerCase() === searchName));
            if (artist) return artist;
            const parsed = parseNoPhotoFilmFromNotes(item.notes);
            return { artistName: item.name, notes: parsed.cleanNotes, noPhotoFilm: parsed.noPhotoFilm, fallback: true };
        };

        if (!res.isNew && Array.isArray(res.data)) {
            res.data.forEach((item, i) => {
                if (i >= LINEUP_CONFIG.MAX_SLOTS || !item?.name || item.name.toLowerCase().includes('pauze') || item.name.includes('☕')) return;
                lineupState.currentLineup[i] = mapSheetItem(item);
            });
        }
        if (Array.isArray(res.reserveData)) {
            res.reserveData.forEach(item => {
                if (!item?.name) return;
                lineupState.reserveLineup.push(mapSheetItem(item));
            });
        }
        showToast(res.isNew ? 'Nieuwe sessie gestart.' : 'Bestaande sessie ingeladen!', 'success');
        lineupState.activeSessionName = sessionName;
        getEl('lineup-editor-container').classList.remove('hidden');
        saveLineupDraft();
        await fetchAllPastPerformers();
        triggerRender();
    } catch (e) { showToast("Kon sessie niet laden.", "error"); } finally { toggleButtonLoading(btn, false, orig); }
}

export async function fetchAvailableSheets() {
    try {
        const res = await apiRequest({ _action: 'get_sheet_names' });
        if (res.status === "success" && Array.isArray(res.sheetNames)) {
            const options = res.sheetNames.map(name => `<option value="${name}">${name}</option>`).join('');
            const setOpts = (id, txt) => { const el = getEl(id); if (el) el.innerHTML = `<option value="" disabled selected>${txt}</option>${options}`; };
            setOpts('current-session-name', 'Kies de huidige sessie...');
            setOpts('prev-sheet-name', 'Kies de vorige sessie...');
            if (lineupState.activeSessionName) {
                const el = getEl('current-session-name');
                if (el) el.value = lineupState.activeSessionName;
            }
        }
    } catch (e) {}
}

export async function loadPreviousLineup(event) {
    const prevSheetName = getEl('prev-sheet-name').value.trim();
    if (!prevSheetName) return showToast("Kies eerst de vorige sessie.", "error");
    const btn = event.currentTarget; const orig = btn.innerHTML; toggleButtonLoading(btn, true);
    try {
        const res = await apiRequest({ _action: 'get_previous_lineup', prevSheetName });
        if (res.status === "success") {
            lineupState.playedLastMonth = res.names || [];
            state.previousReserveList = res.reserveNames || [];
            showToast(`Historie geladen: ${lineupState.playedLastMonth.length} artiesten gevonden.`, "success");
            triggerRender();
        } else showToast("Kon historie niet laden: " + res.message, "error");
    } catch (e) { showToast("Fout bij ophalen historie.", "error"); } finally { toggleButtonLoading(btn, false, orig); }
}

export async function saveLineupToDatabase() {
    if (!lineupState.activeSessionName) return showToast('Laad eerst een sessie voordat je opslaat.', 'error');
    const btn = getEl('btn-save-lineup'); const orig = btn.innerHTML; toggleButtonLoading(btn, true);
    try {
        const newArtists = [
            ...lineupState.currentLineup.filter(a => a?.isNew),
            ...lineupState.reserveLineup.filter(a => a?.isNew),
            ...lineupState.candidateLineup.filter(a => a?.isNew)
        ];
        const today = new Date().toLocaleDateString('nl-NL');
        let savedNewCount = 0;
        for (const artist of newArtists) {
            const addRes = await apiRequest({
                _action: 'add',
                'Voornaam': artist.firstName || '',
                'Achternaam': artist.lastName || '',
                'Artiestennaam': artist.artistName && artist.artistName !== '-' ? artist.artistName : '',
                'E-mailadres': artist.email && artist.email !== '-' ? artist.email : '',
                'Gender': artist.gender || '',
                'Notities': 'NIEUW',
                'Opmerkingen': 'NIEUW',
                'Soort contact': 'Artiest',
                'Datum toegevoegd': today,
                'Geen foto/film (Ja/Nee)': Boolean(artist.noPhotoFilm)
            });
            if (addRes?.status !== 'success') {
                throw new Error(addRes?.message || 'Kon nieuwe artiest niet toevoegen aan contacten.');
            }
            artist.isNew = false;
            savedNewCount++;
        }
        const res = await apiRequest({
            _action: 'save_lineup',
            sheetName: lineupState.activeSessionName,
            lineup: lineupState.currentLineup,
            reserve: lineupState.reserveLineup
        });
        if (res.status === "success") {
            if (savedNewCount > 0 && typeof window.loadArtists === 'function') {
                await window.loadArtists();
                lineupState.currentLineup = lineupState.currentLineup.map(a => a ? relinkSavedArtist(a, state.allArtists, lineupState.maidenOverrides) : null);
                lineupState.reserveLineup = lineupState.reserveLineup.map(a => relinkSavedArtist(a, state.allArtists, lineupState.maidenOverrides));
                lineupState.candidateLineup = lineupState.candidateLineup.map(a => relinkSavedArtist(a, state.allArtists, lineupState.maidenOverrides));
            }
            if (lineupState.candidateLineup.length > 0 || lineupState.maidenOverrides.length > 0) saveLineupDraft();
            else clearLocalStorage();
            const msg = savedNewCount > 0
                ? `Lineup opgeslagen! ${savedNewCount} nieuwe artiest(en) ook toegevoegd aan contacten.`
                : "Lineup succesvol opgeslagen!";
            showToast(msg, "success");
            triggerRender();
        } else showToast("Fout: " + res.message, "error");
    } catch (e) { showToast(e?.message || "Opslaan mislukt.", "error"); } finally { toggleButtonLoading(btn, false, orig); }
}
