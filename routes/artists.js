const express = require('express');
const router = express.Router();
const { getSheetData, updateArtistData, batchUpdateGenders, batchUpdateMailingSelection, addArtistData, deleteArtistData } = require('../googleSheets.js');
const { analyzeGenders, extractNameForGender } = require('../services/genderAnalyzer.js');

// Test-route: Haal alle artiesten uit de Google Sheet
router.get('/', async (req, res) => {
  try {
    const data = await getSheetData();
    
    if (!data || data.length === 0) {
      return res.json({ status: 'warning', message: 'De sheet is leeg of niet gevonden.' });
    }

    // Data transformatie: Van 2D Array (rijen) naar Array van Objecten
    const headers = data[0];
    const rows = data.slice(1);

    const formattedData = rows.map((row, index) => {
      const obj = {};
      headers.forEach((header, colIndex) => {
        obj[header] = row[colIndex];
      });
      obj.rowIndex = index + 2;
      return obj;
    });

    res.json(formattedData);
  } catch (error) {
    res.status(500).json({ status: 'error', message: error.message });
  }
});

// Edit-route: Ontvangt wijzigingen van de frontend en stuurt ze naar de Sheet
router.post('/edit', async (req, res) => {
  try {
    const payload = req.body;
    const rowIndex = payload._rowIndex;
    
    if (!rowIndex) {
      return res.status(400).json({ status: 'error', message: 'Geen _rowIndex meegegeven in de payload.' });
    }
    
    console.log(`Verzoek ontvangen om rij ${rowIndex} te updaten...`);
    const result = await updateArtistData(rowIndex, payload);
    
    res.json(result);
  } catch (error) {
    res.status(500).json({ status: 'error', message: error.message });
  }
});

// Batch-update voor Mailing Selectie (voorkomt Google Sheets 429 quota-fouten bij Alles selecteren)
router.post('/batch-mailing-selection', async (req, res) => {
  try {
    const { updates } = req.body;
    if (!Array.isArray(updates) || updates.length === 0) {
      return res.status(400).json({ status: 'error', message: 'Geen selectie-updates meegegeven.' });
    }

    console.log(`Batch mailing-selectie update voor ${updates.length} rijen...`);
    const result = await batchUpdateMailingSelection(updates);
    res.json(result);
  } catch (error) {
    res.status(500).json({ status: 'error', message: error.message });
  }
});

// Add-route: Nieuwe artiest toevoegen
router.post('/add', async (req, res) => {
  try {
    const payload = req.body;
    if (payload['Regio Den Haag'] === undefined || payload['Regio Den Haag'] === null || payload['Regio Den Haag'] === '') {
      payload['Regio Den Haag'] = true;
    }
    if (payload['Regio Internationaal'] === undefined || payload['Regio Internationaal'] === null || payload['Regio Internationaal'] === '') {
      payload['Regio Internationaal'] = false;
    }
    const result = await addArtistData(payload);
    res.json(result);
  } catch (error) {
    res.status(500).json({ status: 'error', message: error.message });
  }
});

// Delete-route: Artiest verwijderen
router.post('/delete', async (req, res) => {
  try {
    const payload = req.body;
    const rowIndex = payload._rowIndex;

    if (!rowIndex) {
      return res.status(400).json({ status: 'error', message: 'Geen _rowIndex meegegeven voor verwijdering.' });
    }

    console.log(`Verzoek ontvangen om rij ${rowIndex} te verwijderen.`);
    const result = await deleteArtistData(rowIndex);
    res.json(result);
  } catch (error) {
    res.status(500).json({ status: 'error', message: error.message });
  }
});

// Route om genders te analyseren via Gemini
router.post('/analyze-genders', async (req, res) => {
  try {
    const { artists } = req.body;
    if (!artists || !Array.isArray(artists) || artists.length === 0) {
      return res.status(400).json({ status: 'error', message: 'Geen artiesten meegegeven voor analyse.' });
    }

    const mappedArtists = artists.map(a => ({
      id: a.rowIndex,
      firstName: a.firstName,
      artistName: a.artistName
    }));

    const hasValidNames = mappedArtists.some(a => extractNameForGender(a));
    if (!hasValidNames) {
      return res.json({ status: 'success', message: 'Geen geldige namen gevonden om te analyseren.', updatedCount: 0 });
    }

    const classifications = await analyzeGenders(mappedArtists);

    const updates = classifications.map(c => ({
      rowIndex: parseInt(c.id, 10),
      gender: c.gender
    }));

    if (updates.length > 0) {
      await batchUpdateGenders(updates);
    }

    res.json({
      status: 'success',
      message: `${updates.length} genders succesvol bijgewerkt.`,
      updatedCount: updates.length,
      updates
    });

  } catch (error) {
    console.error('Fout bij /analyze-genders route:', error);
    res.status(500).json({ status: 'error', message: error.message });
  }
});

module.exports = router;