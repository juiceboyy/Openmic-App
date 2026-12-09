import { LINEUP_CONFIG } from './config.js';
import { saveToLocalStorage } from './lineupHelpers.js';

export const lineupState = {
    currentLineup: new Array(LINEUP_CONFIG.MAX_SLOTS).fill(null),
    reserveLineup: [],
    candidateLineup: [],
    playedLastMonth: [],
    allPastPerformers: [],
    maidenOverrides: [],
    activeSlotIndex: null,
    activeSessionName: '',
    addingToReserve: false,
    addingToCandidates: false,
    onRender: null
};

export function saveLineupDraft() {
    saveToLocalStorage(
        lineupState.currentLineup,
        lineupState.reserveLineup,
        lineupState.candidateLineup,
        lineupState.maidenOverrides,
        lineupState.activeSessionName
    );
}
