import { Component, computed, inject, input } from '@angular/core';
import { klassenListe } from '../../data/class-catalog';
import { CompetitionLibrary, PHASEN_ART_LABELS, Phase, PhasenArt, neueId } from '../../data/competition-library';
import { ZeitplanVariante, erzeugeZeitplanVorschlag, sortierePhasen, validateZeitplan } from '../zeitplan-rules';

type PhasenFeld = 'klasse' | 'name' | 'datum' | 'startzeit';

const ARTEN: readonly PhasenArt[] = ['lauf', 'hoffnungslauf', 'halbfinale', 'finale'];

@Component({
  selector: 'app-zeitplan-step',
  template: `
    <div class="inline-actions">
      <button type="button" class="btn-primary" [disabled]="!kannVorschlagen()" (click)="vorschlag('laeufe')">
        Vorschlag: zwei Läufe
      </button>
      <button type="button" class="btn-secondary" [disabled]="!kannVorschlagen()" (click)="vorschlag('finale')">
        Vorschlag: Vorlauf, Halbfinale, Finale
      </button>
      <button type="button" class="btn-secondary" [disabled]="!kannVorschlagen()" (click)="vorschlag('dm')">
        Vorschlag: Deutsche Meisterschaft
      </button>
      <button type="button" class="btn-secondary" [disabled]="klassen().length === 0" (click)="hinzufuegen()">
        Phase hinzufügen
      </button>
      <button type="button" class="btn-secondary" [disabled]="zeitplan().length < 2" (click)="sortieren()">
        Nach Zeit sortieren
      </button>
    </div>
    <p class="muted small">
      Der Vorschlag ersetzt die Liste, mit 60 s Startintervall und Meldungen aus dem vorigen Schritt. Läufe der Vorrunde
      werden zusammen gewertet (der beste zählt). Halbfinale und Finale bekommen ihre Startliste später im Rennbetrieb aus
      dem Ergebnis der Vorphase, die Qualifikanten sind die Zahl der Starter, die weiterkommen (beim Hoffnungslauf: wie viele
      von ihm ins Halbfinale kommen, beim Halbfinale mit Hoffnungslauf: wie viele direkt aus der Qualifikation). Der Vorschlag für die
      Deutsche Meisterschaft setzt die Zahlen der Tabelle in WR-KSL 3.4.3 nach der Zahl der Meldungen. Die Art einer Phase
      bitte nach dem Start des Wettkampfs nicht mehr ändern.
    </p>

    @if (zeitplan().length > 0) {
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Klasse</th>
              <th>Phase</th>
              <th>Art</th>
              <th>Qualifikanten</th>
              <th>Datum</th>
              <th>Start</th>
              <th>Intervall (s)</th>
              <th>Boote</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            @for (phase of zeitplan(); track phase.id) {
              <tr>
                <td>
                  <select (change)="aendern(phase.id, 'klasse', $event)">
                    @for (klasse of klassen(); track klasse.key) {
                      <option [value]="klasse.key" [selected]="klasse.key === phase.klasse">{{ klasse.label }}</option>
                    }
                  </select>
                </td>
                <td><input type="text" [value]="phase.name" (change)="aendern(phase.id, 'name', $event)" /></td>
                <td>
                  <select (change)="artAendern(phase.id, $event)">
                    @for (art of arten; track art) {
                      <option [value]="art" [selected]="art === phase.art">{{ artLabels[art] }}</option>
                    }
                  </select>
                </td>
                <td>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    [disabled]="phase.art === 'lauf'"
                    [value]="zeige(phase.qualifikanten)"
                    (change)="qualifikantenAendern(phase.id, $event)"
                  />
                </td>
                <td><input type="date" [value]="phase.datum" (change)="aendern(phase.id, 'datum', $event)" /></td>
                <td><input type="time" [value]="phase.startzeit" (change)="aendern(phase.id, 'startzeit', $event)" /></td>
                <td>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    [value]="zeige(phase.intervallS)"
                    (change)="intervallAendern(phase.id, $event)"
                  />
                </td>
                <td>{{ anzahl(phase.klasse) }}</td>
                <td><button type="button" class="btn-link" (click)="loeschen(phase.id)">Löschen</button></td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }

    @if (ergebnis().errors.length > 0) {
      <ul class="errors" role="alert">
        @for (error of ergebnis().errors; track error) {
          <li>{{ error }}</li>
        }
      </ul>
    }

    @if (ergebnis().hints.length > 0) {
      <div class="hints">
        <strong>Hinweise zum Zeitplan</strong>
        <ul>
          @for (hint of ergebnis().hints; track hint) {
            <li>{{ hint }}</li>
          }
        </ul>
        <p class="muted small">Hinweise sperren nichts.</p>
      </div>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 1rem;
    }
  `,
})
export class ZeitplanStep {
  readonly competitionId = input.required<string>();

