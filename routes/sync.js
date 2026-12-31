const express = require('express');
const router = express.Router();
const { google } = require('googleapis');
const { getSheetData, addArtistData } = require('../googleSheets');
const { analyzeGenders } = require('../services/genderAnalyzer');

// In-memory token opslag (verdwijnt bij server restart — stel GOOGLE_OAUTH_REFRESH_TOKEN in als env var voor persistentie)
let storedTokens = null;

function getOAuth2Client() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_OAUTH_CLIENT_ID,
    process.env.GOOGLE_OAUTH_CLIENT_SECRET,
    process.env.GOOGLE_OAUTH_REDIRECT_URI
  );
}

// GET /api/sync/auth-url
router.get('/auth-url', (req, res) => {
  if (!process.env.GOOGLE_OAUTH_CLIENT_ID || !process.env.GOOGLE_OAUTH_CLIENT_SECRET) {
    return res.status(500).json({ status: 'error', message: 'OAuth2 credentials niet geconfigureerd (GOOGLE_OAUTH_CLIENT_ID / GOOGLE_OAUTH_CLIENT_SECRET).' });
  }
  const oauth2Client = getOAuth2Client();
  const url = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: [
      'https://www.googleapis.com/auth/contacts.readonly',
      'https://www.googleapis.com/auth/gmail.modify',
      'https://www.googleapis.com/auth/gmail.send',
      'https://www.googleapis.com/auth/drive'
    ],
    prompt: 'consent',
    ...(process.env.GOOGLE_CONTACTS_ACCOUNT ? { login_hint: process.env.GOOGLE_CONTACTS_ACCOUNT } : {})
  });
  res.json({ status: 'success', url });
});

// GET /api/sync/callback — aangeroepen door Google na toestemming (geen PIN nodig, is een Google redirect)
router.get('/callback', async (req, res) => {
  const { code, error } = req.query;
  if (error) return res.status(400).send(`<h2>Autorisatie geweigerd: ${error}</h2>`);
  if (!code) return res.status(400).send('<h2>Geen autorisatiecode ontvangen.</h2>');

  try {
    const oauth2Client = getOAuth2Client();
    const { tokens } = await oauth2Client.getToken(code);
    storedTokens = tokens;
    console.log('✅ Google OAuth2 token ontvangen en opgeslagen in geheugen.');

    let refreshTokenSection = '';
    if (tokens.refresh_token) {
      console.log('====================================================');
      console.log('🔑 NIEUW GOOGLE_OAUTH_REFRESH_TOKEN VOOR RAILWAY:');
      console.log(tokens.refresh_token);
      console.log('====================================================');
      
      refreshTokenSection = `
        <div style="margin-top: 15px; padding: 12px; background: #eef6ff; border: 1px solid #b6d4fe; border-radius: 8px;">
          <p style="margin: 0 0 6px 0; font-weight: bold; color: #084298;">🔑 Nieuw Refresh Token voor Railway:</p>
          <input type="text" readonly id="tokenInput" value="${tokens.refresh_token}" style="width: 100%; padding: 8px; border: 1px solid #ced4da; border-radius: 4px; box-sizing: border-box; font-family: monospace; font-size: 12px;" />
          <button onclick="navigator.clipboard.writeText(document.getElementById('tokenInput').value); this.innerText='Gekopieerd!';" style="margin-top: 8px; padding: 6px 14px; background: #0d6efd; color: white; border: none; border-radius: 4px; cursor: pointer; font-weight: bold;">Kopieer voor Railway</button>
        </div>
      `;
    }

    res.send(`
      <!DOCTYPE html>
      <html>
      <head><title>Autorisatie geslaagd</title></head>
      <body style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
        <h3 style="color: #198754; margin-top: 0;">✅ Autorisatie gelukt!</h3>
        <p>De backend heeft nu toegang tot Google Contacten en Google Drive.</p>
        ${refreshTokenSection}
        <p style="margin-top: 20px; font-size: 13px; color: #6c757d;">Je kunt dit venster sluiten.</p>
        <script>
          window.opener && window.opener.postMessage('oauth-success', '*');
          if (!${Boolean(tokens.refresh_token)}) {
            setTimeout(() => window.close(), 2000);
          }
        </script>
      </body>
      </html>
    `);
  } catch (err) {
    console.error('OAuth callback fout:', err);
    res.status(500).send('<h2>Autorisatie mislukt. Probeer opnieuw.</h2>');
  }
});

