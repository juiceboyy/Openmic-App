import { state, isTrue } from './state.js';
import { fetchArtistsData } from './api.js';
import { getEl, checkSimilarity } from './utils.js';

export function toggleGlobalLoading(element, show) {
    if (element) element.style.display = show ? 'flex' : 'none';
}

export function toggleNote(element) {
    const textDiv = element.querySelector('.note-text');
    const hintDiv = element.querySelector('.note-hint');
    if (textDiv.classList.contains('line-clamp-3')) {
        textDiv.classList.remove('line-clamp-3');
        hintDiv.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="mr-1"><path d="m18 15-6-6-6 6"/></svg> Inklappen';
        hintDiv.classList.remove('opacity-0', 'group-hover:opacity-100');
    } else {
        textDiv.classList.add('line-clamp-3');
        hintDiv.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="mr-1"><path d="m6 9 6 6 6-6"/></svg> Lees meer';
        hintDiv.classList.add('opacity-0', 'group-hover:opacity-100');
    }
}

export function renderBadges(artist) {
    const makeCb = (field, label, checked, colorClass) => `
        <label class="inline-flex items-center px-1.5 py-0 rounded text-xs font-medium border cursor-pointer transition-colors ${colorClass} h-5 leading-none">
            <input type="checkbox" class="mr-1 h-3 w-3 rounded" data-row="${artist.rowIndex}" data-field="${field}" ${checked ? 'checked' : ''} onchange="window.updateArtistField(event)">
            ${label}
        </label>
    `;

    let html = '';
    html += makeCb('Boekbaar (Ja/Nee)', 'Boekbaar', artist.bookable, 'text-green-700 border-green-200 bg-green-50 hover:bg-green-100 dark:bg-green-900/30 dark:border-green-800 dark:text-green-300');
    html += makeCb('Favoriet Gijs (Ja/Nee)', '<i data-lucide="star" class="w-3 h-3 mr-1"></i> Gijs', artist.favGijs, 'text-purple-700 border-purple-200 bg-purple-50 hover:bg-purple-100 dark:bg-purple-900/30 dark:border-purple-800 dark:text-purple-300');
    html += makeCb('Favoriet Ro (Ja/Nee)', '<i data-lucide="star" class="w-3 h-3 mr-1"></i> Ro', artist.favRo, 'text-orange-700 border-orange-200 bg-orange-50 hover:bg-orange-100 dark:bg-orange-900/30 dark:border-orange-800 dark:text-orange-300');
    html += makeCb('Blacklist (Ja/Nee)', 'Blacklist', artist.blacklist, 'text-red-800 border-red-200 bg-red-50 hover:bg-red-100 dark:bg-red-900/30 dark:border-red-800 dark:text-red-300');
    html += makeCb('Vrijwilliger', 'Vrijwilliger', artist.vrijwilliger, 'text-yellow-700 border-yellow-200 bg-yellow-50 hover:bg-yellow-100 dark:bg-yellow-900/30 dark:border-yellow-800 dark:text-yellow-300');
    html += makeCb('Geen foto/film (Ja/Nee)', 'Geen foto/film', artist.noPhotoFilm, 'text-rose-700 border-rose-200 bg-rose-50 hover:bg-rose-100 dark:bg-rose-900/30 dark:border-rose-800 dark:text-rose-300');
    return html;
}

