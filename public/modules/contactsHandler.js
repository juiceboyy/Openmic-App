import { state } from './state.js';
import { apiRequest } from './api.js';
import { getEl, toggleButtonLoading } from './utils.js';
import { loadArtists, toggleGlobalLoading, applyFilters } from './uiHandler.js';
import { showToast, showConfirm } from './notifications.js';

const FIELD_MAP = {
    'Voornaam': 'firstName', 'Achternaam': 'lastName', 'Artiestennaam': 'artistName',
    'E-mailadres': 'email', 'Telefoonnummer': 'phone', 'Social media': 'instagram', 'Instagram account': 'instagram',
    'Soort contact': 'type', 'Speelduur': 'setLength', 'Notities': 'notes', 'Profielfoto': 'profilePic',
    'Gender': 'gender', 'Omschrijving': 'omschrijving', 'Live Link': 'liveLink',
    'Voedselallergieën': 'foodAllergies'
};

const BOOL_MAP = {
    'Regio Den Haag': 'regionDH', 'Regio Rotterdam': 'regionRdam', 'Regio Internationaal': 'regionInt', 'Boekbaar (Ja/Nee)': 'bookable',
    'Favoriet Gijs (Ja/Nee)': 'favGijs', 'Favoriet Ro (Ja/Nee)': 'favRo', 'Interesse in workshops (Ja/Nee)': 'workshops',
    'Workshop 7 nov (Ja/Nee)': 'workshop7Nov', 'Unsubscribed (Ja/Nee)': 'unsubscribed', 'Blacklist (Ja/Nee)': 'blacklist',
    'Mailing Selectie': 'mailingSelection', 'Vrijwilliger': 'vrijwilliger',
    'Writing Camp (Ja/Nee)': 'writingCamp', 'Geen foto/film (Ja/Nee)': 'noPhotoFilm'
};

export function openModal(rowIndex = null) {
    const form = getEl('new-contact-form');
    getEl('modal-title').innerHTML = rowIndex !== null 
        ? `<i data-lucide="edit-2" class="w-5 h-5 text-apple-blue mr-2"></i> Contact Bewerken`
        : `<i data-lucide="user-plus" class="w-5 h-5 text-apple-blue mr-2"></i> Nieuw Contact Toevoegen`;
    
    form.reset(); 
    state.currentEditRowIndex = rowIndex;

    if (rowIndex !== null) {
        const artist = state.allArtists.find(a => a.rowIndex === rowIndex);
        if (artist) {
            Object.entries(FIELD_MAP).forEach(([key, prop]) => {
                if (form.elements[key]) form.elements[key].value = (artist[prop] && artist[prop] !== '-') ? artist[prop] : (key === 'Soort contact' ? 'Artiest' : '');
            });
            Object.entries(BOOL_MAP).forEach(([key, prop]) => {
                if (form.elements[key]) form.elements[key].checked = !!artist[prop];
            });
        }
    } else {
        if (form.elements['Regio Den Haag']) form.elements['Regio Den Haag'].checked = true;
        if (form.elements['Regio Rotterdam']) form.elements['Regio Rotterdam'].checked = false;
        if (form.elements['Regio Internationaal']) form.elements['Regio Internationaal'].checked = false;
    }
    
    getEl('contact-modal').classList.remove('hidden'); 
    lucide.createIcons();
}

export const closeModal = (modalId) => { getEl(modalId).classList.add('hidden'); state.currentEditRowIndex = null; };

export async function submitForm() {
    const btn = getEl('btn-save-contact'); const orig = btn.innerHTML; toggleButtonLoading(btn, true);
    const form = getEl('new-contact-form'); const payload = {}; 
    for (let [key, value] of new FormData(form).entries()) payload[key] = value === 'on' ? true : (value || "-");
    
    // Zorg dat ongecheckte formulier-checkboxes meegestuurd worden als 'false'
    Object.keys(BOOL_MAP).filter(k => k !== 'Mailing Selectie').forEach(f => { if (!payload.hasOwnProperty(f)) payload[f] = false; });
    
    payload._action = state.currentEditRowIndex !== null ? 'edit' : 'add'; 
    if(state.currentEditRowIndex) payload._rowIndex = state.currentEditRowIndex;
    
    try {
        const data = await apiRequest(payload);
        if (data.status === "success") {
            getEl('contact-modal').classList.add('hidden');
            toggleGlobalLoading(getEl('loading-state'), true);
            loadArtists();
            const msg = payload._action === 'add' && data.detectedGender
                ? `Opgeslagen (Gender: ${data.detectedGender})`
                : "Opgeslagen";
            showToast(msg, "success");
        } 
        else showToast("Fout: " + data.message, "error");
    } catch (e) { showToast("Kon niet opslaan.", "error"); } finally { toggleButtonLoading(btn, false, orig); }
}

