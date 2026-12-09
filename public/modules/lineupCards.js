import { getDisplayName, getArtistId, isOrganizer } from './lineupHelpers.js';

function escapeHtmlAttr(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function getRuleBadgesHTML(artist, isFirstTimer, playedLast, isOverridden, matchedPastNames, isReserveLastMonth = false) {
    const artistId = getArtistId(artist);
    const newBadge = artist.isNew ? '<span class="ml-1 text-xs font-semibold text-green-700 bg-green-100 dark:text-green-300 dark:bg-green-900/40 px-1.5 py-0.5 rounded animate-pulse">NIEUW</span>' : '';
    let badges = newBadge;

    if (artist.noPhotoFilm) {
        badges += `<span class="ml-1 inline-flex items-center gap-1 text-xs font-semibold text-rose-700 bg-rose-100 dark:text-rose-300 dark:bg-rose-900/40 border border-rose-200 dark:border-rose-800 px-1.5 py-0.5 rounded" title="Artiest wil niet op foto of film"><i data-lucide="camera-off" class="w-3 h-3"></i>GEEN FOTO/FILM</span>`;
    }

    if (isReserveLastMonth) {
        badges += `<span class="ml-1 text-xs font-semibold text-blue-700 bg-blue-100 dark:text-blue-300 dark:bg-blue-900/40 px-1.5 py-0.5 rounded" title="Stond vorige maand op de reservelijst (heeft prioriteit)">RESERVE VORIGE MAAND</span>`;
    }

    if (isFirstTimer) {
        badges += `<span class="ml-1 text-xs font-semibold text-emerald-700 bg-emerald-100 dark:text-emerald-300 dark:bg-emerald-900/40 px-1.5 py-0.5 rounded">1e KEER</span>`;
        if (isOverridden) {
            badges += `<button data-artist-id="${escapeHtmlAttr(String(artistId))}" onclick="window.toggleMaidenOverride(this.dataset.artistId); event.stopPropagation()" class="ml-1 text-[10px] font-semibold text-gray-500 hover:text-red-500 bg-gray-100 hover:bg-red-50 dark:bg-gray-800 dark:hover:bg-red-900/20 px-1.5 py-0.5 rounded border border-gray-200 dark:border-gray-700 transition-colors" title="Klik om de match-historie te herstellen">🔄 Herstel Match</button>`;
        }
    } else if (matchedPastNames && matchedPastNames.length > 0) {
        const safeMatches = escapeHtmlAttr(matchedPastNames.join(', '));
        badges += `<button data-artist-id="${escapeHtmlAttr(String(artistId))}" onclick="window.toggleMaidenOverride(this.dataset.artistId); event.stopPropagation()" class="ml-1 text-[10px] font-semibold text-amber-700 bg-amber-100 hover:bg-amber-200 dark:text-amber-300 dark:bg-amber-900/40 px-1.5 py-0.5 rounded border border-amber-300 dark:border-amber-800 transition-colors" title="Gematched met geschiedenis: ${safeMatches}. Klik om te markeren als 1e keer (maiden player).">⚠️ Match: ${safeMatches}</button>`;
    }

    if (playedLast) {
        badges += `<span class="ml-1 text-xs font-semibold text-red-700 bg-red-100 dark:text-red-300 dark:bg-red-900/40 px-1.5 py-0.5 rounded" title="Heeft vorige maand al gespeeld!">VORIGE MAAND</span>`;
    }

    return badges;
}

function createNoPhotoToggleBtnHTML(listName, index, isActive, alwaysShowHoverGroup = false) {
    const activeClasses = isActive
        ? 'text-rose-600 bg-rose-100 hover:bg-rose-200 dark:text-rose-300 dark:bg-rose-900/50'
        : `text-gray-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30 ${alwaysShowHoverGroup ? 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100' : ''}`;
    const title = isActive ? 'Geen foto/film uitschakelen' : 'Markeer als geen foto/film';
    return `<button type="button" onclick="window.toggleLineupNoPhotoFilm('${listName}', ${index}); event.stopPropagation()" class="p-1.5 rounded-md transition-colors ${activeClasses}" title="${title}"><i data-lucide="camera-off" class="w-4 h-4"></i></button>`;
}

export const createLineupItemHTML = (i, artist, num, starred = false, isFirstTimer = false, playedLast = false, isOverridden = false, matchedPastNames = []) => {
    const isOrg = isOrganizer(artist);
    const finalStarred = starred && !isOrg;
    const finalFirstTimer = isFirstTimer && !isOrg;
    const finalPlayedLast = playedLast && !isOrg;
    const finalMatched = isOrg ? [] : matchedPastNames;
    const badges = getRuleBadgesHTML(artist, finalFirstTimer, finalPlayedLast, isOverridden, finalMatched, finalStarred);
    const toggleBtn = createNoPhotoToggleBtnHTML('main', i, Boolean(artist.noPhotoFilm), true);
    const cardTone = finalPlayedLast
        ? 'bg-red-50/60 dark:bg-red-900/20 border-red-200 dark:border-red-800'
        : artist.isNew || finalFirstTimer
            ? 'bg-green-50/60 dark:bg-green-900/20 border-green-200 dark:border-green-800'
            : finalStarred
                ? 'bg-blue-50/60 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800'
                : 'bg-gray-50 dark:bg-gray-700/50 border-gray-200 dark:border-gray-700';

    return `
    <div data-index="${i}" data-list="main" ondragstart="handleDragStart(event, ${i}, 'main')" ondragover="handleDragOver(event)" ondragenter="handleDragEnter(event)" ondragleave="handleDragLeave(event)" ondrop="handleDropOnMain(event, ${i})" ondragend="handleDragEnd(event); this.removeAttribute('draggable')" class="draggable-item flex items-center gap-3 p-3 ${cardTone} rounded-lg border group transition-all hover:border-apple-blue/30">
        <div class="drag-handle flex items-center justify-center p-2 -ml-2 cursor-grab" onmousedown="this.closest('.draggable-item').setAttribute('draggable', 'true')" ontouchstart="this.closest('.draggable-item').setAttribute('draggable', 'true')" onmouseup="this.closest('.draggable-item').removeAttribute('draggable')" ontouchend="this.closest('.draggable-item').removeAttribute('draggable')" onmouseleave="this.closest('.draggable-item').removeAttribute('draggable')">
            <i data-lucide="grip-vertical" class="w-4 h-4 text-gray-400"></i>
        </div>
        <div class="w-8 h-8 flex items-center justify-center bg-white dark:bg-gray-800 rounded-full border border-gray-200 dark:border-gray-600 font-semibold text-gray-500 dark:text-gray-400 text-sm shadow-sm shrink-0">${num}</div>
        <div class="flex-1 min-w-0"><div class="font-medium text-gray-900 dark:text-gray-100 truncate flex items-center flex-wrap gap-1">${finalStarred ? '⭐ ' : ''}${getDisplayName(artist)}${badges}</div><div class="text-xs text-gray-500 dark:text-gray-400 truncate">${artist.email && artist.email !== '-' ? `<a href="https://mail.google.com/mail/?view=cm&fs=1&to=${artist.email}" target="_blank" rel="noopener noreferrer" class="hover:underline hover:text-apple-blue transition-colors" onclick="event.stopPropagation()">${artist.email}</a>` : '-'}</div></div>
        <div class="flex items-center gap-1">${toggleBtn}<button onclick="removeArtistFromLineup(${i})" class="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-md transition-all opacity-100 sm:opacity-0 sm:group-hover:opacity-100" title="Verwijder"><i data-lucide="x" class="w-4 h-4"></i></button></div>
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
    const toggleBtn = createNoPhotoToggleBtnHTML('reserve', i, Boolean(artist.noPhotoFilm));
    const cardTone = finalPlayedLast
        ? 'bg-red-50/60 dark:bg-red-900/20 border-red-200 dark:border-red-800'
        : artist.isNew || finalFirstTimer
            ? 'bg-green-50/60 dark:bg-green-900/20 border-green-200 dark:border-green-800'
            : finalStarred
                ? 'bg-blue-50/60 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800'
                : 'bg-white dark:bg-gray-800 border-orange-100 dark:border-orange-900/30';

    return `<div data-index="${i}" data-list="reserve" ondragstart="handleDragStart(event, ${i}, 'reserve')" ondragend="handleDragEnd(event); this.removeAttribute('draggable')" class="draggable-item flex items-center gap-3 p-3 ${cardTone} rounded-lg border shadow-sm hover:border-orange-300 transition-colors"><div class="drag-handle flex items-center justify-center p-2 -ml-2 cursor-grab" onmousedown="this.closest('.draggable-item').setAttribute('draggable', 'true')" ontouchstart="this.closest('.draggable-item').setAttribute('draggable', 'true')" onmouseup="this.closest('.draggable-item').removeAttribute('draggable')" ontouchend="this.closest('.draggable-item').removeAttribute('draggable')" onmouseleave="this.closest('.draggable-item').removeAttribute('draggable')"><i data-lucide="grip-vertical" class="w-4 h-4 text-gray-400"></i></div><div class="flex-1 font-medium text-gray-900 dark:text-gray-100 flex items-center flex-wrap gap-1">${finalStarred ? '⭐ ' : ''}${getDisplayName(artist)}${badges}</div><div class="flex items-center gap-1">${toggleBtn}<button onclick="removeArtistFromReserve(${i})" class="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-md transition-colors"><i data-lucide="x" class="w-4 h-4"></i></button></div></div>`;
};

export function createCandidateCutoffDividerHTML(quota) {
    const cutoffLabel = quota.remainingSpots === 0
        ? `Alle ${quota.signupLimit} plekken bezet`
        : quota.placedSignups > 0
            ? `Grens ${quota.signupLimit} (${quota.placedSignups} in schema, ${quota.remainingSpots} in pool)`
            : `Grens ${quota.signupLimit} aanmeldingen`;

    return `
    <div class="candidate-cutoff-divider flex items-center justify-between gap-2 px-3 py-2 my-2 border-y border-dashed border-orange-300 dark:border-orange-700 bg-orange-50/70 dark:bg-orange-900/20 rounded-lg text-xs font-medium text-orange-800 dark:text-orange-300">
        <span>${cutoffLabel}</span>
        <span class="font-semibold shrink-0">${quota.overflowCount} naar reservelijst</span>
    </div>`;
}

export const createCandidateItemHTML = (i, artist, num, isOverflow = false, starred = false, isFirstTimer = false, playedLast = false, isOverridden = false, matchedPastNames = []) => {
    const isOrg = isOrganizer(artist);
    const finalStarred = starred && !isOrg;
    const finalFirstTimer = isFirstTimer && !isOrg;
    const finalPlayedLast = playedLast && !isOrg;
    const finalMatched = isOrg ? [] : matchedPastNames;
    const badges = getRuleBadgesHTML(artist, finalFirstTimer, finalPlayedLast, isOverridden, finalMatched, finalStarred);
    const toggleBtn = createNoPhotoToggleBtnHTML('candidates', i, Boolean(artist.noPhotoFilm));
    const cardTone = finalPlayedLast
        ? 'bg-red-50/60 dark:bg-red-900/20 border-red-200 dark:border-red-800'
        : artist.isNew || finalFirstTimer
            ? 'bg-emerald-50/60 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800'
            : finalStarred
                ? 'bg-blue-50/60 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800'
                : 'bg-white dark:bg-gray-800 border-blue-100 dark:border-blue-900/30';
    const overflowAccent = isOverflow ? 'border-l-4 border-l-orange-400 dark:border-l-orange-500' : '';
    const numTone = isOverflow
        ? 'bg-orange-100 dark:bg-orange-900/50 border-orange-300 dark:border-orange-700 text-orange-700 dark:text-orange-300'
        : 'bg-blue-50 dark:bg-blue-900/40 border-blue-200 dark:border-blue-700 text-blue-700 dark:text-blue-300';

    return `<div data-index="${i}" data-list="candidates" ondragstart="handleDragStart(event, ${i}, 'candidates')" ondragend="handleDragEnd(event); this.removeAttribute('draggable')" class="draggable-item flex items-center gap-3 p-3 ${cardTone} ${overflowAccent} rounded-lg border shadow-sm hover:border-blue-300 transition-colors"><div class="drag-handle flex items-center justify-center p-2 -ml-2 cursor-grab" onmousedown="this.closest('.draggable-item').setAttribute('draggable', 'true')" ontouchstart="this.closest('.draggable-item').setAttribute('draggable', 'true')" onmouseup="this.closest('.draggable-item').removeAttribute('draggable')" ontouchend="this.closest('.draggable-item').removeAttribute('draggable')" onmouseleave="this.closest('.draggable-item').removeAttribute('draggable')"><i data-lucide="grip-vertical" class="w-4 h-4 text-gray-400"></i></div><div class="w-7 h-7 flex items-center justify-center rounded-full border font-semibold text-xs shrink-0 ${numTone}">${num}</div><div class="flex-1 font-medium text-gray-900 dark:text-gray-100 flex items-center flex-wrap gap-1">${finalStarred ? '⭐ ' : ''}${getDisplayName(artist)}${badges}</div><div class="flex items-center gap-1">${toggleBtn}<button onclick="removeArtistFromCandidates(${i})" class="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-md transition-colors"><i data-lucide="x" class="w-4 h-4"></i></button></div></div>`;
};
