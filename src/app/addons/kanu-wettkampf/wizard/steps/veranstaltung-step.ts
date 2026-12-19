import { Component, computed, inject, input } from '@angular/core';
import { CompetitionLibrary } from '../../data/competition-library';
import { RULESETS } from '../../data/rulesets';
import { standardMeldeschluss } from '../meldeschluss';
import { validateVeranstaltung } from '../veranstaltung-validation';

@Component({
  selector: 'app-veranstaltung-step',
  template: `
    <label>
      Titel
      <input type="text" [value]="competition()?.titel ?? ''" (input)="setTitel($event)" />
    </label>

    <label>
      Ort
      <input type="text" [value]="competition()?.ort ?? ''" (input)="setOrt($event)" />
    </label>

    <div class="row">
      <label>
        Von
        <input type="date" [value]="competition()?.von ?? ''" (input)="setVon($event)" />
      </label>
      <label>
        Bis
        <input type="date" [value]="competition()?.bis ?? ''" (input)="setBis($event)" />
      </label>
    </div>

    <div class="row">
      <label>
        Meldeschluss
        <input type="date" [value]="competition()?.meldeschluss ?? ''" (input)="setMeldeschluss($event)" />
        <span class="muted small">Meldungen danach gelten als Nachmeldung ohne Anspruch auf einen leistungsgerechten Startplatz.</span>
      </label>
      <div class="inline-actions ausrichten">
        <button type="button" class="btn-secondary" (click)="meldeschlussVorschlag()">
          Vorschlag: vierter Montag vor der Veranstaltung
        </button>
      </div>
    </div>

    <label>
      Regelprofil
      <select (change)="setRegelprofil($event)">
        <option value="" [selected]="!competition()?.regelprofil">Bitte wählen</option>
        @for (ruleset of rulesets; track ruleset.id) {
          <option [value]="ruleset.id" [selected]="ruleset.id === competition()?.regelprofil">
            {{ ruleset.label }}
          </option>
        }
      </select>
      <span class="muted small">Das Profil bestimmt die Prüfungen bei Strecke, Meldungen und Zeitplan.</span>
    </label>

    @if (errors().length > 0) {
      <ul class="errors" role="alert">
        @for (error of errors(); track error) {
          <li>{{ error }}</li>
        }
      </ul>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 1rem;
    }

    .ausrichten {
      align-items: flex-end;
    }
  `,
})
export class VeranstaltungStep {
  readonly competitionId = input.required<string>();

  private readonly library = inject(CompetitionLibrary);

  protected readonly rulesets = RULESETS;
  protected readonly competition = computed(() => this.library.find(this.competitionId()));
  protected readonly errors = computed(() => validateVeranstaltung(this.competition()));

  protected setTitel(event: Event): void {
    this.library.update(this.competitionId(), { titel: this.valueOf(event) });
  }

  protected setOrt(event: Event): void {
    this.library.update(this.competitionId(), { ort: this.valueOf(event) });
  }

  protected setVon(event: Event): void {
    const von = this.valueOf(event);
    const bis = this.competition()?.bis ?? '';
    // Liegt das Ende vor dem neuen Start, wird es mit nachgezogen.
    this.library.update(this.competitionId(), { von, bis: bis && bis < von ? von : bis });
  }

  protected setBis(event: Event): void {
    this.library.update(this.competitionId(), { bis: this.valueOf(event) });
  }

  protected setMeldeschluss(event: Event): void {
    this.library.update(this.competitionId(), { meldeschluss: this.valueOf(event) });
  }

  protected meldeschlussVorschlag(): void {
    const von = this.competition()?.von ?? '';
    this.library.update(this.competitionId(), { meldeschluss: standardMeldeschluss(von) });
  }

  protected setRegelprofil(event: Event): void {
    this.library.update(this.competitionId(), { regelprofil: this.valueOf(event) || null });
  }

  private valueOf(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
  }
}
