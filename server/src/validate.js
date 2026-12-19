export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const STATUS = new Set(['entwurf', 'geplant', 'aktiv', 'abgeschlossen']);
const STARTFOLGEN = new Set(['los', 'meldung']);
const ARTEN = new Set(['lauf', 'hoffnungslauf', 'halbfinale', 'finale']);
const MELDESTATUS = new Set(['gemeldet', 'nachgemeldet', 'abgemeldet']);
const RICHTUNGEN = new Set(['ab', 'auf']);

function pruefeMeldestatus(wert, pfad) {
  if (wert === undefined || wert === null) return 'gemeldet';
  const status = text(wert, pfad, { maximal: 20 });
  if (!MELDESTATUS.has(status)) throw new HttpError(400, `${pfad}: unbekannter Meldestatus`);
  return status;
}

function pruefeArt(wert, pfad) {
  if (wert === undefined || wert === null) return 'lauf';
  const art = text(wert, pfad, { maximal: 20 });
  if (!ARTEN.has(art)) throw new HttpError(400, `${pfad}: unbekannte Art`);
  return art;
}

function fehler(pfad, text) {
  return new HttpError(400, `${pfad}: ${text}`);
}

function objekt(wert, pfad) {
  if (wert === null || typeof wert !== 'object' || Array.isArray(wert)) {
    throw fehler(pfad, 'Objekt erwartet');
  }
  return wert;
}

function liste(wert, pfad, maximal = 20000) {
  if (!Array.isArray(wert)) throw fehler(pfad, 'Liste erwartet');
  if (wert.length > maximal) throw fehler(pfad, 'Liste zu lang');
  return wert;
}

function text(wert, pfad, { maximal = 1000, nichtLeer = false } = {}) {
  if (typeof wert !== 'string') throw fehler(pfad, 'Text erwartet');
  if (wert.length > maximal) throw fehler(pfad, 'Text zu lang');
  if (nichtLeer && wert.trim() === '') throw fehler(pfad, 'darf nicht leer sein');
  return wert;
}

function zahl(wert, pfad) {
  if (typeof wert !== 'number' || !Number.isFinite(wert)) throw fehler(pfad, 'Zahl erwartet');
  return wert;
}

function zahlOderNull(wert, pfad) {
  return wert === null || wert === undefined ? null : zahl(wert, pfad);
}

function eindeutig(eintraege, pfad) {
  const gesehen = new Set();
  for (const eintrag of eintraege) {
    if (gesehen.has(eintrag.id)) throw fehler(pfad, `ID "${eintrag.id}" kommt doppelt vor`);
    gesehen.add(eintrag.id);
  }
}

function pruefeStartlisten(wert) {
  const s = objekt(wert, 'startlisten');
  const strategie = text(s.strategie, 'startlisten.strategie');
  if (!STARTFOLGEN.has(strategie)) throw fehler('startlisten.strategie', 'unbekannte Startfolge');

  return {
    strategie,
    seed: zahl(s.seed, 'startlisten.seed'),
    erzeugtAm: text(s.erzeugtAm, 'startlisten.erzeugtAm', { maximal: 50 }),
    signatur: text(s.signatur, 'startlisten.signatur', { maximal: 2_000_000 }),
    listen: liste(s.listen, 'startlisten.listen').map((eintrag, i) => {
      const l = objekt(eintrag, `startlisten.listen[${i}]`);
      return {
        phaseId: text(l.phaseId, `startlisten.listen[${i}].phaseId`, { maximal: 100 }),
        eintraege: liste(l.eintraege, `startlisten.listen[${i}].eintraege`).map((position, j) => {
          const p = objekt(position, `startlisten.listen[${i}].eintraege[${j}]`);
          return {
            meldungId: text(p.meldungId, 'meldungId', { maximal: 100 }),
            startnr: zahl(p.startnr, 'startnr'),
            position: zahl(p.position, 'position'),
          };
        }),
      };
    }),
  };
}

