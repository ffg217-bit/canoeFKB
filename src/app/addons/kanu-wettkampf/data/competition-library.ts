import { Injectable, signal } from '@angular/core';
import { Competition, LEERE_STRECKE } from './competition.model';

export * from './competition.model';

function leer(): Pick<Competition, 'klassen' | 'meldungen' | 'zeitplan' | 'startlisten'> {
  return { klassen: { boote: [], alter: [] }, meldungen: [], zeitplan: [], startlisten: null };
}

/**
 * Bibliothek aller Wettkämpfe.
 * Prototyp: die Daten liegen nur im Speicher und sind nach einem Neuladen weg.
 * Später ersetzt eine Server-Schnittstelle diesen Dienst (eine SQLite-Datei je Wettkampf).
 */
@Injectable({ providedIn: 'root' })
export class CompetitionLibrary {
  private readonly state = signal<Competition[]>([
    {
      id: 'w1',
      titel: 'Beispiel: Vereinsrennen',
      ort: 'Beispielort',
      von: '2026-12-12',
      bis: '2026-12-12',
      regelprofil: 'dkv-allgemein',
      strecke: { tore: 20, aufwaerts: 6, laenge: 250, zielabstand: 15 },
      ...leer(),
      status: 'aktiv',
    },
    {
      id: 'w2',
      titel: 'Beispiel: Frühjahrs-Cup',
      ort: 'Beispielort',
      von: '2026-04-18',
      bis: '2026-04-19',
      regelprofil: 'dkv-veranstaltung',
      strecke: { tore: 22, aufwaerts: 8, laenge: 280, zielabstand: 12 },
      ...leer(),
      status: 'abgeschlossen',
    },
    {
      id: 'w3',
      titel: 'Beispiel: Gruppenmeisterschaft',
      ort: 'Beispielort',
      von: '2027-05-08',
      bis: '2027-05-09',
      regelprofil: 'dkv-veranstaltung',
      strecke: { tore: 20, aufwaerts: 6, laenge: 250, zielabstand: 15 },
      ...leer(),
      status: 'geplant',
    },
  ]);

  readonly all = this.state.asReadonly();

  byStatus(status: Competition['status']): Competition[] {
    return this.state().filter((item) => item.status === status);
  }

  find(id: string | null): Competition | undefined {
    return this.state().find((item) => item.id === id);
  }

  create(): string {
    const id = `w${Date.now()}`;
    const today = new Date().toISOString().slice(0, 10);
    this.state.update((list) => [
      ...list,
      {
        id,
        titel: 'Neuer Wettkampf',
        ort: '',
        von: today,
        bis: today,
        regelprofil: null,
        strecke: { ...LEERE_STRECKE },
        ...leer(),
        status: 'entwurf',
      },
    ]);
    return id;
  }

  update(id: string, patch: Partial<Omit<Competition, 'id'>>): void {
    this.state.update((list) => list.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }
}