export function renderTable(dataToRender, elements) {
    console.log('🚀 Nieuwe Spreadsheet UI geladen! Aantal artiesten:', dataToRender.length);
    const { artistTableBody, emptyState, contactCount } = elements;
    contactCount.innerText = dataToRender.length;
    artistTableBody.innerHTML = '';
    const selectAllCb = document.getElementById('selectAllArtists');
    if (selectAllCb) {
        selectAllCb.checked = dataToRender.length > 0 && dataToRender.every(a => a.mailingSelection);
    }
    

    if (dataToRender.length === 0) { 
        emptyState.classList.remove('hidden'); 
        return; 
    } 
    
    emptyState.classList.add('hidden');
    const sortedData = [...dataToRender].sort((a, b) => (a.firstName + a.lastName).localeCompare(b.firstName + b.lastName));

    sortedData.forEach(artist => {
        const editableSpan = (field, val, placeholder="...", extraClasses="") => `<span contenteditable="true" data-field="${field}" data-row="${artist.rowIndex}" class="editable-text outline-none focus:bg-white dark:focus:bg-gray-700 focus:ring-1 focus:ring-apple-blue rounded px-1 min-w-[20px] inline-block empty:before:content-['${placeholder}'] empty:before:text-gray-400 empty:before:pointer-events-none cursor-text transition-colors ${extraClasses}" onblur="window.handleFieldBlur(event)">${val !== '-' ? val : ''}</span>`;

        // 1. Logica voor Profielfoto & Social Media bepalen
        const rawSocial = (artist.instagram && artist.instagram !== '-') ? artist.instagram.trim() : '';
        let igHandle = '';
        let socialUrl = '';
        let socialType = 'generic'; // 'instagram', 'facebook', 'tiktok', 'youtube', 'x', 'generic'
        
        if (rawSocial) {
            const lowerSocial = rawSocial.toLowerCase();
            if (lowerSocial.includes('instagram.com') || lowerSocial.startsWith('@') || (!lowerSocial.includes('/') && !lowerSocial.includes('.'))) {
                socialType = 'instagram';
                igHandle = rawSocial
                    .replace(/(https?:\/\/)?(www\.)?instagram\.com\//i, '')
                    .replace(/\//g, '')
                    .replace('@', '')
                    .split('?')[0]
                    .trim();
                socialUrl = `https://instagram.com/${igHandle}`;
            } else if (lowerSocial.includes('facebook.com') || lowerSocial.includes('fb.me') || lowerSocial.includes('fb.watch')) {
                socialType = 'facebook';
                socialUrl = /^https?:\/\//i.test(rawSocial) ? rawSocial : `https://${rawSocial}`;
            } else if (lowerSocial.includes('tiktok.com')) {
                socialType = 'tiktok';
                socialUrl = /^https?:\/\//i.test(rawSocial) ? rawSocial : `https://${rawSocial}`;
            } else if (lowerSocial.includes('youtube.com') || lowerSocial.includes('youtu.be')) {
                socialType = 'youtube';
                socialUrl = /^https?:\/\//i.test(rawSocial) ? rawSocial : `https://${rawSocial}`;
            } else if (lowerSocial.includes('twitter.com') || lowerSocial.includes('x.com')) {
                socialType = 'x';
                socialUrl = /^https?:\/\//i.test(rawSocial) ? rawSocial : `https://${rawSocial}`;
            } else {
                socialType = 'generic';
                socialUrl = /^https?:\/\//i.test(rawSocial) ? rawSocial : `https://${rawSocial}`;
            }
        }
        
        const fallbackUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(artist.firstName || '')}+${encodeURIComponent(artist.lastName || 'X')}&background=random`;
        const basePhotoUrl = igHandle ? `https://unavatar.io/instagram/${igHandle}` : fallbackUrl;
        const photoUrl = (artist.profilePic && artist.profilePic !== '-') ? artist.profilePic : basePhotoUrl;
        const photoHTML = `<img src="${photoUrl}" onerror="this.onerror=null; this.src='${fallbackUrl}';" onclick="window.openPhotoEditModal(${artist.rowIndex}, '${artist.profilePic !== '-' ? artist.profilePic : ''}', '${basePhotoUrl}')" class="w-9 h-9 rounded-full object-cover border border-gray-200 dark:border-gray-700 cursor-pointer shadow-sm shrink-0 hover:opacity-80 transition-opacity" title="Klik om profielfoto aan te passen" alt="Foto">`;

        const artistNameBadge = `<div class="inline-flex items-center px-1.5 py-0 rounded-full bg-blue-50 dark:bg-blue-900/30 text-apple-blue dark:text-blue-400 text-[11px] font-medium border border-blue-100 dark:border-blue-800"><i data-lucide="mic-2" class="w-2 h-2 mr-1"></i>${editableSpan('Artiestennaam', artist.artistName, 'Artiestennaam')}</div>`;

        const genderSymbol = artist.gender === 'Vrouw' ? '♀' : artist.gender === 'Man' ? '♂' : artist.gender === 'Non-binair' ? '⚧' : '·';
        const genderColor = artist.gender === 'Vrouw' ? 'text-rose-400 dark:text-rose-400' : artist.gender === 'Man' ? 'text-blue-400 dark:text-blue-400' : artist.gender === 'Non-binair' ? 'text-purple-400 dark:text-purple-400' : 'text-gray-400 dark:text-gray-500';
        const genderIconSelect = `<select data-field="Gender" data-row="${artist.rowIndex}" onchange="window.updateArtistField(event)" title="${artist.gender || 'Gender instellen'}" class="appearance-none bg-transparent ${genderColor} hover:text-gray-600 dark:hover:text-gray-300 text-sm font-medium cursor-pointer outline-none border-none p-0 m-0 leading-none transition-colors shrink-0 w-[1.1em]">
            <option value="" ${!artist.gender ? 'selected' : ''}>?</option>
            <option value="Man" ${artist.gender === 'Man' ? 'selected' : ''}>♂</option>
            <option value="Vrouw" ${artist.gender === 'Vrouw' ? 'selected' : ''}>♀</option>
            <option value="Non-binair" ${artist.gender === 'Non-binair' ? 'selected' : ''}>⚧</option>
            <option value="Zeg ik liever niet" ${artist.gender === 'Zeg ik liever niet' ? 'selected' : ''}>–</option>
        </select>`;

        let artistNameHTML = `<div class="flex items-center gap-1.5 mt-0.5 flex-wrap">${artistNameBadge}${genderIconSelect}</div>`;
        
        let socialIconSvg = '';
        if (socialType === 'facebook') {
            socialIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="w-3 h-3"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"></path></svg>`;
        } else if (socialType === 'tiktok') {
            socialIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="w-3 h-3"><path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5"></path></svg>`;
        } else if (socialType === 'youtube') {
            socialIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="w-3 h-3"><path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17"></path><polygon points="10 15 15 12 10 9 10 15"></polygon></svg>`;
        } else if (socialType === 'x') {
            socialIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="w-3 h-3"><path d="M4 4l11.733 16h4.267l-11.733 -16z"></path><path d="M4 20l6.768 -6.768m2.46 -2.46l6.772 -6.772"></path></svg>`;
        } else if (socialType === 'instagram') {
            socialIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="w-3 h-3"><rect width="20" height="20" x="2" y="2" rx="5" ry="5"></rect><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"></line></svg>`;
        } else {
            socialIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="w-3 h-3"><circle cx="12" cy="12" r="4"></circle><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"></path></svg>`;
        }

        let socialIconHTML = '';
        if (socialUrl) {
            socialIconHTML = `<a href="${socialUrl}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center justify-center shrink-0 mr-1.5 text-gray-400 hover:text-apple-blue dark:hover:text-blue-400 transition-colors" title="Open ${rawSocial}">${socialIconSvg}</a>`;
        } else {
            socialIconHTML = `<div class="inline-flex items-center justify-center shrink-0 mr-1.5 text-gray-500/50" title="Social media">${socialIconSvg}</div>`;
        }
        let socialHTML = `<div class="flex items-center text-gray-600 dark:text-gray-400 text-xs mt-0.5 w-full overflow-hidden">
            ${socialIconHTML}
            <div class="w-full overflow-hidden" title="${rawSocial || 'Klik om social media toe te voegen'}">${editableSpan('Social media', rawSocial, 'Social media...', 'block truncate w-full')}</div>
        </div>`;

        const rawLink = (artist.liveLink && artist.liveLink !== '-') ? artist.liveLink.trim() : '';
        const normalizedLink = rawLink && !/^https?:\/\//i.test(rawLink) ? `https://${rawLink}` : rawLink;
        const liveLinkIconHTML = normalizedLink
            ? `<a href="${normalizedLink}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center justify-center shrink-0 mr-1.5 text-apple-blue hover:text-blue-600 dark:text-blue-400 transition-colors" title="Open Live link / Demo"><i data-lucide="external-link" class="w-3 h-3"></i></a>`
            : `<div class="inline-flex items-center justify-center shrink-0 mr-1.5 text-gray-400"><i data-lucide="link" class="w-3 h-3"></i></div>`;
        let liveLinkHTML = `<div class="flex items-center text-gray-600 dark:text-gray-400 text-xs mt-0.5 w-full overflow-hidden">
            ${liveLinkIconHTML}
            <div class="w-full overflow-hidden" title="${rawLink || 'Klik om een Live link / Demo URL te plakken'}">${editableSpan('Live Link', rawLink, 'Live link / Demo...', 'block truncate w-full')}</div>
        </div>`;
        
        let detailsHTML = '';
        detailsHTML += `<div class="flex items-center mb-0.5 text-xs text-gray-600 dark:text-gray-400"><i data-lucide="clock" class="w-3 h-3 mr-1.5 text-gray-400"></i> Speelduur: <strong class="ml-1 text-gray-900 dark:text-gray-200">${editableSpan('Speelduur', artist.setLength, '...')}</strong></div>`;
        detailsHTML += `<label class="flex items-center mb-0.5 text-xs text-gray-600 dark:text-gray-400 cursor-pointer hover:text-gray-900 dark:hover:text-gray-200 transition-colors"><input type="checkbox" class="form-checkbox h-3 w-3 mr-1.5 rounded text-blue-500 bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600 focus:ring-blue-500" data-row="${artist.rowIndex}" data-field="Interesse in workshops (Ja/Nee)" ${artist.workshops ? 'checked' : ''} onchange="window.updateArtistField(event)"> Interesse in workshops</label>`;
        detailsHTML += `<label class="flex items-center mb-0.5 text-xs text-gray-600 dark:text-gray-400 cursor-pointer hover:text-gray-900 dark:hover:text-gray-200 transition-colors"><input type="checkbox" class="form-checkbox h-3 w-3 mr-1.5 rounded text-green-500 bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600 focus:ring-green-500" data-row="${artist.rowIndex}" data-field="Workshop 7 nov (Ja/Nee)" ${artist.workshop7Nov ? 'checked' : ''} onchange="window.updateArtistField(event)"> Workshop 7 nov</label>`;
        detailsHTML += `<label class="flex items-center text-xs text-gray-600 dark:text-gray-400 cursor-pointer hover:text-gray-900 dark:hover:text-gray-200 transition-colors"><input type="checkbox" class="form-checkbox h-3 w-3 mr-1.5 rounded text-indigo-500 bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600 focus:ring-indigo-500" data-row="${artist.rowIndex}" data-field="Writing Camp (Ja/Nee)" ${artist.writingCamp ? 'checked' : ''} onchange="window.updateArtistField(event)"> Interesse Writing Camp</label>`;

        const hasAllergies = artist.foodAllergies && artist.foodAllergies !== '-';
        const allergiesHTML = `<div class="text-xs mb-1 leading-tight flex items-start gap-1"><span class="shrink-0 ${hasAllergies ? 'text-amber-700 dark:text-amber-400 font-medium' : 'text-gray-400 dark:text-gray-500'}">Allergie:</span> ${editableSpan('Voedselallergieën', hasAllergies ? artist.foodAllergies : '', 'Geen', 'text-xs ' + (hasAllergies ? 'text-amber-800 dark:text-amber-300 font-medium' : 'text-gray-400 dark:text-gray-500'))}</div>`;
        let notesHTML = `${allergiesHTML}<div class="text-xs text-gray-500 dark:text-gray-400 mb-1 leading-tight">${editableSpan('Omschrijving', artist.omschrijving !== '-' ? artist.omschrijving : '', 'Genre/Omschrijving...')}</div><div class="text-xs text-gray-600 dark:text-gray-400 whitespace-pre-wrap leading-tight px-1.5 py-0.5 editable-text outline-none focus:bg-white dark:focus:bg-gray-700 focus:ring-1 focus:ring-apple-blue rounded border border-transparent hover:border-gray-200 dark:hover:border-gray-600 cursor-text min-h-[30px] empty:before:content-['Notities...'] empty:before:text-gray-400 transition-colors" contenteditable="true" data-field="Notities" data-row="${artist.rowIndex}" onblur="window.handleFieldBlur(event)">${artist.notes !== '-' ? artist.notes : ''}</div>`;
        
        let typeSelect = `<select data-field="Soort contact" data-row="${artist.rowIndex}" onchange="window.updateArtistField(event)" class="bg-transparent font-medium text-gray-900 dark:text-gray-100 text-xs outline-none cursor-pointer focus:ring-1 focus:ring-apple-blue rounded hover:bg-gray-100 dark:hover:bg-gray-700 py-0 m-0 px-1 -ml-1 h-auto leading-tight transition-colors">
            <option value="Artiest" ${artist.type === 'Artiest' ? 'selected' : ''} class="dark:bg-gray-800">Artiest</option>
            <option value="Bobo" ${artist.type === 'Bobo' ? 'selected' : ''} class="dark:bg-gray-800">Bobo</option>
            <option value="Supplier" ${artist.type === 'Supplier' ? 'selected' : ''} class="dark:bg-gray-800">Supplier</option>
            <option value="Publiek" ${artist.type === 'Publiek' ? 'selected' : ''} class="dark:bg-gray-800">Publiek</option>
            <option value="-" ${artist.type === '-' ? 'selected' : ''} class="dark:bg-gray-800">-</option>
        </select>`;


        let unsubHTML = `<label class="inline-flex items-center px-1.5 py-0 rounded text-xs font-medium border cursor-pointer transition-colors text-gray-600 border-gray-200 bg-gray-50 hover:bg-gray-100 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-700 h-5 leading-none">
            <input type="checkbox" class="form-checkbox h-3 w-3 mr-1 rounded text-gray-500 focus:ring-gray-500" data-row="${artist.rowIndex}" data-field="Unsubscribed (Ja/Nee)" ${artist.unsubscribed ? 'checked' : ''} onchange="window.updateArtistField(event)">
            Unsubscribed
        </label>`;

        const isNew = state.recentlyImportedEmails.has((artist.email || '').toLowerCase().trim());
        const tr = document.createElement('tr'); tr.className = `transition-colors group align-top border-b border-gray-100 dark:border-gray-800 last:border-0 ${isNew ? 'bg-green-50 dark:bg-green-900/20 hover:bg-green-100/80 dark:hover:bg-green-900/30 recently-imported' : 'hover:bg-gray-50/80 dark:hover:bg-gray-800/80'}`;
        tr.innerHTML = `
            <td class="px-2 py-1.5 text-center w-8 align-middle"><div class="flex flex-col items-center gap-2"><input type="checkbox" data-mailing-row="${artist.rowIndex}" class="rounded text-apple-blue focus:ring-apple-blue w-4 h-4 cursor-pointer" ${artist.mailingSelection ? 'checked' : ''} onchange="window.toggleMailingSelection(${artist.rowIndex}, this.checked)"><button data-index="${artist.rowIndex}" class="btn-delete text-red-300 hover:text-red-600 p-1 rounded transition-colors focus:outline-none opacity-0 group-hover:opacity-100" title="Verwijder Artiest"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button></div></td>
            <td class="px-2 py-1.5 min-w-[140px]"><div class="flex items-center gap-2.5">${photoHTML}<div class="flex flex-col items-start"><div class="font-medium text-gray-900 dark:text-gray-100 text-sm flex flex-wrap gap-1 mb-0">${editableSpan('Voornaam', artist.firstName, 'Voor')} ${editableSpan('Achternaam', artist.lastName, 'Achter')}</div>${artistNameHTML}</div></div></td>
            <td class="px-2 py-1.5 min-w-[200px] max-w-[250px]"><div class="flex flex-col gap-0.5 w-full overflow-hidden"><div class="flex items-center text-gray-600 dark:text-gray-400 text-xs w-full overflow-hidden">${artist.email && artist.email !== '-' ? `<a href="https://mail.google.com/mail/?view=cm&fs=1&to=${artist.email}" target="_blank" rel="noopener noreferrer" class="mr-1.5 text-gray-400 hover:text-apple-blue dark:hover:text-blue-400 transition-colors shrink-0" title="Stuur e-mail naar ${artist.email}"><i data-lucide="mail" class="w-3 h-3"></i></a>` : '<i data-lucide="mail" class="w-3 h-3 mr-1.5 text-gray-400 shrink-0"></i>'} <div class="w-full overflow-hidden" title="${artist.email}">${editableSpan('E-mailadres', artist.email, 'E-mail', 'block truncate w-full')}</div></div><div class="flex items-center text-gray-600 dark:text-gray-400 text-xs w-full overflow-hidden"><i data-lucide="phone" class="w-3 h-3 mr-1.5 text-gray-400 shrink-0"></i> <div class="w-full overflow-hidden">${editableSpan('Telefoonnummer', artist.phone, 'Tel', 'block truncate w-full')}</div></div>${socialHTML}${liveLinkHTML}</div></td>
            <td class="px-2 py-1.5 w-[140px]"><div class="mb-0">${typeSelect}</div><div class="flex flex-col gap-0 text-xs text-gray-500 dark:text-gray-400"><label class="flex items-center cursor-pointer hover:text-gray-900 dark:hover:text-gray-200 transition-colors leading-tight"><input type="checkbox" class="form-checkbox h-3 w-3 mr-1.5 rounded text-blue-500 bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600 focus:ring-blue-500" data-row="${artist.rowIndex}" data-field="Regio Den Haag" ${artist.regionDH ? 'checked' : ''} onchange="window.updateArtistField(event)"> Den Haag</label><label class="flex items-center cursor-pointer hover:text-gray-900 dark:hover:text-gray-200 transition-colors leading-tight"><input type="checkbox" class="form-checkbox h-3 w-3 mr-1.5 rounded text-blue-500 bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600 focus:ring-blue-500" data-row="${artist.rowIndex}" data-field="Regio Rotterdam" ${artist.regionRdam ? 'checked' : ''} onchange="window.updateArtistField(event)"> Rotterdam</label><label class="flex items-center cursor-pointer hover:text-gray-900 dark:hover:text-gray-200 transition-colors leading-tight"><input type="checkbox" class="form-checkbox h-3 w-3 mr-1.5 rounded text-blue-500 bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600 focus:ring-blue-500" data-row="${artist.rowIndex}" data-field="Regio Internationaal" ${artist.regionInt ? 'checked' : ''} onchange="window.updateArtistField(event)"> Internationaal</label></div></td>
            <td class="px-2 py-1.5 w-[160px]"><div class="flex flex-col">${detailsHTML}</div></td>
            <td class="px-2 py-1.5 w-[180px]"><div class="flex flex-wrap items-center gap-1">${renderBadges(artist)} ${unsubHTML}</div></td>
            <td class="px-2 py-1.5 max-w-[130px]">${notesHTML}</td>`;
        artistTableBody.appendChild(tr);
    });
    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }

}

