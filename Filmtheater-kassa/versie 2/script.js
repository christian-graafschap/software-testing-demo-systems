/* =====================================================================
   Filmtheater De Lichtkrant — Kassa versie 2.0
   =====================================================================

   SPECIFICATIE (correct gedrag, zoals het hoort)
   ---------------------------------------------------------------------
   Tarieven per ticket:
     - Kind        : leeftijd < 12        -> € 6,00
     - Volwassene  : 12 t/m 64            -> € 11,00
     - Senior      : leeftijd >= 65       -> € 8,00   (NIEUW in v2)

   Kortingen:
     - Matineekorting: voorstelling start VÓÓR 17:00 (starttijd < 17)
       -> 20% korting op het ticketbedrag.                (NIEUW in v2)
     - Groepskorting : 5 of meer tickets (aantal >= 5)
       -> 10% korting op het ticketbedrag.

   Volgorde van kortingen (correct):
     ticketbedrag = tarief * aantal
     pas eerst matinee toe, dán groep, ná elkaar (multiplicatief):
       na matinee : bedrag * 0,80
       na groep   : bedrag * 0,90
     Een senior in een groep in de matinee krijgt dus ALLE van toepassing
     zijnde kortingen ná elkaar over het seniorentarief.

   REGRESSIE t.o.v. v1 (deze bugs zijn nu OPGELOST):
     - v1 Bug 1: kindertarief gold t/m 12 (<= 12). Nu correct < 12.
     - v1 Bug 2: groepskorting begon pas bij 6. Nu correct bij 5.

   ===================================================================== */


/* =====================================================================
   ⚠️  DOCENT — BUGOVERZICHT v2  (VERWIJDER DIT BLOK VOOR STUDENTEN)
   =====================================================================

   BUG A — Seniorengrens (grenswaarde, vindbaar met BVA)
     Plek    : tariefBepaling(), de seniorencheck.
     Fout    : `leeftijd > 65`  i.p.v.  `leeftijd >= 65`.
     Gevolg  : een 65-jarige krijgt het VOLWASSENtarief (€11) i.p.v.
               het seniorentarief (€8).
     Vinden  : BVA op de seniorengrens -> test 64 / 65 / 66.
               64 = volwassen (ok), 65 = MOET senior zijn (fout: €11),
               66 = senior (ok). De 65 valt om.

   BUG B — Matineegrens (grenswaarde, vindbaar met BVA)
     Plek    : prijsBerekening(), de matineecheck.
     Fout    : `starttijd <= 17`  i.p.v.  `starttijd < 17`.
     Gevolg  : een voorstelling om 17:00 krijgt ten onrechte de
               matineekorting (20%). Matinee hoort tot VÓÓR 17:00.
     Vinden  : BVA op de tijdgrens -> test 16 / 17 / 18.
               16 = matinee (ok), 17 = MAG GEEN matinee zijn
               (fout: krijgt korting), 18 = geen matinee (ok).

   BUG C — Senior + groep stapelen verkeerd (combinatie, NIET met BVA)
     Plek    : prijsBerekening(), kortingsblok.
     Fout    : als de bezoeker senior IS én een groep boekt, wordt de
               groepskorting niet toegepast (de tak vergeet de
               groepskorting voor senioren). Bij niet-senioren werkt
               groepskorting wél.
     Gevolg  : senior + 5 tickets mist de 10% groepskorting.
     Vinden  : NIET met BVA — geen enkele grens valt hier om. Alleen
               zichtbaar als je de COMBINATIE senior=WAAR én groep=WAAR
               test (MCC-vondst). Dit is de eerlijke kanttekening in
               les 5: grenswaardenanalyse vangt af-door-één-fouten,
               maar geen combinatiefouten.

   Verdeling voor les 5:
     - Theorie / voordoen : Bug A (seniorengrens 64/65/66).
     - Zelf aan de slag   : Bug B (matineegrens 16/17/18) -> eigen vondst.
     - Contrast / afsluiting: Bug C als bewijs dat BVA niet alles vangt.
   ===================================================================== */


// ---- Tarieven & constanten (correct) ----
const TARIEF_KIND = 6.0;
const TARIEF_VOLWASSEN = 11.0;
const TARIEF_SENIOR = 8.0;

const MATINEE_KORTING = 0.20;   // 20%
const GROEP_KORTING = 0.10;     // 10%
const GROEP_DREMPEL = 5;        // vanaf 5 tickets


// ---- Tarief per persoon bepalen ----
function tariefBepaling(leeftijd) {
    if (leeftijd < 12) {
        return TARIEF_KIND;
    }
    // BUG A: moet >= 65 zijn; nu valt de 65-jarige buiten senior.
    if (leeftijd > 65) {
        return TARIEF_SENIOR;
    }
    return TARIEF_VOLWASSEN;
}


// ---- Volledige prijsberekening ----
function prijsBerekening(leeftijd, aantal, starttijd) {
    const tarief = tariefBepaling(leeftijd);
    let bedrag = tarief * aantal;

    const isSenior = leeftijd >= 65;
    const isGroep = aantal >= GROEP_DREMPEL;
    // BUG B: moet < 17 zijn; nu krijgt 17:00 ook matineekorting.
    const isMatinee = starttijd <= 17;

    if (isMatinee) {
        bedrag = bedrag * (1 - MATINEE_KORTING);
    }

    // BUG C: groepskorting wordt voor senioren overgeslagen.
    if (isGroep) {
        if (!isSenior) {
            bedrag = bedrag * (1 - GROEP_KORTING);
        }
        // (correct zou zijn: groepskorting ALTIJD toepassen bij isGroep)
    }

    return {
        tarief: tarief,
        aantal: aantal,
        isMatinee: isMatinee,
        isGroep: isGroep,
        isSenior: isSenior,
        totaal: bedrag
    };
}


// ---- Categorie-label voor de bon ----
function categorieLabel(leeftijd) {
    if (leeftijd < 12) return 'Kindertarief';
    if (leeftijd >= 65) return 'Seniorentarief';
    return 'Volwassentarief';
}


// ---- UI-afhandeling ----
function toonResultaat() {
    const leeftijd = parseInt(document.getElementById('leeftijd').value, 10);
    const aantal = parseInt(document.getElementById('aantal').value, 10);
    const starttijd = parseInt(document.getElementById('starttijd').value, 10);
    const uit = document.getElementById('uitkomst');

    if (isNaN(leeftijd) || isNaN(aantal) || isNaN(starttijd)) {
        uit.innerHTML = '<p class="melding-fout">Vul leeftijd, aantal tickets en starttijd in.</p>';
        return;
    }

    const r = prijsBerekening(leeftijd, aantal, starttijd);
    const euro = (n) => '€ ' + n.toFixed(2).replace('.', ',');

    let regels = '';
    regels += `<div class="bon-regel"><span>${categorieLabel(leeftijd)} × ${aantal}</span><span class="bedrag">${euro(r.tarief * r.aantal)}</span></div>`;
    if (r.isMatinee) {
        regels += `<div class="bon-regel"><span>Matineekorting (20%)</span><span class="bedrag">toegepast</span></div>`;
    }
    if (r.isGroep) {
        regels += `<div class="bon-regel"><span>Groepskorting (10%)</span><span class="bedrag">${(!r.isSenior) ? 'toegepast' : '—'}</span></div>`;
    }
    regels += `<div class="bon-regel totaal"><span>Totaal</span><span class="bedrag">${euro(r.totaal)}</span></div>`;

    uit.innerHTML = `<div class="bon">${regels}</div>`;
}

document.getElementById('bereken').addEventListener('click', toonResultaat);
