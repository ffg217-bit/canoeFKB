import { Injectable, signal } from '@angular/core';

export type CompetitionStatus = 'entwurf' | 'geplant' | 'aktiv' | 'abgeschlossen';

export interface Competition {
  id: string;
  titel: string;
  ort: string;
  /** Datum im Format JJJJ-MM-TT. */
  von: string;
  status: CompetitionStatus;
}

export const STATUS_LABELS: Record<CompetitionStatus, string> = {
  entwurf: 'Entwurf',
  geplant: 'Geplant',
  aktiv: 'Aktiv',
  abgeschlossen: 'Abgeschlossen',
};

/**
 * Bibliothek aller Wettkämpfe.
 * Prototyp: die Daten liegen nur im Speicher und sind nach einem Neuladen weg.
 * Später ersetzt eine Server-Schnittstelle diesen Dienst (eine SQLite-Datei je Wettkampf).
 */
@Injectable({ providedIn: 'root' })
export class CompetitionLibrary {
  private readonly state = signal<Competition[]>([
    { id: 'w1', titel: 'Beispiel: Vereinsrennen', ort: 'Beispielort', von: '2026-12-12', status: 'aktiv' },
    { id: 'w2', titel: 'Beispiel: Frühjahrs-Cup', ort: 'Beispielort', von: '2026-04-18', status: 'abgeschlossen' },
    { id: 'w3', titel: 'Beispiel: Gruppenmeisterschaft', ort: 'Beispielort', von: '2027-05-08', status: 'geplant' },
  ]);

  readonly all = this.state.asReadonly();

  byStatus(status: CompetitionStatus): Competition[] {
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
      { id, titel: 'Neuer Wettkampf', ort: '', von: today, status: 'entwurf' },
    ]);
    return id;
  }

  update(id: string, patch: Partial<Omit<Competition, 'id'>>): void {
    this.state.update((list) => list.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }
}