export async function loadArtists() {
    const loadingState = getEl('loading-state');
    try {
        const data = await fetchArtistsData();
        state.allArtists = data.map(row => ({
            rowIndex: row.rowIndex, firstName: String(row['Voornaam'] || '-'), lastName: String(row['Achternaam'] || '-'), artistName: String(row['Artiestennaam'] || '-'),
            email: String(row['E-mailadres'] || '-'), phone: String(row['Telefoonnummer'] || '-'), instagram: String(row['Social media'] || row['Instagram account'] || '-'),
            bookable: isTrue(row['Boekbaar (Ja/Nee)']), favGijs: isTrue(row['Favoriet Gijs (Ja/Nee)']), favRo: isTrue(row['Favoriet Ro (Ja/Nee)']),
            setLength: String(row['Speelduur'] || '-'), regionDH: isTrue(row['Regio Den Haag']), regionRdam: isTrue(row['Regio Rotterdam']), regionInt: isTrue(row['Regio Internationaal']),
            workshops: isTrue(row['Interesse in workshops (Ja/Nee)']), workshop7Nov: isTrue(row['Workshop 7 nov (Ja/Nee)']),
            unsubscribed: isTrue(row['Unsubscribed (Ja/Nee)']), type: String(row['Soort contact'] || '-').trim(),
            blacklist: isTrue(row['Blacklist (Ja/Nee)']), notes: String(row['Notities'] || '-'), profilePic: String(row['Profielfoto'] || '-').trim(),
            mailingSelection: isTrue(row['Mailing Selectie']), gender: String(row['Gender'] || '').trim(),
            omschrijving: String(row['Omschrijving'] || '-'), liveLink: String(row['Live Link'] || '-'),
            vrijwilliger: isTrue(row['Vrijwilliger']),
            writingCamp: isTrue(row['Writing Camp (Ja/Nee)']),
            noPhotoFilm: isTrue(row['Geen foto/film (Ja/Nee)']),
            foodAllergies: String(row['Voedselallergieën'] || '').trim()
        }));
        toggleGlobalLoading(loadingState, false);
        window.loadedArtists = state.allArtists;
        applyFilters();
    } catch (error) { 
        console.error(error);
        loadingState.innerHTML = `<p class="text-sm font-medium text-red-500">Er is een fout opgetreden bij het laden.</p>`; 
    }
}

