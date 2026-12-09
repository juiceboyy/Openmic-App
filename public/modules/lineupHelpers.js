import { STORAGE_KEYS, LINEUP_CONFIG } from './config.js';
import { normalize, levenshtein } from './utils.js';
export { normalize };
export {
    createLineupItemHTML,
    createEmptySlotHTML,
    createReserveItemHTML,
    createCandidateItemHTML,
    createCandidateCutoffDividerHTML
} from './lineupCards.js';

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

export function formatLineupForClipboard(currentLineup, maxSlots = LINEUP_CONFIG.MAX_SLOTS, pauseIndex = LINEUP_CONFIG.PAUSE_INDEX) {
    if (!Array.isArray(currentLineup) || currentLineup.every(slot => slot === null)) return '';
    let text = `🎤 *Open Mic Lineup* 🎤\n\n`;
    for (let i = 0; i < maxSlots; i++) {
        if (i === pauseIndex) text += `\n☕ *Pauze*\n\n`;
        const artist = currentLineup[i];
        const name = artist ? getDisplayName(artist) : '...';
        const noPhotoSuffix = artist && artist.noPhotoFilm ? ' 🚫📸' : '';
        text += `${i + 1}. ${name}${noPhotoSuffix}\n`;
    }
    return text;
}

export async function copyLineupToClipboard(currentLineup) {
    const text = formatLineupForClipboard(currentLineup);
    if (!text) return false;
    try { await navigator.clipboard.writeText(text); return true; } catch (err) { return false; }
}

export function parseNoPhotoFilmFromNotes(rawNotes) {
    if (!rawNotes || rawNotes === '-') return { noPhotoFilm: false, cleanNotes: '' };
    const str = String(rawNotes);
    const hasMarker = /\bgeen\s*foto\/?film\b/i.test(str);
    if (!hasMarker) return { noPhotoFilm: false, cleanNotes: str.trim() };
    const cleanNotes = str
        .replace(/(?:^|\|\s*)\bgeen\s*foto\/?film\b\s*(?:\||-|:)?\s*/gi, ' ')
        .replace(/\s*\|\s*$/g, '')
        .replace(/^\s*\|\s*/g, '')
        .replace(/\s{2,}/g, ' ')
        .trim();
    return { noPhotoFilm: true, cleanNotes };
}

export function syncArtistWithDatabase(artist, allArtists) {
    if (!artist || artist.rowIndex == null || !Array.isArray(allArtists)) return artist;
    const contact = allArtists.find(a => a.rowIndex === artist.rowIndex);
    if (contact) {
        artist.noPhotoFilm = Boolean(contact.noPhotoFilm);
    }
    return artist;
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

export function calculateSignupQuota(currentLineup, candidateLineup, signupLimit = LINEUP_CONFIG.SIGNUP_LIMIT) {
    const safeMain = Array.isArray(currentLineup) ? currentLineup : [];
    const safeCandidates = Array.isArray(candidateLineup) ? candidateLineup : [];

    const placedSignups = safeMain.filter(a => a && !isOrganizer(a)).length;
    const emptyMainSlots = safeMain.filter(a => a === null).length;
    const candidateCount = safeCandidates.length;
    const remainingSpots = Math.min(Math.max(0, signupLimit - placedSignups), emptyMainSlots);
    const totalSignups = placedSignups + candidateCount;
    const overflowCount = Math.max(0, candidateCount - remainingSpots);

    return {
        signupLimit,
        placedSignups,
        candidateCount,
        totalSignups,
        remainingSpots,
        overflowCount
    };
}

export function getCandidateQuotaSummary(quota) {
    const isExact = quota.totalSignups === quota.signupLimit && quota.signupLimit > 0;
    const text = quota.overflowCount > 0
        ? `${quota.totalSignups}/${quota.signupLimit} (${quota.overflowCount} naar reserve)`
        : `${quota.totalSignups}/${quota.signupLimit}`;
    const className = quota.overflowCount > 0
        ? 'text-xs font-semibold text-orange-700 dark:text-orange-400'
        : isExact
            ? 'text-xs font-semibold text-emerald-700 dark:text-emerald-400'
            : 'text-xs font-semibold text-blue-700/80 dark:text-blue-300/80';
    const title = quota.placedSignups > 0
        ? `${quota.placedSignups} in speelschema, ${quota.candidateCount} in aanmeldingslijst`
        : '';
    return { text, className, title };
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
