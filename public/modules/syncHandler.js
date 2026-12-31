import { state } from './state.js';
import { apiRequest } from './api.js';
import { getEl, toggleButtonLoading } from './utils.js';
import { loadArtists, toggleGlobalLoading, activateImportFilter } from './uiHandler.js';
import { showToast } from './notifications.js';

export function renderSyncContacts(contacts, elements) {
    const { syncContactsBody, btnImportContacts } = elements;
    syncContactsBody.innerHTML = '';
    if(contacts.length === 0) {
        syncContactsBody.innerHTML = `<tr><td colspan="4" class="px-4 py-8 text-center text-gray-500">Je bent helemaal up-to-date! Er zijn geen nieuwe contacten gevonden in je adresboek.</td></tr>`;
        btnImportContacts.style.display = 'none'; return;
    }
    btnImportContacts.style.display = 'flex';
    contacts.forEach((contact, index) => {
        let nameStr = `${contact.firstName} ${contact.lastName}`.trim() || '<span class="text-gray-400 italic">Geen naam</span>';
        let contactStr = '';
        if(contact.email) contactStr += `<div><i data-lucide="mail" class="w-3.5 h-3.5 inline mr-1 text-gray-400"></i> <a href="https://mail.google.com/mail/?view=cm&fs=1&to=${contact.email}" target="_blank" rel="noopener noreferrer" class="hover:underline text-apple-blue">${contact.email}</a></div>`;
        if(contact.phone) contactStr += `<div><i data-lucide="phone" class="w-3.5 h-3.5 inline mr-1 text-gray-400"></i> ${contact.phone}</div>`;

        syncContactsBody.innerHTML += `
            <tr class="hover:bg-gray-50 transition-colors">
                <td class="px-4 py-3 text-center align-top pt-3.5">
                    <input type="checkbox" id="sync-cb-${index}" checked class="sync-checkbox rounded text-apple-blue focus:ring-apple-blue w-4 h-4 cursor-pointer">
                </td>
                <td class="px-4 py-3 font-medium text-gray-800 align-top pt-3">${nameStr}</td>
                <td class="px-4 py-3 text-gray-600 text-xs align-top pt-3.5 space-y-1">${contactStr || '-'}</td>
                <td class="px-4 py-3 text-gray-500 text-xs align-top pt-3 line-clamp-2" title="${contact.notes}">${contact.notes || '-'}</td>
            </tr>`;
    });
    lucide.createIcons();
}

export function openSyncModal() {
    getEl('sync-modal').classList.remove('hidden'); getEl('sync-step-1').classList.remove('hidden'); getEl('sync-step-2').classList.add('hidden'); getEl('sync-modal-footer').classList.add('hidden'); getEl('sync-contacts-body').innerHTML = ''; state.fetchedSyncContacts = []; lucide.createIcons();
}

export function closeSyncModal(modalId) {
    getEl(modalId).classList.add('hidden');
}

function openAuthPopup(url) {
    return new Promise((resolve) => {
        const popup = window.open(url, 'google-auth', 'width=520,height=640,left=200,top=100');
        const messageHandler = (e) => {
            if (e.data === 'oauth-success') {
                window.removeEventListener('message', messageHandler);
                clearInterval(closedCheck);
                resolve(true);
            }
        };
        window.addEventListener('message', messageHandler);
        // Fallback: als popup gesloten wordt zonder success
        const closedCheck = setInterval(() => {
            try {
                if (popup && popup.closed) {
                    clearInterval(closedCheck);
                    window.removeEventListener('message', messageHandler);
                    resolve(false);
                }
            } catch (e) {
                clearInterval(closedCheck);
                window.removeEventListener('message', messageHandler);
                resolve(false);
            }
        }, 500);
    });
}

function showContactsResult(contacts) {
    state.fetchedSyncContacts = contacts;
    renderSyncContacts(contacts, {
        syncContactsBody: getEl('sync-contacts-body'),
        btnImportContacts: getEl('btn-import-contacts')
    });
    getEl('sync-step-1').classList.add('hidden');
    getEl('sync-step-2').classList.remove('hidden');
    getEl('sync-modal-footer').classList.remove('hidden');
}

