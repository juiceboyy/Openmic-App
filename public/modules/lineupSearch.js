import { state } from './state.js';
import { showToast, showLineupConflictDialog } from './notifications.js';
import { getEl, checkSimilarity } from './utils.js';
import { isFuzzyMatch, getDisplayName, findArtistPlacement } from './lineupHelpers.js';
import { lineupState, saveLineupDraft } from './lineupState.js';

function triggerRender() {
    if (typeof lineupState.onRender === 'function') lineupState.onRender();
}

export function openSlotSearch(index) {
    lineupState.addingToReserve = false;
    lineupState.addingToCandidates = false;
    lineupState.activeSlotIndex = index;
    const input = getEl('slot-search-input');
    input.placeholder = 'Zoek artiest of naam...';
    getEl('lineup-search-modal').classList.remove('hidden');
    input.value = '';
    getEl('slot-search-results').innerHTML = '';
    input.focus();
}

export function openReserveSearch() {
    lineupState.addingToReserve = true;
    lineupState.addingToCandidates = false;
    lineupState.activeSlotIndex = null;
    const input = getEl('slot-search-input');
    input.placeholder = 'Zoek artiest voor reservelijst...';
    getEl('lineup-search-modal').classList.remove('hidden');
    input.value = '';
    getEl('slot-search-results').innerHTML = '';
    input.focus();
}

export function openCandidateSearch() {
    lineupState.addingToReserve = false;
    lineupState.addingToCandidates = true;
    lineupState.activeSlotIndex = null;
    const input = getEl('slot-search-input');
    input.placeholder = 'Meld artiest aan (kandidatenpool)...';
    getEl('lineup-search-modal').classList.remove('hidden');
    input.value = '';
    getEl('slot-search-results').innerHTML = '';
    input.focus();
}

export function closeSlotSearch() {
    getEl('lineup-search-modal').classList.add('hidden');
    const quickAdd = getEl('quick-add-new-artist');
    if (quickAdd) quickAdd.classList.add('hidden');
    const emailInput = getEl('new-artist-email');
    if (emailInput) emailInput.value = '';
    const noPhotoCheckbox = getEl('new-artist-no-photo-film');
    if (noPhotoCheckbox) noPhotoCheckbox.checked = false;
    lineupState.activeSlotIndex = null;
    lineupState.addingToReserve = false;
    lineupState.addingToCandidates = false;
}

export function handleLineupSearch(event) {
    const q = event.target.value.toLowerCase().trim();
    const quickAdd = getEl('quick-add-new-artist');
    if (!q) {
        getEl('slot-search-results').innerHTML = '';
        if (quickAdd) quickAdd.classList.add('hidden');
        return;
    }

    if (quickAdd) {
        quickAdd.classList.remove('hidden');
        lucide.createIcons();
    }

    const matches = state.allArtists.filter(a =>
        !q ||
        checkSimilarity(q, a.artistName) ||
        checkSimilarity(q, a.firstName) ||
        checkSimilarity(q, a.lastName) ||
        checkSimilarity(q, a.firstName + ' ' + a.lastName) ||
        (a.notes || '').toLowerCase().includes(q)
    );
    const placementLabels = {
        main: 'Al in speelschema',
        reserve: 'Al in reservelijst',
        candidates: 'Al in aanmeldingslijst'
    };

    if (matches.length === 0) {
        getEl('slot-search-results').innerHTML = '<div class="px-4 py-3 text-sm text-gray-500 dark:text-gray-400">Geen artiesten gevonden...</div>';
        return;
    }

    getEl('slot-search-results').innerHTML = matches.map(a => {
        const dn = getDisplayName(a);
        const placement = findArtistPlacement(a, lineupState.currentLineup, lineupState.reserveLineup, lineupState.candidateLineup);
        const noPhotoBadge = a.noPhotoFilm
            ? '<span class="ml-2 text-[10px] font-semibold text-rose-700 bg-rose-100 dark:text-rose-300 dark:bg-rose-900/40 px-1.5 py-0.5 rounded">GEEN FOTO/FILM</span>'
            : '';
        return placement
            ? `<div class="px-4 py-3 bg-gray-50 dark:bg-gray-700/50 opacity-60 cursor-not-allowed flex justify-between items-center"><div><div class="font-medium text-gray-500 dark:text-gray-400 flex items-center flex-wrap">${dn}${noPhotoBadge}</div><div class="text-xs text-gray-400 dark:text-gray-500">${a.firstName} ${a.lastName}</div></div><span class="text-xs font-medium text-gray-400 dark:text-gray-500 bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded">${placementLabels[placement]}</span></div>`
            : `<div onclick="selectLineupArtist(${a.rowIndex})" class="px-4 py-3 hover:bg-blue-50 dark:hover:bg-gray-700 cursor-pointer transition-colors"><div class="font-medium text-gray-900 dark:text-gray-100 flex items-center flex-wrap">${dn}${noPhotoBadge}</div><div class="text-xs text-gray-500 dark:text-gray-400">${a.firstName} ${a.lastName}</div></div>`;
    }).join('');
}

