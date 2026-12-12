import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Competition, LEERE_STRECKE } from './competition.model';

export * from './competition.model';

const VERZOEGERUNG_MS = 400;
const SERVER_FEHLER = 'Der Server ist nicht erreichbar. Änderungen werden nicht gespeichert. Starte alles mit "npm start".';

/**
 * Bibliothek aller Wettkämpfe.
 * Der Browser hält eine Kopie im Speicher (schnelle Anzeige), der Server speichert sie in SQLite.
 * Jede Änderung wird nach kurzer Pause an den Server geschickt (PUT /api/competitions/:id).
 */
@Injectable({ providedIn: 'root' })
export class CompetitionLibrary {
  private readonly http = inject(HttpClient);
  private readonly state = signal<Competition[]>([]);
  private readonly timer = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly laufend = new Set<string>();
  private readonly nochmal = new Set<string>();

  readonly all = this.state.asReadonly();
  readonly loading = signal(true);
  /** Meldung für den Nutzer, solange Laden oder Speichern fehlschlägt. */
  readonly error = signal<string | null>(null);

  constructor() {
    this.laden();
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', () => this.sofortSenden());
    }
  }

  laden(): void {
    this.loading.set(true);
    this.http.get<Competition[]>('/api/competitions').subscribe({
      next: (liste) => {
        this.state.set(liste);
        this.loading.set(false);
        this.error.set(null);
      },
      error: () => {
        this.loading.set(false);
        this.error.set(SERVER_FEHLER);
      },
    });
  }

  byStatus(status: Competition['status']): Competition[] {
    return this.state().filter((item) => item.status === status);
  }

  find(id: string | null): Competition | undefined {
    return this.state().find((item) => item.id === id);
  }

  create(): string {
    const id = `w${Date.now()}`;
    const today = new Date().toISOString().slice(0, 10);
    const neu: Competition = {
      id,
      titel: 'Neuer Wettkampf',
      ort: '',
      von: today,
      bis: today,
      regelprofil: null,
      strecke: { ...LEERE_STRECKE },
      klassen: { boote: [], alter: [] },
      meldungen: [],
      zeitplan: [],
      startlisten: null,
      status: 'entwurf',
    };
    this.state.update((list) => [...list, neu]);
    this.senden(id);
    return id;
  }

  update(id: string, patch: Partial<Omit<Competition, 'id'>>): void {
    if (!this.find(id)) return;
    this.state.update((list) => list.map((item) => (item.id === id ? { ...item, ...patch } : item)));
    this.planen(id);
  }

  private planen(id: string): void {
    const alt = this.timer.get(id);
    if (alt) clearTimeout(alt);
    this.timer.set(
      id,
      setTimeout(() => {
        this.timer.delete(id);
        this.senden(id);
      }, VERZOEGERUNG_MS),
    );
  }

  /** Sendet den aktuellen Stand. Läuft schon eine Anfrage, wird danach noch einmal gesendet. */
  private senden(id: string): void {
    const dokument = this.find(id);
    if (!dokument) return;

    if (this.laufend.has(id)) {
      this.nochmal.add(id);
      return;
    }

    this.laufend.add(id);
    this.http.put(`/api/competitions/${id}`, dokument).subscribe({
      next: () => {
        this.error.set(null);
        this.fertig(id);
      },
      error: () => {
        this.error.set(SERVER_FEHLER);
        this.fertig(id);
      },
    });
  }

  private fertig(id: string): void {
    this.laufend.delete(id);
    if (this.nochmal.delete(id)) {
      this.senden(id);
    }
  }

  /** Beim Schließen oder Neuladen der Seite noch wartende Änderungen sofort senden. */
  private sofortSenden(): void {
    for (const [id, wartend] of this.timer) {
      clearTimeout(wartend);
      const dokument = this.find(id);
      if (dokument) {
        void fetch(`/api/competitions/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(dokument),
          keepalive: true,
        });
      }
    }
    this.timer.clear();
  }
}
