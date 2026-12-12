import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { klassenLabel } from '../../data/class-catalog';
import { CompetitionLibrary, Startfolge } from '../../data/competition-library';
import { validateStartlisten, erzeugeStartlisten, startzeitFuer } from '../startlisten';
import { formatDatum } from '../time-utils';
import { sortierePhasen } from '../zeitplan-rules';

interface AnsichtZeile {
  position: number;
  startnr: number;
  name: string;
  verein: string;
  zeit: string;
}

interface AnsichtListe {
  id: string;
  titel: string;
  zeilen: AnsichtZeile[];
}

@Component({
  selector: 'app-startlisten-step',
  imports: [DatePipe],
  template: `
    <div class="row">
      <label>
        Startfolge
        <select (change)="strategie.set(wert($event))">
          <option value="los" [selected]="strategie() === 'los'">Los (Auslosung)</option>
          <option value="meldung" [selected]="strategie() === 'meldung'">Reihenfolge der Meldungen</option>
        </select>
      </label>
    </div>

    <div class="inline-actions">
      <button type="button" class="btn-primary" (click)="erzeugen()">
        {{ vorhanden() ? 'Startlisten neu erzeugen' : 'Startlisten erzeugen' }}
      </button>
    </div>
    <p class="muted small">
      Eine Startnummer je Athlet für die ganze Veranstaltung, Lauf 2 in derselben Reihenfolge wie Lauf 1.
      Rangliste und Cup-Stand als Startfolge folgen später.
    </p>

    @if (competition()?.startlisten; as stand) {
      <p class="muted small">
        Erzeugt am {{ stand.erzeugtAm | date: 'dd.MM.yyyy HH:mm' }} · Startfolge:
        {{ stand.strategie === 'los' ? 'Los, Zufallswert ' + stand.seed : 'Meldereihenfolge' }}
      </p>
    }

    @if (ergebnis().errors.length > 0) {
      <ul class="errors" role="alert">
        @for (error of ergebnis().errors; track error) {
          <li>{{ error }}</li>
        }
      </ul>
    }

    @for (liste of ansicht(); track liste.id) {
      <details class="liste">
        <summary>{{ liste.titel }} · {{ liste.zeilen.length }} Boote</summary>
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>Pos.</th>
                <th>Nr.</th>
                <th>Name</th>
                <th>Verein</th>
                <th>Start</th>
              </tr>
            </thead>
            <tbody>
              @for (zeile of liste.zeilen; track zeile.position) {
                <tr>
                  <td>{{ zeile.position }}</td>
                  <td>{{ zeile.startnr }}</td>
                  <td>{{ zeile.name }}</td>
                  <td>{{ zeile.verein }}</td>
                  <td>{{ zeile.zeit }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </details>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 1rem;
    }

    .liste summary {
      cursor: pointer;
      padding: 0.4rem 0;
    }
  `,
})
export class StartlistenStep {
  readonly competitionId = input.required<string>();

  private readonly library = inject(CompetitionLibrary);

  protected readonly strategie = signal<Startfolge>('los');
  protected readonly competition = computed(() => this.library.find(this.competitionId()));
  protected readonly vorhanden = computed(() => this.competition()?.startlisten != null);
  protected readonly ergebnis = computed(() => validateStartlisten(this.competition()));

  protected readonly ansicht = computed<AnsichtListe[]>(() => {
    const wettkampf = this.competition();
    if (!wettkampf?.startlisten) return [];

    const meldungen = new Map(wettkampf.meldungen.map((meldung) => [meldung.id, meldung]));
    const ergebnis: AnsichtListe[] = [];

    for (const phase of sortierePhasen(wettkampf.zeitplan)) {
      const liste = wettkampf.startlisten.listen.find((eintrag) => eintrag.phaseId === phase.id);
      if (!liste) continue;

      ergebnis.push({
        id: phase.id,
        titel: `${phase.name} · ${klassenLabel(phase.klasse)} · ${formatDatum(phase.datum)} ${phase.startzeit}`,
        zeilen: liste.eintraege.map((eintrag) => {
          const meldung = meldungen.get(eintrag.meldungId);
          return {
            position: eintrag.position,
            startnr: eintrag.startnr,
            name: meldung ? `${meldung.name}, ${meldung.vorname}` : 'unbekannt',
            verein: meldung?.verein ?? '',
            zeit: startzeitFuer(phase, eintrag.position),
          };
        }),
      });
    }
    return ergebnis;
  });

  protected wert(event: Event): Startfolge {
    return (event.target as HTMLSelectElement).value === 'meldung' ? 'meldung' : 'los';
  }

  protected erzeugen(): void {
    const wettkampf = this.competition();
    if (!wettkampf) return;
    this.library.update(wettkampf.id, { startlisten: erzeugeStartlisten(wettkampf, this.strategie()) });
  }
}