// POST /api/sync/contacts — haalt contacten op en vergelijkt met de sheet
router.post('/contacts', async (req, res) => {
  try {
    const oauth2Client = getOAuth2Client();

    const tokens = storedTokens ||
      (process.env.GOOGLE_OAUTH_REFRESH_TOKEN ? { refresh_token: process.env.GOOGLE_OAUTH_REFRESH_TOKEN } : null);

    if (!tokens) {
      return res.json({ status: 'needs_auth' });
    }

    oauth2Client.setCredentials(tokens);
    storedTokens = tokens;

    // Haal Google Contacts op (max 1000 — genoeg voor een persoonlijk adresboek)
    const people = google.people({ version: 'v1', auth: oauth2Client });
    const response = await people.people.connections.list({
      resourceName: 'people/me',
      pageSize: 1000,
      personFields: 'names,emailAddresses,phoneNumbers,biographies'
    });
    const allConnections = response.data.connections || [];

    // Haal bestaande e-mails uit de sheet op
    const sheetData = await getSheetData();
    const headers = sheetData[0];
    const emailCol = headers.indexOf('E-mailadres');
    const existingEmails = new Set(
      sheetData.slice(1)
        .map(row => (row[emailCol] || '').toLowerCase().trim())
        .filter(Boolean)
    );

    // Filter: alleen contacten die nog niet in de sheet staan
    const newContacts = allConnections
      .map(person => ({
        firstName: person.names?.[0]?.givenName || '',
        lastName: person.names?.[0]?.familyName || '',
        email: person.emailAddresses?.[0]?.value || '',
        phone: person.phoneNumbers?.[0]?.value || '',
        notes: person.biographies?.[0]?.value || ''
      }))
      .filter(c => {
        const email = c.email.toLowerCase().trim();
        const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
        return valid && !existingEmails.has(email);
      });

    res.json({ status: 'success', contacts: newContacts });
  } catch (err) {
    console.error('Fout bij ophalen Google Contacts:', err);
    if (err.code === 401 || err.message?.includes('invalid_grant') || err.message?.includes('Token has been expired')) {
      storedTokens = null;
      return res.json({ status: 'needs_auth' });
    }
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/sync/import — importeer geselecteerde contacten naar de sheet
router.post('/import', async (req, res) => {
  try {
    const { contacts } = req.body;
    if (!contacts?.length) {
      return res.status(400).json({ status: 'error', message: 'Geen contacten om te importeren.' });
    }

    const genderByIndex = new Map();
    if (process.env.GEMINI_API_KEY) {
      try {
        const batchInput = contacts.map((contact, idx) => ({
          id: idx,
          firstName: contact.firstName || '',
          artistName: ''
        }));
        const results = await analyzeGenders(batchInput, { timeoutMs: 15000 });
        results.forEach(item => {
          genderByIndex.set(item.id, item.gender);
        });
      } catch (genderErr) {
        console.warn('[Gender] Batch gender-detectie bij sync import mislukt:', genderErr.message);
      }
    }

    const today = new Date().toLocaleDateString('nl-NL');
    for (let idx = 0; idx < contacts.length; idx++) {
      const contact = contacts[idx];
      await addArtistData({
        "Voornaam": contact.firstName || '',
        "Achternaam": contact.lastName || '',
        "E-mailadres": contact.email || '',
        "Gender": genderByIndex.get(idx) || '',
        "Regio Den Haag": true,
        "Datum toegevoegd": today
      }, { skipAutoGender: true });
    }

    res.json({ status: 'success', importedCount: contacts.length, detectedGenderCount: genderByIndex.size });
  } catch (err) {
    console.error('Fout bij importeren contacten:', err);
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/sync/test-gmail - Direct testen van Gmail connectie en mailbox check
router.post('/test-gmail', async (req, res) => {
  try {
    const { processIncomingEmails } = require('../services/gmailService');
    const result = await processIncomingEmails({ isManualTrigger: true });
    res.json(result);
  } catch (err) {
    console.error('Fout bij testen Gmail integratie:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

router.getStoredTokens = () => storedTokens;

module.exports = router;
