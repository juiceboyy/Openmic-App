import { STORAGE_KEYS, LINEUP_CONFIG } from './config.js';
import { normalize, levenshtein } from './utils.js';
export { normalize };

function escapeHtmlAttr(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function isHistoricalNameMatch(candidateName, historicalName) {
    const a = normalize(candidateName);
    const b = normalize(historicalName);
    if (!a || !b) return false;
    if (a === b) return true;

    const tokensA = a.split(' ');
    const tokensB = b.split(' ');
    const [shorterTokens, longerTokens] = tokensA.length <= tokensB.length
        ? [tokensA, tokensB]
        : [tokensB, tokensA];

    // Whole-token containment for multi-word names (e.g. "Ro Halfhide" vs "Ro Halfhide (band)")
    if (shorterTokens.length >= 2) {
        const longerSet = new Set(longerTokens);
        if (shorterTokens.every(t => longerSet.has(t))) return true;
    }

    // Distinctive single-word first-token match (e.g. "Sanne" vs "Sanne (akoestisch)")
    if (shorterTokens.length === 1 && shorterTokens[0].length >= 5 && longerTokens.length >= 2 && longerTokens[0] === shorterTokens[0]) {
        return true;
    }

    // Tight Levenshtein matching for minor typos only
    const minLen = Math.min(a.length, b.length);
    const maxLen = Math.max(a.length, b.length);
    const lenDiff = maxLen - minLen;

    if (minLen < 4) return false;
    if (minLen <= 6) return lenDiff <= 1 && levenshtein(a, b) <= 1;
    if (minLen <= 11) {
        const dist = levenshtein(a, b);
        return lenDiff <= 2 && dist <= 2 && (dist / maxLen) <= 0.25;
    }
    const maxDist = Math.min(3, Math.floor(minLen * 0.2));
    return lenDiff <= 3 && levenshtein(a, b) <= maxDist;
}

export function isFuzzyMatch(artist, historicalName) {
    if (!artist || !historicalName) return false;

    const hasArtistName = Boolean(artist.artistName && artist.artistName !== '-');
    if (hasArtistName && isHistoricalNameMatch(artist.artistName, historicalName)) return true;

    const f = artist.firstName && artist.firstName !== '-' ? artist.firstName.trim() : '';
    const l = artist.lastName && artist.lastName !== '-' ? artist.lastName.trim() : '';
    const full = `${f} ${l}`.trim();
    if (full && (Boolean(f && l) || !hasArtistName) && isHistoricalNameMatch(full, historicalName)) return true;

    return false;
}

export const saveToLocalStorage = (currentLineup, reserveLineup, candidateLineup, maidenOverrides, activeSessionName) => {
    localStorage.setItem(STORAGE_KEYS.LINEUP_DRAFT, JSON.stringify({
        main: currentLineup,
        reserve: reserveLineup,
        candidates: candidateLineup,
        maidenOverrides: maidenOverrides || [],
        activeSessionName: activeSessionName || ''
    }));
};

export function loadFromLocalStorage() {
    const stored = localStorage.getItem(STORAGE_KEYS.LINEUP_DRAFT);
    if (!stored) return null;
    try { return JSON.parse(stored); } catch (e) { console.error("Fout bij laden lineup uit local storage", e); return null; }
}

export const clearLocalStorage = () => localStorage.removeItem(STORAGE_KEYS.LINEUP_DRAFT);

export async function copyLineupToClipboard(currentLineup) {
    if (currentLineup.every(slot => slot === null)) return false;
    let text = `🎤 *Open Mic Lineup* 🎤\n\n`;
    for (let i = 0; i < LINEUP_CONFIG.MAX_SLOTS; i++) {
        if (i === LINEUP_CONFIG.PAUSE_INDEX) text += `\n☕ *Pauze*\n\n`;
        const artist = currentLineup[i];
        const name = artist ? (artist.artistName !== '-' ? artist.artistName : `${artist.firstName} ${artist.lastName}`) : '...';
        text += `${i + 1}. ${name}\n`;
    }
    try { await navigator.clipboard.writeText(text); return true; } catch (err) { return false; }
}

export const getDisplayName = (artist) => artist.artistName && artist.artistName !== '-' ? artist.artistName : `${artist.firstName} ${artist.lastName}`;

export const getArtistId = (artist) => artist.rowIndex || `${artist.firstName || ''}_${artist.lastName || ''}_${artist.artistName || ''}`;

export function isSameArtist(a, b) {
    if (!a || !b) return false;
    if (a.rowIndex != null && b.rowIndex != null) return a.rowIndex === b.rowIndex;
    const nameA = normalize(getDisplayName(a));
    const nameB = normalize(getDisplayName(b));
    return Boolean(nameA && nameB && nameA === nameB);
}

export function findArtistPlacement(artist, currentLineup, reserveLineup, candidateLineup) {
    if (currentLineup.some(a => isSameArtist(a, artist))) return 'main';
    if (reserveLineup.some(a => isSameArtist(a, artist))) return 'reserve';
    if (candidateLineup.some(a => isSameArtist(a, artist))) return 'candidates';
    return null;
}

export function evaluateArtistRules(artist, { previousReserveList = [], allPastPerformers = [], playedLastMonth = [], maidenOverrides = [] } = {}) {
    if (!artist) {
        return { starred: false, isFirstTimer: false, playedLast: false, isOverridden: false, matchedPastNames: [] };
    }
    const starred = previousReserveList.some(name => isFuzzyMatch(artist, name));
    const artistId = String(getArtistId(artist));
    const isOverridden = maidenOverrides.some(id => String(id) === artistId);
    const matchedPastNames = allPastPerformers.filter(name => isFuzzyMatch(artist, name));
    const isFirstTimer = matchedPastNames.length === 0 || isOverridden;
    const playedLast = !isOverridden && playedLastMonth.some(name => isFuzzyMatch(artist, name));
    return { starred, isFirstTimer, playedLast, isOverridden, matchedPastNames };
}

export function relinkSavedArtist(artist, allArtists, maidenOverrides = []) {
    if (!artist || artist.rowIndex != null || !Array.isArray(allArtists)) return artist;

    const targetName = normalize(
        artist.artistName && artist.artistName !== '-'
            ? artist.artistName
            : `${artist.firstName || ''} ${artist.lastName || ''}`
    );
    if (!targetName) return artist;

    const targetEmail = artist.email && artist.email !== '-' ? artist.email.toLowerCase().trim() : '';
    let nameOnlyMatch = null;
    let exactMatch = null;

    for (let i = allArtists.length - 1; i >= 0; i--) {
        const candidate = allArtists[i];
        const candArtistName = normalize(candidate.artistName);
        const candFullName = normalize(`${candidate.firstName && candidate.firstName !== '-' ? candidate.firstName : ''} ${candidate.lastName && candidate.lastName !== '-' ? candidate.lastName : ''}`);
        if (candArtistName !== targetName && candFullName !== targetName) continue;

        if (!nameOnlyMatch) nameOnlyMatch = candidate;
        if (targetEmail && candidate.email && candidate.email !== '-' && candidate.email.toLowerCase().trim() === targetEmail) {
            exactMatch = candidate;
            break;
        }
    }

    const matched = exactMatch || nameOnlyMatch;
    if (!matched) return artist;

    const oldId = String(getArtistId(artist));
    const newId = String(matched.rowIndex);
    const overrideIdx = maidenOverrides.findIndex(id => String(id) === oldId);
    if (overrideIdx !== -1) {
        if (maidenOverrides.some(id => String(id) === newId)) {
            maidenOverrides.splice(overrideIdx, 1);
        } else {
            maidenOverrides[overrideIdx] = newId;
        }
    }

    return { ...matched, isNew: false };
}

export const isOrganizer = (artist) => {
    if (!artist) return false;
    const norm = (str) => (str || '').toLowerCase().replace(/[^a-z0-9]/g, '').trim();
    const name = norm(artist.artistName);
    const first = norm(artist.firstName);
    const last = norm(artist.lastName);
    const full = norm(`${first}${last}`);
    return name === 'gijsmaakt' || name === 'rohalfhide' || full === 'rohalfhide';
};

function getRuleBadgesHTML(artist, isFirstTimer, playedLast, isOverridden, matchedPastNames, isReserveLastMonth = false) {
    const artistId = getArtistId(artist);
    const newBadge = artist.isNew ? '<span class="ml-1 text-xs font-semibold text-green-700 bg-green-100 dark:text-green-300 dark:bg-green-900/40 px-1.5 py-0.5 rounded animate-pulse">NIEUW</span>' : '';
    let badges = newBadge;
    
    if (isReserveLastMonth) {
        badges += `<span class="ml-1 text-xs font-semibold text-blue-700 bg-blue-100 dark:text-blue-300 dark:bg-blue-900/40 px-1.5 py-0.5 rounded" title="Stond vorige maand op de reservelijst (heeft prioriteit)">RESERVE VORIGE MAAND</span>`;
    }
    
    if (isFirstTimer) {
        badges += `<span class="ml-1 text-xs font-semibold text-emerald-700 bg-emerald-100 dark:text-emerald-300 dark:bg-emerald-900/40 px-1.5 py-0.5 rounded">1e KEER</span>`;
        if (isOverridden) {
            badges += `<button data-artist-id="${escapeHtmlAttr(String(artistId))}" onclick="window.toggleMaidenOverride(this.dataset.artistId); event.stopPropagation()" class="ml-1 text-[10px] font-semibold text-gray-500 hover:text-red-500 bg-gray-100 hover:bg-red-50 dark:bg-gray-800 dark:hover:bg-red-900/20 px-1.5 py-0.5 rounded border border-gray-200 dark:border-gray-700 transition-colors" title="Klik om de match-historie te herstellen">🔄 Herstel Match</button>`;
        }
    } else {
        if (matchedPastNames && matchedPastNames.length > 0) {
            const safeMatches = escapeHtmlAttr(matchedPastNames.join(', '));
            badges += `<button data-artist-id="${escapeHtmlAttr(String(artistId))}" onclick="window.toggleMaidenOverride(this.dataset.artistId); event.stopPropagation()" class="ml-1 text-[10px] font-semibold text-amber-700 bg-amber-100 hover:bg-amber-200 dark:text-amber-300 dark:bg-amber-900/40 px-1.5 py-0.5 rounded border border-amber-300 dark:border-amber-800 transition-colors" title="Gematched met geschiedenis: ${safeMatches}. Klik om te markeren als 1e keer (maiden player).">⚠️ Match: ${safeMatches}</button>`;
        }
    }
    
    if (playedLast) {
        badges += `<span class="ml-1 text-xs font-semibold text-red-700 bg-red-100 dark:text-red-300 dark:bg-red-900/40 px-1.5 py-0.5 rounded" title="Heeft vorige maand al gespeeld!">VORIGE MAAND</span>`;
    }
    
    return badges;
}

export const createLineupItemHTML = (i, artist, num, starred = false, isFirstTimer = false, playedLast = false, isOverridden = false, matchedPastNames = []) => {
    const isOrg = isOrganizer(artist);
    const finalStarred = starred && !isOrg;
    const finalFirstTimer = isFirstTimer && !isOrg;
    const finalPlayedLast = playedLast && !isOrg;
    const finalMatched = isOrg ? [] : matchedPastNames;
    const badges = getRuleBadgesHTML(artist, finalFirstTimer, finalPlayedLast, isOverridden, finalMatched, finalStarred);
    return `
    <div data-index="${i}" data-list="main" ondragstart="handleDragStart(event, ${i}, 'main')" ondragover="handleDragOver(event)" ondragenter="handleDragEnter(event)" ondragleave="handleDragLeave(event)" ondrop="handleDropOnMain(event, ${i})" ondragend="handleDragEnd(event); this.removeAttribute('draggable')" class="draggable-item flex items-center gap-3 p-3 ${finalPlayedLast ? 'bg-red-50/60 dark:bg-red-900/20 border-red-200 dark:border-red-800' : artist.isNew || finalFirstTimer ? 'bg-green-50/60 dark:bg-green-900/20 border-green-200 dark:border-green-800' : finalStarred ? 'bg-blue-50/60 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800' : 'bg-gray-50 dark:bg-gray-700/50 border-gray-200 dark:border-gray-700'} rounded-lg border group transition-all hover:border-apple-blue/30">
        <div class="drag-handle flex items-center justify-center p-2 -ml-2 cursor-grab" onmousedown="this.closest('.draggable-item').setAttribute('draggable', 'true')" ontouchstart="this.closest('.draggable-item').setAttribute('draggable', 'true')" onmouseup="this.closest('.draggable-item').removeAttribute('draggable')" ontouchend="this.closest('.draggable-item').removeAttribute('draggable')" onmouseleave="this.closest('.draggable-item').removeAttribute('draggable')">
            <i data-lucide="grip-vertical" class="w-4 h-4 text-gray-400"></i>
        </div>
        <div class="w-8 h-8 flex items-center justify-center bg-white dark:bg-gray-800 rounded-full border border-gray-200 dark:border-gray-600 font-semibold text-gray-500 dark:text-gray-400 text-sm shadow-sm shrink-0">${num}</div>
        <div class="flex-1 min-w-0"><div class="font-medium text-gray-900 dark:text-gray-100 truncate flex items-center flex-wrap gap-1">${finalStarred ? '⭐ ' : ''}${getDisplayName(artist)}${badges}</div><div class="text-xs text-gray-500 dark:text-gray-400 truncate">${artist.email && artist.email !== '-' ? `<a href="https://mail.google.com/mail/?view=cm&fs=1&to=${artist.email}" target="_blank" rel="noopener noreferrer" class="hover:underline hover:text-apple-blue transition-colors" onclick="event.stopPropagation()">${artist.email}</a>` : '-'}</div></div>
        <div class="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"><button onclick="removeArtistFromLineup(${i})" class="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-md transition-colors ml-1" title="Verwijder"><i data-lucide="x" class="w-4 h-4"></i></button></div>
    </div>`;
};

export const createEmptySlotHTML = (i, num) => `<div onclick="openSlotSearch(${i})" class="flex items-center justify-center p-4 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700/50 hover:border-blue-400 dark:hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer transition-colors" ondragover="handleDragOver(event)" ondragenter="handleDragEnter(event)" ondragleave="handleDragLeave(event)" ondrop="handleDropOnMain(event, ${i})"> <i data-lucide="plus" class="w-5 h-5 mr-2"></i> Kies een artiest voor slot ${num} </div>`;

export const createReserveItemHTML = (i, artist, starred = false, isFirstTimer = false, playedLast = false, isOverridden = false, matchedPastNames = []) => {
    const isOrg = isOrganizer(artist);
    const finalStarred = starred && !isOrg;
    const finalFirstTimer = isFirstTimer && !isOrg;
    const finalPlayedLast = playedLast && !isOrg;
    const finalMatched = isOrg ? [] : matchedPastNames;
    const badges = getRuleBadgesHTML(artist, finalFirstTimer, finalPlayedLast, isOverridden, finalMatched, finalStarred);
    return `<div data-index="${i}" data-list="reserve" ondragstart="handleDragStart(event, ${i}, 'reserve')" ondragend="handleDragEnd(event); this.removeAttribute('draggable')" class="draggable-item flex items-center gap-3 p-3 ${finalPlayedLast ? 'bg-red-50/60 dark:bg-red-900/20 border-red-200 dark:border-red-800' : artist.isNew || finalFirstTimer ? 'bg-green-50/60 dark:bg-green-900/20 border-green-200 dark:border-green-800' : finalStarred ? 'bg-blue-50/60 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800' : 'bg-white dark:bg-gray-800 border-orange-100 dark:border-orange-900/30'} rounded-lg border shadow-sm hover:border-orange-300 transition-colors"><div class="drag-handle flex items-center justify-center p-2 -ml-2 cursor-grab" onmousedown="this.closest('.draggable-item').setAttribute('draggable', 'true')" ontouchstart="this.closest('.draggable-item').setAttribute('draggable', 'true')" onmouseup="this.closest('.draggable-item').removeAttribute('draggable')" ontouchend="this.closest('.draggable-item').removeAttribute('draggable')" onmouseleave="this.closest('.draggable-item').removeAttribute('draggable')"><i data-lucide="grip-vertical" class="w-4 h-4 text-gray-400"></i></div><div class="flex-1 font-medium text-gray-900 dark:text-gray-100 flex items-center flex-wrap gap-1">${finalStarred ? '⭐ ' : ''}${getDisplayName(artist)}${badges}</div><button onclick="removeArtistFromReserve(${i})" class="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-md transition-colors"><i data-lucide="x" class="w-4 h-4"></i></button></div>`;
};

export const createCandidateItemHTML = (i, artist, starred = false, isFirstTimer = false, playedLast = false, isOverridden = false, matchedPastNames = []) => {
    const isOrg = isOrganizer(artist);
    const finalStarred = starred && !isOrg;
    const finalFirstTimer = isFirstTimer && !isOrg;
    const finalPlayedLast = playedLast && !isOrg;
    const finalMatched = isOrg ? [] : matchedPastNames;
    const badges = getRuleBadgesHTML(artist, finalFirstTimer, finalPlayedLast, isOverridden, finalMatched, finalStarred);
    return `<div data-index="${i}" data-list="candidates" ondragstart="handleDragStart(event, ${i}, 'candidates')" ondragend="handleDragEnd(event); this.removeAttribute('draggable')" class="draggable-item flex items-center gap-3 p-3 ${finalPlayedLast ? 'bg-red-50/60 dark:bg-red-900/20 border-red-200 dark:border-red-800' : artist.isNew || finalFirstTimer ? 'bg-emerald-50/60 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800' : finalStarred ? 'bg-blue-50/60 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800' : 'bg-white dark:bg-gray-800 border-blue-100 dark:border-blue-900/30'} rounded-lg border shadow-sm hover:border-blue-300 transition-colors"><div class="drag-handle flex items-center justify-center p-2 -ml-2 cursor-grab" onmousedown="this.closest('.draggable-item').setAttribute('draggable', 'true')" ontouchstart="this.closest('.draggable-item').setAttribute('draggable', 'true')" onmouseup="this.closest('.draggable-item').removeAttribute('draggable')" ontouchend="this.closest('.draggable-item').removeAttribute('draggable')" onmouseleave="this.closest('.draggable-item').removeAttribute('draggable')"><i data-lucide="grip-vertical" class="w-4 h-4 text-gray-400"></i></div><div class="flex-1 font-medium text-gray-900 dark:text-gray-100 flex items-center flex-wrap gap-1">${finalStarred ? '⭐ ' : ''}${getDisplayName(artist)}${badges}</div><button onclick="removeArtistFromCandidates(${i})" class="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-md transition-colors"><i data-lucide="x" class="w-4 h-4"></i></button></div>`;
};