/** Prüft das vom Browser gesendete Dokument und gibt eine bereinigte Kopie zurück. */
export function pruefeDokument(body, id) {
  const d = objekt(body, 'Dokument');
  const status = text(d.status, 'status', { maximal: 20 });
  if (!STATUS.has(status)) throw fehler('status', 'unbekannter Status');

  const strecke = objekt(d.strecke, 'strecke');
  const klassen = objekt(d.klassen, 'klassen');

  const meldungen = liste(d.meldungen, 'meldungen').map((eintrag, i) => {
    const m = objekt(eintrag, `meldungen[${i}]`);
    return {
      id: text(m.id, `meldungen[${i}].id`, { maximal: 100, nichtLeer: true }),
      name: text(m.name, `meldungen[${i}].name`, { maximal: 200 }),
      vorname: text(m.vorname, `meldungen[${i}].vorname`, { maximal: 200 }),
      verein: text(m.verein, `meldungen[${i}].verein`, { maximal: 200 }),
      geburtsjahr: zahl(m.geburtsjahr, `meldungen[${i}].geburtsjahr`),
      klasse: text(m.klasse, `meldungen[${i}].klasse`, { maximal: 100 }),
      status: pruefeMeldestatus(m.status, `meldungen[${i}].status`),
    };
  });
  eindeutig(meldungen, 'meldungen');

  const zeitplan = liste(d.zeitplan, 'zeitplan').map((eintrag, i) => {
    const p = objekt(eintrag, `zeitplan[${i}]`);
    return {
      id: text(p.id, `zeitplan[${i}].id`, { maximal: 100, nichtLeer: true }),
      klasse: text(p.klasse, `zeitplan[${i}].klasse`, { maximal: 100 }),
      name: text(p.name, `zeitplan[${i}].name`, { maximal: 200 }),
      datum: text(p.datum, `zeitplan[${i}].datum`, { maximal: 10 }),
      startzeit: text(p.startzeit, `zeitplan[${i}].startzeit`, { maximal: 10 }),
      intervallS: zahlOderNull(p.intervallS, `zeitplan[${i}].intervallS`),
      art: pruefeArt(p.art, `zeitplan[${i}].art`),
      qualifikanten: zahlOderNull(p.qualifikanten, `zeitplan[${i}].qualifikanten`),
    };
  });
  eindeutig(zeitplan, 'zeitplan');

  return {
    id,
    titel: text(d.titel, 'titel', { maximal: 300 }),
    ort: text(d.ort, 'ort', { maximal: 300 }),
    von: text(d.von, 'von', { maximal: 10 }),
    bis: text(d.bis, 'bis', { maximal: 10 }),
    regelprofil:
      d.regelprofil === null || d.regelprofil === undefined
        ? null
        : text(d.regelprofil, 'regelprofil', { maximal: 100 }),
    status,
    meldeschluss: d.meldeschluss === null || d.meldeschluss === undefined ? '' : text(d.meldeschluss, 'meldeschluss', { maximal: 10 }),
    strecke: {
      tore: zahlOderNull(strecke.tore, 'strecke.tore'),
      aufwaerts: zahlOderNull(strecke.aufwaerts, 'strecke.aufwaerts'),
      laenge: zahlOderNull(strecke.laenge, 'strecke.laenge'),
      zielabstand: zahlOderNull(strecke.zielabstand, 'strecke.zielabstand'),
      richtungen: (strecke.richtungen === undefined || strecke.richtungen === null ? [] : liste(strecke.richtungen, 'strecke.richtungen', 200)).map((v, i) => {
        const richtung = text(v, `strecke.richtungen[${i}]`, { maximal: 10 });
        if (!RICHTUNGEN.has(richtung)) throw fehler(`strecke.richtungen[${i}]`, 'ab oder auf erwartet');
        return richtung;
      }),
      sektoren: [
        ...new Set(
          (strecke.sektoren === undefined || strecke.sektoren === null ? [] : liste(strecke.sektoren, 'strecke.sektoren', 200)).map((v, i) =>
            ganzzahl(v, `strecke.sektoren[${i}]`, 1, 200),
          ),
        ),
      ].sort((a, b) => a - b),
    },
    klassen: {
      boote: liste(klassen.boote, 'klassen.boote', 200).map((v, i) => text(v, `klassen.boote[${i}]`, { maximal: 50 })),
      alter: liste(klassen.alter, 'klassen.alter', 200).map((v, i) => text(v, `klassen.alter[${i}]`, { maximal: 50 })),
    },
    meldungen,
    zeitplan,
    startlisten: d.startlisten === null || d.startlisten === undefined ? null : pruefeStartlisten(d.startlisten),
  };
}

