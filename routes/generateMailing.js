const express = require('express');
const router = express.Router();

const GEMINI_MODEL = 'gemini-4-hydrogen';
const VASTE_GROET = `\n\nHartelijke groet,\n\nGijs en Ro\n\nHaagse Open Mic\nElke 2e dinsdag van de maand\nvan 20:30 tot 23:00 uur\nIG: @HaagseOpenMic`;

// Vaste gegevens voor de uitnodiging
const MOLLIE_LOGO_LINK = process.env.MOLLIE_LOGO_LINK || 'https://pay.mollie.com/haagse-open-mic-logo';

function stripMarkdownFences(text) {
    const trimmed = String(text || '').trim();
    const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
    return match ? match[1].trim() : trimmed;
}

function stripExistingSignOff(text) {
    return String(text || '')
        .replace(/\n*Hartelijke groet,\s*\n+Gijs en Ro[\s\S]*$/i, '')
        .trim();
}

router.post('/', async (req, res) => {
    const { eventDate, extraInput, type = 'artist' } = req.body;

    if (!eventDate) {
        return res.status(400).json({ status: 'error', message: 'eventDate is verplicht.' });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        return res.status(500).json({ status: 'error', message: 'GEMINI_API_KEY is niet geconfigureerd op de server.' });
    }

    const cleanedExtraInput = stripExistingSignOff(extraInput);
    const extraBlock = cleanedExtraInput !== ''
        ? `INVOER / EXTRA MEDEDELING VAN DE ORGANISATIE (HOOGSTE PRIORITEIT):
"${cleanedExtraInput}"

Verwerkingsregels voor deze invoer:
- Deze invoer gaat ALTIJD voor de standaardgegevens hieronder.
- Als de organisatie afwijkende gegevens opgeeft (zoals een specifieke ruimte/locatie zoals "de brasserie" in Amare, andere tijden, een andere datum of extra aankondigingen), VERVANG de conflicterende standaardgegevens dan volledig.
- Herhaal of contrasteer oude, vervangen standaardgegevens NIET (schrijf dus geen zinnen als "wijken we af van het standaardschema" en zet geen tegenstrijdige tijden naast elkaar), tenzij de organisatie daar expliciet om vraagt.
- Herschrijf ruwe notities en steekwoorden tot vloeiende, natuurlijke Nederlandse zinnen. Plak de notities niet letterlijk over.
`
        : '';

    const outputInstructions = `Belangrijke opmaakregels:
- Begin de e-mailtekst NIET met een aanhef zoals "Hoi [naam]," of "Beste,", want die wordt automatisch voor de tekst geplaatst.
- Sluit de e-mailtekst NIET af met een groet (zoals 'Groet', 'Tot dan', namen of een handtekening). Stop direct na de laatste inhoudelijke zin. De groet wordt er later door het systeem automatisch achter geplakt.
- Gebruik GEEN em-dashes (het lange liggende streepje) en GEEN decoratieve emoji's.

Geef ALLEEN geldig JSON terug zonder markdown code blocks, in exact dit formaat:
{
  "subject": "een pakkende, korte onderwerpregel die aansluit op de volledige inhoud (inclusief eventuele extra mededelingen)",
  "body": "de volledige e-mailtekst met alinea's gescheiden door \\n\\n"
}`;

    let prompt;

    if (type === 'public') {
        prompt = `Schrijf een uitnodigings-e-mail in het Nederlands voor het publiek voor de Haagse Open Mic avond op ${eventDate}.

Standaardgegevens (gebruik deze tenzij de organisatie hieronder afwijkende gegevens opgeeft):
- Locatie: Amare, Spuiplein 150 in Den Haag (noem dit adres uitnodigend in de tekst; als de organisatie een specifieke ruimte noemt zoals de brasserie, combineer dat natuurlijk met Amare)
- Tijd: van 20:30 tot 23:00 uur (aanvang 20:30 uur)
- Wat te verwachten: Een ontdekkingsreis door de lokale muziekscene. Van intieme singer-songwriters tot beats en spoken word. Alleen eigen, origineel werk.
- Sfeer: Een warme, intieme huiskamersetting midden in de stad.
- Merchandise: Je kunt een opstrijklogo van Haagse Open Mic kopen. Neem een eigen shirt mee, betalen kan gewoon ter plekke.

${extraBlock}Schrijfstijl: uitnodigend, warm en enthousiast, maar nuchter en to-the-point. Gebruik GEEN overdreven bloemrijk taalgebruik, clichés, of onnodige bijvoeglijke naamwoorden. Geen formele toon, gewoon heldere en vlotte spreektaal.

Instructie voor de output:
Schrijf een unieke en frisse tekst voor de editie op ${eventDate}.

${outputInstructions}`;
    } else {
        prompt = `Schrijf een uitnodigings-e-mail in het Nederlands voor artiesten voor de Haagse Open Mic avond op ${eventDate}.

Standaardgegevens (gebruik deze tenzij de organisatie hieronder afwijkende gegevens opgeeft):
- Locatie: Amare, Den Haag (als de organisatie een specifieke ruimte noemt zoals de brasserie, verwerk dat direct als locatie)
- Inschrijven / soundcheck: vanaf 20:00 uur
- Show: van 20:30 tot 23:00 uur (aanvang 20:30 uur)
- Regels: alleen eigen werk (geen covers), max 3 liedjes of 4 gedichten, max 10 minuten optreden
- Merchandise: artiesten kunnen een opstrijklogo van Haagse Open Mic kopen. Neem een eigen shirt mee, betalen kan gewoon ter plekke.

${extraBlock}Schrijfstijl: enthousiast, muzikaal en persoonlijk, maar hou het nuchter en to-the-point. Gebruik GEEN overdreven bloemrijk taalgebruik, clichés, of onnodige bijvoeglijke naamwoorden. Geen formele toon, gewoon heldere en vlotte spreektaal.

--- VOORBEELD VAN STIJL EN OPBOUW ---
Onderwerp: Zet je gitaar alvast klaar: Open Mic op [Datum]!

De tweede dinsdag van de maand komt er alweer aan, en dat betekent dat het tijd is om de stof van je lyrics sheets te blazen en je gitaar te stemmen. We transformeren de vertrouwde omgeving van Amare weer in onze eigen muzikale huiskamer.

Locatie: Amare Den Haag, Spuiplein 150.
Inschrijving: Vanaf 20:00 uur (wees op tijd: we hebben beperkte ruimte).
Show: Van 20:30 tot 23:00 uur.
Regels: Alleen eigen werk, max 3 liedjes / 4 gedichten, max 10 minuten. Muzikanten, producers, spoken word artiesten: iedereen is welkom. Neem gerust je eigen backingtrack of een extra muzikant mee.

NIEUW: Draag de Club met trots!
We kregen vaak de vraag naar merchandise, en we hebben iets vets bedacht. We hebben nu officieel onze eigen merchandise! Geen standaard stapels shirts, maar een duurzame en persoonlijke optie: je kunt nu je eigen shirt laten bedrukken met ons logo. Breng je favoriete (vintage) shirt mee naar de club, en laat zien dat je onderdeel bent van de tofste songwriter-community van Den Haag.
LET OP: neem je eigen shirt mee, je scoort je opstrijklogo gewoon ter plekke bij ons!
--- EINDE VOORBEELD ---

Instructie voor de output:
Gebruik bovenstaand voorbeeld als inspiratie voor de sfeer, maar zorg dat de tekst uniek en fris aanvoelt voor de editie op ${eventDate}.

${outputInstructions}`;
    }

    try {
        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: {
                        responseMimeType: 'application/json',
                        temperature: 0.4
                    }
                })
            }
        );

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Gemini API fout (${response.status}): ${errorText}`);
        }

        const data = await response.json();
        const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;

        if (!rawText) throw new Error('Geen tekst ontvangen van Gemini.');

        let parsed;
        try {
            parsed = JSON.parse(stripMarkdownFences(rawText));
        } catch (parseError) {
            console.error('Kon Gemini JSON niet parsen:', rawText);
            throw new Error('Ongeldig JSON-antwoord ontvangen van Gemini.');
        }

        if (!parsed || typeof parsed.body !== 'string' || parsed.body.trim() === '') {
            throw new Error('Geen geldige e-mailtekst ontvangen van Gemini.');
        }

        const subject = typeof parsed.subject === 'string' ? parsed.subject.trim() : '';
        const cleanBody = stripExistingSignOff(parsed.body);
        const body = cleanBody + VASTE_GROET;

        res.json({ status: 'success', subject, body });
    } catch (error) {
        console.error('Fout bij Gemini API aanroep:', error);
        res.status(500).json({ status: 'error', message: error.message });
    }
});

module.exports = router;