  private readonly library = inject(CompetitionLibrary);

  protected readonly competition = computed(() => this.library.find(this.competitionId()));
  protected readonly zeitplan = computed(() => this.competition()?.zeitplan ?? []);
  protected readonly klassen = computed(() => {
    const wettkampf = this.competition();
    return wettkampf ? klassenListe(wettkampf.klassen) : [];
  });
  protected readonly kannVorschlagen = computed(() => (this.competition()?.meldungen.length ?? 0) > 0);
  protected readonly ergebnis = computed(() => validateZeitplan(this.competition()));

  protected readonly arten = ARTEN;
  protected readonly artLabels = PHASEN_ART_LABELS;

  protected zeige(wert: number | null): string {
    return wert === null ? '' : String(wert);
  }

  protected anzahl(klasse: string): number {
    return (this.competition()?.meldungen ?? []).filter((meldung) => meldung.klasse === klasse).length;
  }

  protected vorschlag(variante: ZeitplanVariante): void {
    const wettkampf = this.competition();
    if (!wettkampf) return;
    this.library.update(wettkampf.id, { zeitplan: erzeugeZeitplanVorschlag(wettkampf, variante) });
  }

  protected artAendern(id: string, event: Event): void {
    const wert = (event.target as HTMLSelectElement).value;
    const art: PhasenArt = ARTEN.find((eintrag) => eintrag === wert) ?? 'lauf';
    this.library.update(this.competitionId(), {
      zeitplan: this.zeitplan().map((phase) =>
        phase.id === id ? { ...phase, art, qualifikanten: art === 'lauf' ? null : (phase.qualifikanten ?? 12) } : phase,
      ),
    });
  }

  protected qualifikantenAendern(id: string, event: Event): void {
    const roh = (event.target as HTMLInputElement).value;
    const qualifikanten = roh === '' ? null : Number(roh);
    this.library.update(this.competitionId(), {
      zeitplan: this.zeitplan().map((phase) => (phase.id === id ? { ...phase, qualifikanten } : phase)),
    });
  }

  protected hinzufuegen(): void {
    const wettkampf = this.competition();
    const klasse = this.klassen()[0];
    if (!wettkampf || !klasse) return;

    const neu: Phase = {
      id: neueId('p'),
      klasse: klasse.key,
      name: 'Lauf 1',
      art: 'lauf',
      qualifikanten: null,
      datum: wettkampf.von,
      startzeit: '09:00',
      intervallS: 60,
    };
    this.library.update(wettkampf.id, { zeitplan: [...wettkampf.zeitplan, neu] });
  }

  protected sortieren(): void {
    this.library.update(this.competitionId(), { zeitplan: sortierePhasen(this.zeitplan()) });
  }

  protected loeschen(id: string): void {
    this.library.update(this.competitionId(), { zeitplan: this.zeitplan().filter((phase) => phase.id !== id) });
  }

  protected aendern(id: string, feld: PhasenFeld, event: Event): void {
    const wert = (event.target as HTMLInputElement | HTMLSelectElement).value;
    const setzen = (phase: Phase): Phase => {
      switch (feld) {
        case 'klasse':
          return { ...phase, klasse: wert };
        case 'name':
          return { ...phase, name: wert };
        case 'datum':
          return { ...phase, datum: wert };
        case 'startzeit':
          return { ...phase, startzeit: wert };
      }
    };
    this.library.update(this.competitionId(), {
      zeitplan: this.zeitplan().map((phase) => (phase.id === id ? setzen(phase) : phase)),
    });
  }

  protected intervallAendern(id: string, event: Event): void {
    const roh = (event.target as HTMLInputElement).value;
    const intervallS = roh === '' ? null : Number(roh);
    this.library.update(this.competitionId(), {
      zeitplan: this.zeitplan().map((phase) => (phase.id === id ? { ...phase, intervallS } : phase)),
    });
  }
}