export async function deleteContact(rowIndex) {
    if (!await showConfirm("Weet je zeker dat je dit contact wilt verwijderen?")) return;
    toggleGlobalLoading(getEl('loading-state'), true);
    try {
        const res = await apiRequest({ _action: 'delete', _rowIndex: rowIndex });
        if (res.status === "success") { loadArtists(); showToast("Contact verwijderd", "success"); }
    } catch (e) { showToast("Fout bij verwijderen.", "error"); toggleGlobalLoading(getEl('loading-state'), false); }
}

export async function toggleMailingSelection(rowIndex, isChecked) {
    const artist = state.allArtists.find(a => a.rowIndex === rowIndex);
    if (artist) {
        artist.mailingSelection = isChecked;
        const selectAllCb = document.getElementById('selectAllArtists');
        if (selectAllCb && state.currentFilteredData) {
            selectAllCb.checked = state.currentFilteredData.length > 0 && state.currentFilteredData.every(a => a.mailingSelection);
        }
        try { await apiRequest({ _action: 'edit', _rowIndex: rowIndex, ...getArtistPayload(artist) }); } 
        catch (e) { showToast("Kon selectie niet opslaan.", "error"); }
    }
}
window.toggleMailingSelection = toggleMailingSelection;

export async function toggleAllMailingSelection(isChecked) {
    const filtered = state.currentFilteredData || [];
    const changed = filtered.filter(a => Boolean(a.mailingSelection) !== Boolean(isChecked));
    if (changed.length === 0) return { status: 'success', updatedCount: 0 };

    const selectAllCb = document.getElementById('selectAllArtists');
    const previousStates = changed.map(a => ({ artist: a, prev: a.mailingSelection }));

    const syncCheckboxes = () => {
        document.querySelectorAll('#artist-table-body input[data-mailing-row]').forEach(cb => {
            const row = parseInt(cb.getAttribute('data-mailing-row'), 10);
            const match = state.allArtists.find(a => a.rowIndex === row);
            if (match) cb.checked = Boolean(match.mailingSelection);
        });
        if (selectAllCb) {
            selectAllCb.checked = filtered.length > 0 && filtered.every(a => a.mailingSelection);
        }
    };

    changed.forEach(a => { a.mailingSelection = Boolean(isChecked); });
    syncCheckboxes();
    if (selectAllCb) selectAllCb.disabled = true;

    try {
        const res = await apiRequest({
            _action: 'batch_mailing_selection',
            updates: changed.map(a => ({ rowIndex: a.rowIndex, selected: Boolean(isChecked) }))
        });
        if (res.status !== 'success') {
            throw new Error(res.message || 'Batch opslaan mislukt');
        }
        showToast(
            isChecked
                ? `${changed.length} contact${changed.length === 1 ? '' : 'en'} geselecteerd`
                : `${changed.length} contact${changed.length === 1 ? '' : 'en'} gedeselecteerd`,
            'success'
        );
        return res;
    } catch (e) {
        previousStates.forEach(({ artist, prev }) => { artist.mailingSelection = prev; });
        syncCheckboxes();
        showToast('Kon selectie niet opslaan. Probeer het opnieuw.', 'error');
        throw e;
    } finally {
        if (selectAllCb) selectAllCb.disabled = false;
    }
}

export async function handleFieldBlur(event) {
    const el = event.target;
    const rowIndex = parseInt(el.getAttribute('data-row'));
    const field = el.getAttribute('data-field');
    const newValue = (field === 'Notities' || field === 'Voedselallergieën') ? el.innerText.trim() : el.innerText.replace(/\n/g, ' ').trim();
    
    const artist = state.allArtists.find(a => a.rowIndex === rowIndex);
    if (!artist) return;
    
    const prop = FIELD_MAP[field];
    if (!prop) return;
    
    const oldValue = artist[prop] === '-' ? '' : artist[prop];
    if (newValue === oldValue) return;
    
    artist[prop] = newValue || '-';
    await saveArtistUpdate(rowIndex, artist, el);
    
    if (field === 'Social media' || field === 'Instagram account' || field === 'Voedselallergieën' || field === 'Live Link') {
        applyFilters();
    }
}
window.handleFieldBlur = handleFieldBlur;