function isUnknownGender(artist) {
    const g = (artist.gender || '').toLowerCase().trim();
    return !g || g === 'onbekend' || g.includes('zeg ik liever niet');
}

export function applyFilters() {
    const searchTerm = getEl('search-input').value.toLowerCase();
    const regionFilter = getEl('filter-region').value;
    const typeFilter = getEl('filter-type').value;
    const bookableFilter = getEl('filter-bookable').value;
    const favFilter = getEl('filter-favs') ? getEl('filter-favs').value : 'all';
    const genderFilter = getEl('filter-gender') ? getEl('filter-gender').value : 'all';
    const writingCampFilter = getEl('filter-writing-camp') ? getEl('filter-writing-camp').value : 'all';

    state.currentFilteredData = state.allArtists.filter(artist => {
        const matchesSearch = !searchTerm
            || checkSimilarity(searchTerm, artist.firstName)
            || checkSimilarity(searchTerm, artist.lastName)
            || checkSimilarity(searchTerm, artist.artistName)
            || checkSimilarity(searchTerm, artist.firstName + ' ' + artist.lastName)
            || (artist.email || '').toLowerCase().includes(searchTerm)
            || (artist.notes || '').toLowerCase().includes(searchTerm)
            || (artist.omschrijving || '').toLowerCase().includes(searchTerm)
            || (artist.liveLink || '').toLowerCase().includes(searchTerm)
            || (artist.foodAllergies || '').toLowerCase().includes(searchTerm);
        let matchesRegion = regionFilter === 'all' || (regionFilter === 'Den Haag' && artist.regionDH) || (regionFilter === 'Rotterdam' && artist.regionRdam) || (regionFilter === 'Internationaal' && artist.regionInt);
        const matchesType = typeFilter === 'all' || artist.type === typeFilter;
        let matchesBookable = bookableFilter === 'all' || (bookableFilter === 'ja' && artist.bookable) || (bookableFilter === 'nee' && !artist.bookable);

        let matchesFavs = true;
        if (favFilter === 'gijs') matchesFavs = artist.favGijs;
        else if (favFilter === 'ro') matchesFavs = artist.favRo;
        else if (favFilter === 'both') matchesFavs = artist.favGijs && artist.favRo;

        const matchesGender = genderFilter === 'all' ||
            (genderFilter === 'Onbekend' ? isUnknownGender(artist) : (artist.gender || '').toLowerCase() === genderFilter.toLowerCase());

        let matchesWritingCamp = writingCampFilter === 'all'
            || (writingCampFilter === 'ja' && artist.writingCamp)
            || (writingCampFilter === 'nee' && !artist.writingCamp);

        const matchesImport = !state.importFilterActive || state.recentlyImportedEmails.has((artist.email || '').toLowerCase().trim());
        return matchesSearch && matchesRegion && matchesType && matchesBookable && matchesFavs && matchesGender && matchesWritingCamp && matchesImport;
    });

    const domElements = {
        artistTableBody: getEl('artist-table-body'),
        emptyState: getEl('empty-state'),
        contactCount: getEl('contact-count')
    };
    renderTable(state.currentFilteredData, domElements);
}

export function activateImportFilter(count) {
    const existing = getEl('import-filter-banner');
    if (existing) existing.remove();

    const banner = document.createElement('div');
    banner.id = 'import-filter-banner';
    banner.className = 'flex items-center justify-between bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-700 rounded-xl px-4 py-2.5 mb-4 text-sm text-green-800 dark:text-green-200';
    banner.innerHTML = `
        <span><strong>${count}</strong> nieuwe contact${count !== 1 ? 'en' : ''} geïmporteerd — je ziet alleen de nieuw toegevoegde rijen.</span>
        <button id="btn-clear-import-filter" class="ml-4 text-xs font-medium underline hover:no-underline shrink-0">Toon alle contacten</button>
    `;
    const main = document.querySelector('.max-w-\\[1500px\\]');
    main.insertBefore(banner, main.firstChild);

    document.getElementById('btn-clear-import-filter').addEventListener('click', clearImportFilter);
}

export function clearImportFilter() {
    state.importFilterActive = false;
    state.recentlyImportedEmails.clear();
    const banner = getEl('import-filter-banner');
    if (banner) banner.remove();
    applyFilters();
}