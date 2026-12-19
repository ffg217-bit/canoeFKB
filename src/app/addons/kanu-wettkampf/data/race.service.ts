import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { CompetitionLibrary } from './competition-library';
import {
  AusgabeFeld,
  EinspruchArt,
  EinspruchAuswirkung,
  EinspruchGegenstand,
  GeraeteEinstellung,
  LEERER_STAND,
  RennenStand,
} from './race.model';

const SPEICHER_SCHLUESSEL = 'canoe.geraet';
const STANDARD_GERAET: GeraeteEinstellung = { name: 'Gerät', rolle: 'zeitnahme', torVon: 1, torBis: null };

function gespeichertesGeraet(): GeraeteEinstellung {
  try {
    const roh = localStorage.getItem(SPEICHER_SCHLUESSEL);
    if (roh) return { ...STANDARD_GERAET, ...(JSON.parse(roh) as Partial<GeraeteEinstellung>) };
  } catch {
    // Kein Zugriff auf den Speicher oder kaputter Eintrag: Standardwerte nehmen.
  }
  return { ...STANDARD_GERAET };
}

function fehlertext(antwort: HttpErrorResponse): string {
  const koerper: unknown = antwort.error;
  if (koerper && typeof koerper === 'object' && 'fehler' in koerper && typeof koerper.fehler === 'string') {
    return koerper.fehler;
  }
  return antwort.status === 0 ? 'Der Server ist nicht erreichbar.' : 'Die Aktion ist fehlgeschlagen.';
}

/**
 * Rennstand eines Wettkampfs (Zeiten, Strafen, Phasenstatus) mit Live-Aktualisierung.
 * Der Server meldet Änderungen per Server-Sent Events, danach wird der Stand neu geladen.
 * Mehrere Seiten dürfen denselben Wettkampf öffnen, die Verbindung wird gezählt.
 */
@Injectable({ providedIn: 'root' })
export class RaceService {
  private readonly http = inject(HttpClient);
  private readonly library = inject(CompetitionLibrary);

  readonly stand = signal<RennenStand>(LEERER_STAND);
  readonly verbunden = signal(false);
  readonly fehler = signal<string | null>(null);
  readonly versatzMs = signal(0);
  readonly geraet = signal<GeraeteEinstellung>(gespeichertesGeraet());

  private wettkampfId: string | null = null;
  private quelle: EventSource | null = null;
  private nutzer = 0;

  /** Aktuelle Zeit der Serveruhr in Millisekunden. */
  jetzt(): number {
    return Date.now() + this.versatzMs();
  }

  oeffnen(id: string): void {
    this.nutzer += 1;
    if (this.wettkampfId === id && this.quelle) return;

    this.trennen();
    this.wettkampfId = id;
    this.laden();

    const quelle = new EventSource(`/api/competitions/${id}/events`);
    quelle.onopen = () => {
      this.verbunden.set(true);
      this.laden();
    };
    quelle.onmessage = (nachricht: MessageEvent<string>) => {
      this.laden();
      try {
        const inhalt = JSON.parse(nachricht.data) as { typ?: string };
        // Das Wettkampf-Dokument hat sich geändert (zum Beispiel neue Startliste für das Finale).
        if (inhalt.typ === 'wettkampf') this.library.aktualisieren(id);
      } catch {
        // Nachrichten ohne gültigen Inhalt werden ignoriert.
      }
    };
    quelle.onerror = () => this.verbunden.set(false);
    this.quelle = quelle;
  }

  schliessen(): void {
    this.nutzer = Math.max(0, this.nutzer - 1);
    if (this.nutzer === 0) this.trennen();
  }

  private trennen(): void {
    this.quelle?.close();
    this.quelle = null;
    this.wettkampfId = null;
    this.verbunden.set(false);
    this.stand.set(LEERER_STAND);
  }

  laden(): void {
    const id = this.wettkampfId;
    if (!id) return;

    this.http.get<RennenStand>(`/api/competitions/${id}/race`).subscribe({
      next: (stand) => {
        if (this.wettkampfId !== id) return;
        this.versatzMs.set(stand.serverZeit - Date.now());
        this.stand.set(stand);
      },
      error: (antwort: HttpErrorResponse) => this.fehler.set(fehlertext(antwort)),
    });
  }

  geraetSpeichern(einstellung: GeraeteEinstellung): void {
    this.geraet.set(einstellung);
    try {
      localStorage.setItem(SPEICHER_SCHLUESSEL, JSON.stringify(einstellung));
    } catch {
      // Speichern nicht möglich (z. B. privates Fenster): gilt dann nur bis zum Neuladen.
    }
  }

  private senden(aktion: string, daten: Record<string, unknown>): void {
    const id = this.wettkampfId;
    if (!id) return;

    this.http
      .post(`/api/competitions/${id}/race/${aktion}`, { ...daten, device: this.geraet().name })
      .subscribe({
        next: () => {
          this.fehler.set(null);
          this.laden();
        },
        error: (antwort: HttpErrorResponse) => {
          this.fehler.set(fehlertext(antwort));
          this.laden();
        },
      });
  }

  start(phaseId: string, entryId: string): void {
    this.senden('start', { phaseId, entryId });
  }

  ziel(phaseId: string, entryId: string): void {
    this.senden('ziel', { phaseId, entryId });
  }

  zeit(phaseId: string, entryId: string, laufzeitMs: number | null): void {
    this.senden('zeit', { phaseId, entryId, laufzeitMs });
  }

  strafen(phaseId: string, entryId: string, werte: Record<string, number | null>): void {
    this.senden('strafe', { phaseId, entryId, werte });
  }

  kennzeichen(phaseId: string, entryId: string, irm: string | null, grund: string | null): void {
    this.senden('irm', { phaseId, entryId, irm, grund });
  }

  phaseStatus(phaseId: string, status: string, grund: string): void {
    this.senden('phase', { phaseId, status, grund });
  }

  verzoegerung(sekunden: number): void {
    this.senden('verzoegerung', { sekunden });
  }

  /** Löst einen Konflikt bei den Strafen, indem ein Wert festgelegt wird. */
  konfliktLoesen(phaseId: string, entryId: string, torNr: number, wert: number): void {
    this.senden('konflikt', { phaseId, entryId, torNr, wert });
  }

  ausgabe(verein: string, feld: AusgabeFeld, wert: boolean): void {
    this.senden('ausgabe', { verein, feld, wert });
  }

  /** Startliste eines Halbfinales oder Finales aus dem Ergebnis der Vorphase. Reihenfolge: erster Starter zuerst. */
  folgeliste(phaseId: string, eintraege: string[]): void {
    this.senden('folgeliste', { phaseId, eintraege });
  }

  kontrolle(
    phaseId: string,
    kontrolleur1: { name: string; landesverband: string },
    kontrolleur2: { name: string; landesverband: string },
  ): void {
    this.senden('kontrolle', { phaseId, kontrolleur1, kontrolleur2 });
  }

  offiziell(phaseId: string): void {
    this.senden('offiziell', { phaseId });
  }

  einspruch(daten: {
    phaseId: string;
    entryId: string | null;
    typ: EinspruchArt;
    gegenstand: EinspruchGegenstand;
    beschreibung: string;
    eingereichtVon: string;
  }): void {
    this.senden('einspruch', daten);
  }

  entscheidung(inquiryId: number, entscheidung: string, auswirkung: EinspruchAuswirkung, gebuehrCent: number | null): void {
    this.senden('entscheidung', { inquiryId, entscheidung, auswirkung, gebuehrCent });
  }
}
