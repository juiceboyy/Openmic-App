const GEMINI_MODEL = 'gemini-4-hydrogen';
const VALID_GENDERS = ['Man', 'Vrouw', 'Non-binair'];
const UNKNOWN_GENDER_VALUES = new Set(['', '-', '?', 'onbekend']);

function isUnknownGenderValue(value) {
  if (value === undefined || value === null) return true;
  return UNKNOWN_GENDER_VALUES.has(String(value).trim().toLowerCase());
}

function extractNameForGender({ firstName, artistName } = {}) {
  const cleanFirst = firstName === undefined || firstName === null ? '' : String(firstName).trim();
  if (cleanFirst && cleanFirst !== '-') {
    return cleanFirst;
  }

  const cleanArtist = artistName === undefined || artistName === null ? '' : String(artistName).trim();
  if (cleanArtist && cleanArtist !== '-') {
    return cleanArtist;
  }

  return '';
}

function stripMarkdownFences(text) {
  const trimmed = text.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

async function analyzeGenders(contacts, { timeoutMs = 15000 } = {}) {
  if (!Array.isArray(contacts) || contacts.length === 0) {
    return [];
  }

  const namesList = contacts
    .map(c => ({
      id: c.id,
      name: extractNameForGender({ firstName: c.firstName, artistName: c.artistName })
    }))
    .filter(item => item.name);

  if (namesList.length === 0) {
    return [];
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is niet geconfigureerd op de server.');
  }

  const prompt = `Je bent een administratieve hulp die de voornamen van personen classificeert naar gender.
We hebben een lijst met namen gekregen. Geef voor elke naam aan of het gender 'Man', 'Vrouw', of 'Non-binair' is.
Als een naam unisex is, te weinig informatie heeft (bijvoorbeeld een afkorting zoals 'J.' of een bandnaam), of als je het niet zeker weet, geef dan null op.
Houd rekening met typisch Nederlandse en internationale voornamen.

Hier is de lijst met namen in JSON-formaat:
${JSON.stringify(namesList, null, 2)}

Geef de resultaten terug als een JSON-array van objecten, waarbij elk object exact de volgende structuur heeft:
{
  "id": <het ID dat in de invoer is meegegeven als id>,
  "gender": "Man" | "Vrouw" | "Non-binair" | null
}
Produceer ALLEEN de JSON array. Geen markdown code blocks.`;

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.0
        }
      })
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Gemini API fout (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!text) {
    throw new Error('Geen antwoord ontvangen van Gemini.');
  }

  let classifications;
  try {
    classifications = JSON.parse(stripMarkdownFences(text));
  } catch (e) {
    console.error('Kon Gemini response niet parsen als JSON:', text);
    throw new Error('Fout bij het parsen van het Gemini antwoord.');
  }

  if (!Array.isArray(classifications)) {
    throw new Error('Gemini antwoord is geen geldige array.');
  }

  return classifications
    .filter(c => c && c.id !== undefined && c.id !== null && VALID_GENDERS.includes(c.gender))
    .map(c => ({
      id: c.id,
      gender: c.gender
    }));
}

async function detectGenderForContact(contactData = {}, { timeoutMs = 6000 } = {}) {
  const existingGender = contactData['Gender'] !== undefined ? contactData['Gender'] : contactData.gender;
  if (!isUnknownGenderValue(existingGender)) {
    return null;
  }

  if (!process.env.GEMINI_API_KEY) {
    console.warn('[Gender] GEMINI_API_KEY ontbreekt; automatische gender-detectie wordt overgeslagen.');
    return null;
  }

  const firstName = contactData['Voornaam'] !== undefined ? contactData['Voornaam'] : contactData.firstName;
  const artistName = contactData['Artiestennaam'] !== undefined ? contactData['Artiestennaam'] : contactData.artistName;

  try {
    const results = await analyzeGenders([{ id: 1, firstName, artistName }], { timeoutMs });
    return results[0]?.gender || null;
  } catch (err) {
    console.warn('[Gender] Automatische gender-detectie mislukt:', err.message);
    return null;
  }
}

module.exports = {
  VALID_GENDERS,
  isUnknownGenderValue,
  extractNameForGender,
  analyzeGenders,
  detectGenderForContact
};