export async function updateArtistField(event) {
    const el = event.target;
    const rowIndex = parseInt(el.getAttribute('data-row'));
    const field = el.getAttribute('data-field');
    const artist = state.allArtists.find(a => a.rowIndex === rowIndex);
    if (!artist) return;

    if (el.type === 'checkbox' && BOOL_MAP[field]) {
        artist[BOOL_MAP[field]] = el.checked;
    } else if (el.tagName === 'SELECT' && field === 'Soort contact') {
        artist.type = el.value;
    } else if (el.tagName === 'SELECT' && field === 'Gender') {
        artist.gender = el.value;
    }

    await saveArtistUpdate(rowIndex, artist, el.closest('td') || el.closest('label'));
    if (field === 'Gender' || field === 'Writing Camp (Ja/Nee)' || field.startsWith('Regio')) applyFilters();
}
window.updateArtistField = updateArtistField;

let currentPhotoEditRow = null;

export function openPhotoEditModal(rowIndex, currentUrl, fallbackUrl) {
    currentPhotoEditRow = rowIndex;
    const modal = getEl('photo-edit-modal');
    const preview = getEl('photo-edit-preview');
    const input = getEl('photo-edit-url');
    
    input.value = currentUrl || '';
    input.dataset.fallback = fallbackUrl;
    preview.src = currentUrl || fallbackUrl;
    preview.onerror = () => { preview.src = fallbackUrl; }; // Als de geplakte url breekt

    modal.classList.remove('hidden');
    if (window.lucide) window.lucide.createIcons();
}
window.openPhotoEditModal = openPhotoEditModal;

export const closePhotoEditModal = () => { getEl('photo-edit-modal').classList.add('hidden'); currentPhotoEditRow = null; };
window.closePhotoEditModal = closePhotoEditModal;

export async function savePhotoEdit() {
    if (currentPhotoEditRow === null) return;
    const artist = state.allArtists.find(a => a.rowIndex === currentPhotoEditRow);
    if (!artist) { closePhotoEditModal(); return; }
    
    let url = getEl('photo-edit-url').value.trim();
    
    // Converteer Google Drive share-links naar directe image-links
    const driveMatch = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (driveMatch && driveMatch[1]) {
        url = `https://drive.google.com/thumbnail?id=${driveMatch[1]}&sz=w500`;
    }
    
    artist.profilePic = url || '-';
    const btn = getEl('btn-save-photo'); const orig = btn.innerHTML; toggleButtonLoading(btn, true);
    
    await saveArtistUpdate(currentPhotoEditRow, artist, null);
    
    toggleButtonLoading(btn, false, orig); closePhotoEditModal(); applyFilters();
}
window.savePhotoEdit = savePhotoEdit;

async function saveArtistUpdate(rowIndex, artist, visualElement) {
    try {
        const payload = { _action: 'edit', _rowIndex: rowIndex, ...getArtistPayload(artist) };
        const response = await apiRequest(payload);
        
        if (response.status === 'success' && visualElement) {
            const origBg = visualElement.style.backgroundColor;
            visualElement.style.transition = 'background-color 0.4s ease';
            visualElement.style.backgroundColor = document.documentElement.classList.contains('dark') ? 'rgba(34, 197, 94, 0.15)' : 'rgba(220, 252, 231, 1)';
            setTimeout(() => { visualElement.style.backgroundColor = origBg; visualElement.style.transition = 'background-color 0.8s ease'; }, 600);
        } else if (response.status !== 'success') {
            showToast('Opslaan mislukt: ' + response.message, 'error');
        }
    } catch (e) { showToast('Er ging iets mis bij het opslaan.', 'error'); }
}

function getArtistPayload(artist) {
    const payload = {};
    Object.entries(FIELD_MAP).forEach(([k, v]) => payload[k] = artist[v]);
    Object.entries(BOOL_MAP).forEach(([k, v]) => payload[k] = artist[v]);
    return payload;
}