export function getPlacementToastMessage(placement) {
    if (placement === 'main') return 'Artiest staat al in het speelschema.';
    if (placement === 'reserve') return 'Artiest staat al in de reservelijst.';
    return 'Artiest staat al in de aanmeldingslijst.';
}

export function addNewArtistFromSearch() {
    const rawName = getEl('slot-search-input').value.trim();
    const email = getEl('new-artist-email')?.value.trim() || '';
    const noPhotoFilm = Boolean(getEl('new-artist-no-photo-film')?.checked);
    if (!rawName) return showToast('Voer eerst een naam in het zoekveld in.', 'error');
    const parts = rawName.split(/\s+/);
    const newArtist = {
        rowIndex: null,
        artistName: rawName,
        firstName: parts[0],
        lastName: parts.slice(1).join(' '),
        email: email || '-',
        gender: '',
        notes: 'NIEUW',
        noPhotoFilm,
        isNew: true,
    };
    const existingPlacement = findArtistPlacement(newArtist, lineupState.currentLineup, lineupState.reserveLineup, lineupState.candidateLineup);
    if (existingPlacement) {
        return showToast(getPlacementToastMessage(existingPlacement), 'error');
    }
    if (lineupState.addingToReserve) {
        lineupState.reserveLineup.push(newArtist);
        showToast(`${rawName} toegevoegd aan reservelijst als nieuwe artiest.`, 'success');
    } else if (lineupState.addingToCandidates) {
        lineupState.candidateLineup.push(newArtist);
        showToast(`${rawName} toegevoegd aan aanmeldingslijst als nieuwe artiest.`, 'success');
    } else if (lineupState.activeSlotIndex !== null) {
        lineupState.currentLineup[lineupState.activeSlotIndex] = newArtist;
        showToast(`${rawName} toegevoegd aan speelschema als nieuwe artiest.`, 'success');
    } else { return; }
    saveLineupDraft();
    closeSlotSearch();
    triggerRender();
}

export async function selectLineupArtist(rowIndex) {
    const artist = state.allArtists.find(a => a.rowIndex === rowIndex);
    if (!artist) return;

    const existingPlacement = findArtistPlacement(artist, lineupState.currentLineup, lineupState.reserveLineup, lineupState.candidateLineup);
    if (existingPlacement) {
        showToast(getPlacementToastMessage(existingPlacement), 'error');
        return;
    }

    if (lineupState.addingToReserve) {
        lineupState.reserveLineup.push(artist);
        showToast(`${getDisplayName(artist)} toegevoegd aan reservelijst.`, 'success');
        saveLineupDraft(); closeSlotSearch(); triggerRender();
        return;
    }

    if (lineupState.addingToCandidates) {
        lineupState.candidateLineup.push(artist);
        showToast(`${getDisplayName(artist)} toegevoegd aan aanmeldingslijst.`, 'success');
        saveLineupDraft(); closeSlotSearch(); triggerRender();
        return;
    }

    if (lineupState.activeSlotIndex !== null) {
        const matchedName = lineupState.playedLastMonth.find(name => isFuzzyMatch(artist, name));
        if (matchedName) {
            const choice = await showLineupConflictDialog(`<strong>${getDisplayName(artist)}</strong> lijkt erg op <strong>${matchedName}</strong> die vorige keer al heeft gespeeld.`);
            if (choice === 'cancel') return;
            if (choice === 'reserve') {
                lineupState.reserveLineup.push(artist); showToast('Artiest toegevoegd aan reservelijst.', 'info');
            } else {
                lineupState.currentLineup[lineupState.activeSlotIndex] = artist;
            }
        } else {
            lineupState.currentLineup[lineupState.activeSlotIndex] = artist;
        }
        saveLineupDraft(); closeSlotSearch(); triggerRender();
    }
}
