import { Component, computed, inject, input } from '@angular/core';
import { CompetitionLibrary, Strecke } from '../../data/competition-library';
import { validateStrecke } from '../strecke-rules';

@Component({
  selector: 'app-strecke-step',
  template: `
    <div class="row">
      <label>
        Anzahl Tore
        <input type="number" min="1" step="1" [value]="zeige(strecke()?.tore)" (input)="setze('tore', $event)" />
      </label>
      <label>
        davon Aufwärtstore
        <input
          type="number"
          min="0"
          step="1"
          [value]="zeige(strecke()?.aufwaerts)"
          (input)="setze('aufwaerts', $event)"
        />
      </label>
    </div>

    <div class="row">
      <label>
        Länge der Strecke (m)
        <input type="number" min="1" step="1" [value]="zeige(strecke()?.laenge)" (input)="setze('laenge', $event)" />
      </label>
      <label>
        Abstand letztes Tor zum Ziel (m)
        <input
          type="number"
          min="0"
          step="1"
          [value]="zeige(strecke()?.zielabstand)"
          (input)="setze('zielabstand', $event)"
        />
      </label>
    </div>

    @if (ergebnis().errors.length > 0) {
      <ul class="errors" role="alert">
        @for (error of ergebnis().errors; track error) {
          <li>{{ error }}</li>
        }
      </ul>
    }

    @if (ergebnis().hints.length > 0) {
      <div class="hints">
        <strong>Hinweise zum Regelprofil</strong>
        <ul>
          @for (hint of ergebnis().hints; track hint) {
            <li>{{ hint }}</li>
          }
        </ul>
        <p class="muted small">Hinweise sperren nichts. Gespeichert wird trotzdem.</p>
      </div>
    }

    <p class="muted small">Richtung je Tor und Sektoren folgen in einer späteren Version.</p>
  `,
  styles: `
    :host {
      display: grid;
      gap: 1rem;
    }
  `,
})
export class StreckeStep {
  readonly competitionId = input.required<string>();

  private readonly library = inject(CompetitionLibrary);

  protected readonly competition = computed(() => this.library.find(this.competitionId()));
  protected readonly strecke = computed(() => this.competition()?.strecke);
  protected readonly ergebnis = computed(() => validateStrecke(this.competition()));

  protected zeige(wert: number | null | undefined): string {
    return wert === null || wert === undefined ? '' : String(wert);
  }

  protected setze(feld: keyof Strecke, event: Event): void {
    const aktuell = this.strecke();
    if (!aktuell) return;

    const roh = (event.target as HTMLInputElement).value;
    const wert = roh === '' ? null : Number(roh);
    const neu: Strecke = { ...aktuell };
    neu[feld] = wert;
    this.library.update(this.competitionId(), { strecke: neu });
  }
}
