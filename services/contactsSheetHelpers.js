const AUTO_CREATE_COLUMNS = new Set(['Geen foto/film (Ja/Nee)']);

// Vertaalt een kolom-index (0, 1, 2) naar een Google Sheets kolomletter (A, B, C, ..., AA, AB)
function indexToLetter(index) {
  let letter = '';
  let temp = index;
  while (temp >= 0) {
    letter = String.fromCharCode((temp % 26) + 65) + letter;
    temp = Math.floor(temp / 26) - 1;
  }
  return letter;
}

// Zorgt dat toegestane nieuwe kolommen automatisch worden toegevoegd (inclusief grid-uitbreiding)
async function ensureColumnsExist(sheetsClient, spreadsheetId, headers, keys) {
  const missing = keys.filter(key => AUTO_CREATE_COLUMNS.has(key) && !headers.includes(key));
  if (missing.length === 0) return;

  const requiredColumnCount = headers.length + missing.length;
  const metadata = await sheetsClient.spreadsheets.get({
    spreadsheetId,
    fields: 'sheets.properties(sheetId,title,gridProperties)'
  });

  const contactsSheet = (metadata.data.sheets || []).find(s => s.properties?.title === 'contacts');
  if (contactsSheet) {
    const currentColumnCount = contactsSheet.properties.gridProperties?.columnCount || 0;
    if (requiredColumnCount > currentColumnCount) {
      await sheetsClient.spreadsheets.batchUpdate({
        spreadsheetId,
        requestBody: {
          requests: [{
            appendDimension: {
              sheetId: contactsSheet.properties.sheetId,
              dimension: 'COLUMNS',
              length: requiredColumnCount - currentColumnCount
            }
          }]
        }
      });
    }
  }

  const startIndex = headers.length;
  const headerUpdates = missing.map((key, idx) => {
    const columnLetter = indexToLetter(startIndex + idx);
    headers.push(key);
    return {
      range: `contacts!${columnLetter}1`,
      values: [[key]]
    };
  });

  await sheetsClient.spreadsheets.values.batchUpdate({
    spreadsheetId,
    requestBody: {
      valueInputOption: 'USER_ENTERED',
      data: headerUpdates
    }
  });
}

module.exports = {
  AUTO_CREATE_COLUMNS,
  indexToLetter,
  ensureColumnsExist
};
