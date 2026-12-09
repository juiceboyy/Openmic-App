export const contactModalTemplate = /*html*/`
<div id="contact-modal" class="hidden fixed inset-0 bg-gray-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
    <div class="bg-white dark:bg-gray-800 rounded-2xl shadow-xl w-full max-w-2xl flex flex-col max-h-[85dvh] overflow-hidden transition-colors">
        <div class="px-6 py-4 border-b border-gray-100 dark:border-gray-700 flex justify-between items-center bg-gray-50/50 dark:bg-gray-700/50 rounded-t-2xl">
            <h2 id="modal-title" class="text-lg font-semibold text-gray-800 dark:text-white flex items-center gap-2">
                <i data-lucide="user-plus" class="w-5 h-5 text-apple-blue"></i> Nieuw Contact Toevoegen
            </h2>
            <button data-close="contact-modal" class="text-gray-400 hover:text-gray-600 transition-colors">
                <i data-lucide="x" class="w-5 h-5"></i>
            </button>
        </div>
        <div class="p-6 flex-1 min-h-0 overflow-y-auto modal-scroll bg-white dark:bg-gray-800">
            <form id="new-contact-form" class="space-y-6">
                <div>
                    <h3 class="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Persoonlijke Gegevens</h3>
                    <div class="grid grid-cols-2 gap-4">
                        <div>
                            <label class="block text-xs text-gray-500 dark:text-gray-400 mb-1">Voornaam</label>
                            <input type="text" name="Voornaam" class="w-full border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-apple-blue/50 bg-white dark:bg-gray-700 dark:text-white">
                        </div>
                        <div>
                            <label class="block text-xs text-gray-500 dark:text-gray-400 mb-1">Achternaam</label>
                            <input type="text" name="Achternaam" class="w-full border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-apple-blue/50 bg-white dark:bg-gray-700 dark:text-white">
                        </div>
                        <div class="col-span-2">
                            <label class="block text-xs text-gray-500 dark:text-gray-400 mb-1">Artiestennaam / Act</label>
                            <input type="text" name="Artiestennaam" class="w-full border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-apple-blue/50 bg-white dark:bg-gray-700 dark:text-white">
                        </div>
                    </div>
                </div>
                <div>
                    <h3 class="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Contact Details</h3>
                    <div class="grid grid-cols-2 gap-4">
                        <div>
                            <label class="block text-xs text-gray-500 dark:text-gray-400 mb-1">E-mailadres</label>
                            <input type="email" name="E-mailadres" class="w-full border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-apple-blue/50 bg-white dark:bg-gray-700 dark:text-white">
                        </div>
                        <div>
                            <label class="block text-xs text-gray-500 dark:text-gray-400 mb-1">Telefoonnummer</label>
                            <input type="text" name="Telefoonnummer" class="w-full border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-apple-blue/50 bg-white dark:bg-gray-700 dark:text-white">
                        </div>
                        <div>
                            <label class="block text-xs text-gray-500 dark:text-gray-400 mb-1">Social Media (Instagram, TikTok, FB, etc.)</label>
                            <input type="text" name="Social media" class="w-full border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-apple-blue/50 bg-white dark:bg-gray-700 dark:text-white" placeholder="https://... of @handle">
                        </div>
                        <div>
                            <label class="block text-xs text-gray-500 dark:text-gray-400 mb-1">Soort Contact</label>
                            <select name="Soort contact" class="w-full border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-apple-blue/50 bg-white dark:bg-gray-700 dark:text-white">
                                <option value="Artiest">Artiest</option>
                                <option value="Bobo">Bobo</option>
                                <option value="Supplier">Supplier</option>
                                <option value="Publiek">Publiek</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-xs text-gray-500 dark:text-gray-400 mb-1">Speelduur (bijv. 30 min)</label>
                            <input type="text" name="Speelduur" class="w-full border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-apple-blue/50 bg-white dark:bg-gray-700 dark:text-white">
                        </div>
                    </div>
                </div>
                <div>
                    <h3 class="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Labels & Status</h3>
                    <div class="grid grid-cols-2 md:grid-cols-3 gap-3 bg-gray-50 dark:bg-gray-700/50 p-4 rounded-xl border border-gray-100 dark:border-gray-700">
                        <label class="flex items-center space-x-2 text-sm cursor-pointer dark:text-gray-300">
                            <input type="checkbox" name="Regio Den Haag" checked class="rounded text-apple-blue focus:ring-apple-blue"><span>Regio Den Haag</span>
                        </label>
                        <label class="flex items-center space-x-2 text-sm cursor-pointer dark:text-gray-300">
                            <input type="checkbox" name="Regio Rotterdam" class="rounded text-apple-blue focus:ring-apple-blue"><span>Regio Rotterdam</span>
                        </label>
                        <label class="flex items-center space-x-2 text-sm cursor-pointer dark:text-gray-300">
                            <input type="checkbox" name="Regio Internationaal" class="rounded text-apple-blue focus:ring-apple-blue"><span>Regio Internationaal</span>
                        </label>
                        <label class="flex items-center space-x-2 text-sm cursor-pointer dark:text-gray-300">
                            <input type="checkbox" name="Boekbaar (Ja/Nee)" class="rounded text-apple-blue focus:ring-apple-blue"><span>Boekbaar</span>
                        </label>
                        <label class="flex items-center space-x-2 text-sm cursor-pointer dark:text-gray-300">
                            <input type="checkbox" name="Favoriet Gijs (Ja/Nee)" class="rounded text-apple-blue focus:ring-apple-blue"><span>Favoriet Gijs</span>
                        </label>
                        <label class="flex items-center space-x-2 text-sm cursor-pointer dark:text-gray-300">
                            <input type="checkbox" name="Favoriet Ro (Ja/Nee)" class="rounded text-apple-blue focus:ring-apple-blue"><span>Favoriet Ro</span>
                        </label>
                        <label class="flex items-center space-x-2 text-sm cursor-pointer dark:text-gray-300">
                            <input type="checkbox" name="Interesse in workshops (Ja/Nee)" class="rounded text-apple-blue focus:ring-apple-blue"><span>Wil Workshops</span>
                        </label>
                        <label class="flex items-center space-x-2 text-sm cursor-pointer dark:text-gray-300">
                            <input type="checkbox" name="Workshop 7 nov (Ja/Nee)" class="rounded text-apple-blue focus:ring-apple-blue"><span>Was bij 7 nov</span>
                        </label>
                        <label class="flex items-center space-x-2 text-sm cursor-pointer dark:text-gray-300">
                            <input type="checkbox" name="Unsubscribed (Ja/Nee)" class="rounded text-red-500 focus:ring-red-500"><span class="text-red-700 dark:text-red-400">Unsubscribed</span>
                        </label>
                        <label class="flex items-center space-x-2 text-sm cursor-pointer dark:text-gray-300">
                            <input type="checkbox" name="Blacklist (Ja/Nee)" class="rounded text-red-500 focus:ring-red-500"><span class="text-red-700 dark:text-red-400 font-medium">Blacklist</span>
                        </label>
                        <label class="flex items-center space-x-2 text-sm cursor-pointer dark:text-gray-300">
                            <input type="checkbox" name="Vrijwilliger" class="rounded text-yellow-500 focus:ring-yellow-500"><span class="text-yellow-700 dark:text-yellow-400">Vrijwilliger</span>
                        </label>
                        <label class="flex items-center space-x-2 text-sm cursor-pointer dark:text-gray-300">
                            <input type="checkbox" name="Writing Camp (Ja/Nee)" class="rounded text-indigo-500 focus:ring-indigo-500"><span class="text-indigo-700 dark:text-indigo-400 font-medium">Interesse Writing Camp</span>
                        </label>
                        <label class="flex items-center space-x-2 text-sm cursor-pointer dark:text-gray-300">
                            <input type="checkbox" name="Geen foto/film (Ja/Nee)" class="rounded text-rose-500 focus:ring-rose-500"><span class="text-rose-700 dark:text-rose-400 font-medium">Geen foto/film</span>
                        </label>
                    </div>
                </div>
                <div>
                    <h3 class="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Muzikaal Profiel & Demo</h3>
                    <div class="grid grid-cols-2 gap-4">
                        <div class="col-span-2">
                            <label class="block text-xs text-gray-500 dark:text-gray-400 mb-1">Live link / Demo (URL)</label>
                            <input type="text" name="Live Link" class="w-full border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-apple-blue/50 bg-white dark:bg-gray-700 dark:text-white" placeholder="https://spotify.com/... of https://youtube.com/...">
                        </div>
                        <div class="col-span-2">
                            <label class="block text-xs text-gray-500 dark:text-gray-400 mb-1">Omschrijving / Genre / Instrumenten</label>
                            <textarea name="Omschrijving" rows="2" class="w-full border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-apple-blue/50 placeholder-gray-400 bg-white dark:bg-gray-700 dark:text-white" placeholder="Genre, stijl, instrumenten, korte omschrijving..."></textarea>
                        </div>
                    </div>
                </div>
                <div>
                    <h3 class="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Voedselallergieën & Dieetwensen</h3>
                    <input type="text" name="Voedselallergieën" class="w-full border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-apple-blue/50 placeholder-gray-400 bg-white dark:bg-gray-700 dark:text-white" placeholder="Bijv. Noten, lactose, gluten (leeg = geen allergie)">
                </div>
                <div>
                    <h3 class="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Notities</h3>
                    <textarea name="Notities" rows="3" class="w-full border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-apple-blue/50 placeholder-gray-400 bg-white dark:bg-gray-700 dark:text-white" placeholder="Schrijf hier eventuele extra notities of bijzonderheden..."></textarea>
                </div>
            </form>
        </div>
        <div class="px-6 py-4 border-t border-gray-100 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-700/50 flex justify-end gap-3 rounded-b-2xl">
            <button data-close="contact-modal" class="px-4 py-2 text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg transition-colors">Annuleren</button>
            <button id="btn-save-contact" class="bg-apple-blue hover:bg-blue-600 text-white px-6 py-2 rounded-lg text-sm font-medium transition-colors shadow-sm flex items-center justify-center min-w-[120px]">Opslaan</button>
        </div>
    </div>
</div>`;