/** Wettkampf-IDs werden Teil des Dateinamens, daher nur harmlose Zeichen. */
export function pruefeId(id) {
  if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) {
    throw new HttpError(400, 'Ungültige Wettkampf-ID');
  }
  return id;
}

const IRM = new Set(['DNS', 'DNF', 'DSQ', 'DQB']);
// Über die Aktion "phase" sind nur diese Wechsel möglich. Kontrolliert und offiziell haben eigene Aktionen.
const PHASEN_STATUS = new Set(['geplant', 'laeuft', 'vorlaeufig']);
const EINSPRUCH_ARTEN = new Set(['einspruch', 'protest', 'berufung']);
const GEGENSTAENDE = new Set(['wertung', 'fahrzeit', 'nachstart', 'sonstiges']);
const AUSWIRKUNGEN = new Set(['keine', 'wertung_geaendert', 'nachstart']);
const STRAFWERTE = new Set([0, 2, 50]);

function ganzzahl(wert, pfad, minimal, maximal) {
  if (!Number.isInteger(wert) || wert < minimal || wert > maximal) {
    throw fehler(pfad, `ganze Zahl zwischen ${minimal} und ${maximal} erwartet`);
  }
  return wert;
}

/** Prüft die Anfrage einer Rennbetriebs-Aktion. */
export function pruefeAktion(typ, body) {
  const b = objekt(body, 'Anfrage');
  const geraet = b.device === undefined || b.device === null ? 'unbekannt' : text(b.device, 'device', { maximal: 60 });
  const stern = { device: geraet };
  const starter = () => ({
    phaseId: text(b.phaseId, 'phaseId', { maximal: 100, nichtLeer: true }),
    entryId: text(b.entryId, 'entryId', { maximal: 100, nichtLeer: true }),
  });

  switch (typ) {
    case 'start':
    case 'ziel':
      return { ...stern, ...starter() };

    case 'zeit':
      return {
        ...stern,
        ...starter(),
        laufzeitMs: b.laufzeitMs === null || b.laufzeitMs === undefined ? null : ganzzahl(b.laufzeitMs, 'laufzeitMs', 0, 3_600_000),
      };

    case 'strafe': {
      const roh = objekt(b.werte, 'werte');
      const werte = {};
      for (const [tor, wert] of Object.entries(roh)) {
        if (!/^\d{1,3}$/.test(tor) || Number(tor) < 1) throw fehler('werte', `ungültige Tornummer "${tor}"`);
        if (wert !== null && !STRAFWERTE.has(wert)) throw fehler('werte', 'erlaubt sind 0, 2, 50 oder null');
        werte[tor] = wert;
      }
      if (Object.keys(werte).length === 0) throw fehler('werte', 'mindestens ein Tor erwartet');
      return { ...stern, ...starter(), werte };
    }

    case 'irm': {
      const irm = b.irm === null || b.irm === undefined ? null : text(b.irm, 'irm', { maximal: 10 });
      if (irm !== null && !IRM.has(irm)) throw fehler('irm', 'unbekanntes Kennzeichen');
      const grund = b.grund === null || b.grund === undefined ? null : text(b.grund, 'grund', { maximal: 300 });
      return { ...stern, ...starter(), irm, grund };
    }

    case 'phase': {
      const status = text(b.status, 'status', { maximal: 20 });
      if (!PHASEN_STATUS.has(status)) throw fehler('status', 'unbekannter Status');
      return {
        ...stern,
        phaseId: text(b.phaseId, 'phaseId', { maximal: 100, nichtLeer: true }),
        status,
        grund: b.grund === null || b.grund === undefined ? '' : text(b.grund, 'grund', { maximal: 300 }),
      };
    }

    case 'verzoegerung':
      return { ...stern, sekunden: ganzzahl(b.sekunden, 'sekunden', -600, 7200) };

    case 'kontrolle': {
      const person = (wert, pfad) => {
        const o = objekt(wert, pfad);
        return {
          name: text(o.name, `${pfad}.name`, { maximal: 100, nichtLeer: true }).trim(),
          landesverband:
            o.landesverband === null || o.landesverband === undefined
              ? ''
              : text(o.landesverband, `${pfad}.landesverband`, { maximal: 100 }).trim(),
        };
      };
      return {
        ...stern,
        phaseId: text(b.phaseId, 'phaseId', { maximal: 100, nichtLeer: true }),
        kontrolleur1: person(b.kontrolleur1, 'kontrolleur1'),
        kontrolleur2: person(b.kontrolleur2, 'kontrolleur2'),
      };
    }

    case 'folgeliste': {
      const roh = liste(b.eintraege, 'eintraege', 1000).map((v, i) => text(v, `eintraege[${i}]`, { maximal: 100, nichtLeer: true }));
      if (roh.length === 0) throw fehler('eintraege', 'mindestens ein Starter erwartet');
      if (new Set(roh).size !== roh.length) throw fehler('eintraege', 'ein Starter kommt doppelt vor');
      return { ...stern, phaseId: text(b.phaseId, 'phaseId', { maximal: 100, nichtLeer: true }), eintraege: roh };
    }

    case 'konflikt': {
      const wert = b.wert;
      if (!STRAFWERTE.has(wert)) throw fehler('wert', 'erlaubt sind 0, 2 oder 50');
      return { ...stern, ...starter(), torNr: ganzzahl(b.torNr, 'torNr', 1, 200), wert };
    }

    case 'ausgabe': {
      const feld = text(b.feld, 'feld', { maximal: 20 });
      if (!['pass_da', 'bezahlt', 'pfand', 'zurueck'].includes(feld)) throw fehler('feld', 'unbekanntes Feld');
      if (typeof b.wert !== 'boolean') throw fehler('wert', 'ja oder nein erwartet');
      return { ...stern, verein: text(b.verein, 'verein', { maximal: 200, nichtLeer: true }), feld, wert: b.wert };
    }

    case 'offiziell':
      return { ...stern, phaseId: text(b.phaseId, 'phaseId', { maximal: 100, nichtLeer: true }) };

    case 'einspruch': {
      const art = text(b.typ, 'typ', { maximal: 20 });
      const gegenstand = text(b.gegenstand, 'gegenstand', { maximal: 20 });
      if (!EINSPRUCH_ARTEN.has(art)) throw fehler('typ', 'unbekannte Art');
      if (!GEGENSTAENDE.has(gegenstand)) throw fehler('gegenstand', 'unbekannter Gegenstand');
      return {
        ...stern,
        phaseId: text(b.phaseId, 'phaseId', { maximal: 100, nichtLeer: true }),
        entryId: b.entryId === null || b.entryId === undefined || b.entryId === '' ? null : text(b.entryId, 'entryId', { maximal: 100 }),
        typ: art,
        gegenstand,
        beschreibung: text(b.beschreibung, 'beschreibung', { maximal: 1000, nichtLeer: true }).trim(),
        eingereichtVon: b.eingereichtVon === null || b.eingereichtVon === undefined ? '' : text(b.eingereichtVon, 'eingereichtVon', { maximal: 100 }).trim(),
      };
    }

    case 'entscheidung': {
      const auswirkung = text(b.auswirkung, 'auswirkung', { maximal: 30 });
      if (!AUSWIRKUNGEN.has(auswirkung)) throw fehler('auswirkung', 'unbekannte Auswirkung');
      return {
        ...stern,
        inquiryId: ganzzahl(b.inquiryId, 'inquiryId', 1, 2_000_000_000),
        entscheidung: text(b.entscheidung, 'entscheidung', { maximal: 1000, nichtLeer: true }).trim(),
        auswirkung,
        gebuehrCent: b.gebuehrCent === null || b.gebuehrCent === undefined ? null : ganzzahl(b.gebuehrCent, 'gebuehrCent', 0, 1_000_000),
      };
    }

    default:
      throw new HttpError(404, 'Unbekannte Aktion');
  }
}