export async function fetchGoogleContacts() {
    const btn = getEl('btn-sync-start');
    const orig = btn.innerHTML;
    toggleButtonLoading(btn, true);
    try {
        const result = await apiRequest({ _action: 'fetch_google_contacts' });

        if (result.status === 'needs_auth') {
            // Haal de OAuth URL op en open een popup
            toggleButtonLoading(btn, false, orig);
            const authResult = await apiRequest({ _action: 'get_sync_auth_url' });
            if (authResult.status !== 'success') {
                showToast(authResult.message || 'Kon autorisatie-URL niet ophalen.', 'error'); return;
            }
            showToast('Geef toestemming in het popup-venster om door te gaan.', 'info');
            const success = await openAuthPopup(authResult.url);
            if (!success) {
                showToast('Autorisatie geannuleerd.', 'error'); return;
            }
            // Opnieuw proberen na autorisatie
            btn.innerHTML = '<span class="animate-spin inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full mr-2"></span> Adresboek ophalen...';
            btn.disabled = true;
            const retryResult = await apiRequest({ _action: 'fetch_google_contacts' });
            if (retryResult.status === 'success') {
                showContactsResult(retryResult.contacts);
            } else {
                showToast('Autorisatie mislukt. Probeer opnieuw.', 'error');
            }
        } else if (result.status === 'success') {
            showContactsResult(result.contacts);
        } else {
            showToast('Fout bij ophalen: ' + result.message, 'error');
        }
    } catch (e) {
        showToast('Kon contacten niet ophalen.', 'error');
    } finally {
        toggleButtonLoading(btn, false, orig);
    }
}

export function toggleAllSyncCheckboxes(source) {
    document.querySelectorAll('.sync-checkbox').forEach(cb => cb.checked = source.checked);
}

export async function importSelectedContacts() {
    const toImport = []; state.fetchedSyncContacts.forEach((c, idx) => { if(getEl(`sync-cb-${idx}`).checked) { toImport.push(c); } });
    if(toImport.length === 0) { showToast("Selecteer minstens één contact.", "error"); return; }
    const btn = getEl('btn-import-contacts'); const orig = btn.innerHTML; toggleButtonLoading(btn, true);
    try {
        const result = await apiRequest({ _action: 'import_contacts', contacts: toImport });
        if (result.status === "success") {
            const msg = result.detectedGenderCount > 0
                ? `Succes! ${result.importedCount} toegevoegd (${result.detectedGenderCount} gender(s) ingevuld).`
                : `Succes! ${result.importedCount} toegevoegd.`;
            showToast(msg, "success");
            getEl('sync-modal').classList.add('hidden');
            state.recentlyImportedEmails = new Set(toImport.map(c => c.email.toLowerCase().trim()));
            state.importFilterActive = true;
            toggleGlobalLoading(getEl('loading-state'), true);
            await loadArtists();
            activateImportFilter(result.importedCount);
        } else { showToast("Fout: " + result.message, "error"); }
    } catch (e) { showToast("Importeren mislukt.", "error"); } finally { toggleButtonLoading(btn, false, orig); }
}

export async function forceGoogleAuth() {
    const btn = getEl('btn-sync-reauth');
    if (!btn) return;
    const orig = btn.innerHTML;
    toggleButtonLoading(btn, true);
    try {
        const authResult = await apiRequest({ _action: 'get_sync_auth_url' });
        if (authResult.status !== 'success') {
            showToast(authResult.message || 'Kon autorisatie-URL niet ophalen.', 'error'); return;
        }
        showToast('Geef toestemming in het popup-venster om door te gaan.', 'info');
        const success = await openAuthPopup(authResult.url);
        if (success) {
            showToast('Google account succesvol gekoppeld! Check de logs voor het nieuwe token.', 'success');
        } else {
            showToast('Autorisatie geannuleerd.', 'error');
        }
    } catch (e) {
        showToast('Koppelen mislukt.', 'error');
    } finally {
        toggleButtonLoading(btn, false, orig);
    }
}

export async function testGmailIntegration() {
    const btn = getEl('btn-sync-test-gmail');
    const feedbackEl = getEl('sync-test-feedback');
    if (!btn) return;
    const orig = btn.innerHTML;
    toggleButtonLoading(btn, true);
    if (feedbackEl) {
        feedbackEl.classList.remove('hidden');
        feedbackEl.textContent = 'Verbinding controleren en mailbox scannen...';
    }

    try {
        const result = await apiRequest({ _action: 'test_gmail' });
        if (result.success) {
            showToast(`Gmail check voltooid: ${result.count || 0} bericht(en) verwerkt.`, 'success');
            if (feedbackEl) {
                feedbackEl.textContent = JSON.stringify(result, null, 2);
            }
        } else {
            showToast('Gmail test mislukt: ' + (result.error || 'Onbekende fout'), 'error');
            if (feedbackEl) {
                feedbackEl.textContent = `Fout: ${result.error || 'Onbekende fout'}\nCode: ${result.code || '-'}`;
            }
        }
    } catch (err) {
        showToast('Fout bij uitvoeren van Gmail test.', 'error');
        if (feedbackEl) {
            feedbackEl.textContent = 'Fout bij aanroep: ' + (err.message || String(err));
        }
    } finally {
        toggleButtonLoading(btn, false, orig);
    }
}
