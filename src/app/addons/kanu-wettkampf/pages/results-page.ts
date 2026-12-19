import { DatePipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CompetitionLibrary } from '../data/competition-library';
import { Irm, PHASEN_STATUS_LABELS, PhasenStatus, STATUS_REIHENFOLGE, irmKuerzel } from '../data/race.model';
import { RaceService } from '../data/race.service';
import { Ergebniszeile, ergebnisseDerKlasse, klassenMitMeldungen } from '../race/ergebnis';
import { formatZeit, statusVon, uhrzeit } from '../race/zeiten';
import { formatDatum } from '../wizard/time-utils';

interface Block {
  key: string;
  label: string;
  status: PhasenStatus;
  statusText: string;
  offiziell: boolean;
  phasenText: string;
  zeilen: Ergebniszeile[];
}

@Component({
  selector: 'app-results-page',
  imports: [RouterLink, DatePipe],
  template: `
    <p class="no-print">
      <a [routerLink]="['/apps/kanu/uebersicht', id]">← Zur Übersicht</a>
    </p>

    @if (competition(); as c) {
      <header class="kopf">
        <div>
          <h1>Ergebnisse</h1>
          <p>
            <strong>{{ c.titel }}</strong>
            <span class="muted">
              · {{ c.ort || 'Ort offen' }} · {{ datum(c.von) }}@if (c.bis !== c.von) {
                – {{ datum(c.bis) }}
              }
            </span>
          </p>
          <p class="muted small">Stand: {{ jetzt | date: 'dd.MM.yyyy HH:mm' }} · Protokoll-Nr. {{ race.stand().version }}</p>
        </div>
        <div class="no-print inline-actions">
          <label>
            Klasse
            <select (change)="filterSetzen($event)">
              <option value="" [selected]="filter() === ''">Alle Klassen</option>
              @for (klasse of klassen(); track klasse.key) {
                <option [value]="klasse.key" [selected]="klasse.key === filter()">{{ klasse.label }}</option>
              }
            </select>
          </label>
          <button type="button" class="btn-primary" (click)="drucken()">Drucken</button>
        </div>
      </header>

      @for (block of bloecke(); track block.key) {
        <section class="block">
          <h2>
            {{ block.label }}
            <span class="badge" [class]="block.status">{{ block.statusText }}</span>
          </h2>
          <p class="muted small">{{ block.phasenText }}</p>

          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Platz</th>
                  <th>Nr.</th>
                  <th>Name</th>
                  <th>Verein</th>
                  @for (phase of phasenKoepfe(block); track phase.id) {
                    <th>{{ phase.name }}<br /><span class="small muted">Zeit + Strafen</span></th>
                  }
                  <th>Ergebnis</th>
                </tr>
              </thead>
              <tbody>
                @for (zeile of block.zeilen; track zeile.meldung.id) {
                  <tr>
                    <td>{{ zeile.platz ?? '' }}</td>
                    <td>{{ zeile.startnr ?? '' }}</td>
                    <td>{{ zeile.meldung.name }}, {{ zeile.meldung.vorname }}</td>
                    <td>{{ zeile.meldung.verein }}</td>
                    @for (anzeige of zeile.laeufe; track anzeige.phase.id) {
                      <td>
                        @if (anzeige.lauf?.irm; as irm) {
                          {{ kuerzel(irm) }}
                        } @else if (anzeige.gesamtMs !== null) {
                          {{ zeit(anzeige.lauf?.laufzeitMs) }} + {{ anzeige.strafen }} =
                          <strong>{{ zeit(anzeige.gesamtMs) }}</strong>
                        } @else {
                          –
                        }
                      </td>
                    }
                    <td>
                      @if (zeile.besterMs !== null) {
                        <strong>{{ zeit(zeile.besterMs) }}</strong>
                      } @else if (zeile.kennzeichen) {
                        {{ kuerzel(zeile.kennzeichen) }}
                      } @else {
                        offen
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          @if (block.offiziell) {
            <div class="unterschrift">
              <span>Hauptschiedsrichter: ______________________</span>
              <span>Datum, Uhrzeit: ______________________</span>
            </div>
          }
        </section>
      } @empty {
        <p class="card">Noch keine Meldungen oder Ergebnisse.</p>
      }

      <p class="muted small">
        Fahrzeit + Strafsekunden = Ergebnis. Bei mehreren Läufen zählt der beste. Bei Gleichstand entscheidet der
        schlechtere Lauf, sonst gibt es eine gemeinsame Platzierung. Zeiten auf Hundertstel abgeschnitten.
      </p>
    } @else {
      <p class="muted">Wettkampf wird geladen …</p>
    }
  `,
  styles: `
    .kopf {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 1rem;
    }

    .inline-actions {
      align-items: flex-end;
    }

    .block {
      margin-top: 1.5rem;
      break-inside: avoid;
    }

    .unterschrift {
      display: flex;
      flex-wrap: wrap;
      gap: 2rem;
      margin-top: 2rem;
    }

    h2 .badge {
      margin-left: 0.5rem;
      vertical-align: middle;
    }
  `,
})
export class ResultsPage {
  private readonly route = inject(ActivatedRoute);
  private readonly library = inject(CompetitionLibrary);
  protected readonly race = inject(RaceService);

  protected readonly id = this.route.snapshot.paramMap.get('id') ?? '';
  protected readonly jetzt = new Date();
  protected readonly filter = signal('');

  protected readonly competition = computed(() => this.library.find(this.id));
  protected readonly klassen = computed(() => {
    const wettkampf = this.competition();
    return wettkampf ? klassenMitMeldungen(wettkampf) : [];
  });

  protected readonly bloecke = computed<Block[]>(() => {
    const wettkampf = this.competition();
    if (!wettkampf) return [];
    const stand = this.race.stand();

    return this.klassen()
      .filter((klasse) => this.filter() === '' || klasse.key === this.filter())
      .map((klasse) => {
        const phasen = wettkampf.zeitplan.filter((phase) => phase.klasse === klasse.key);
        const status = this.schwaechsterStatus(phasen.map((phase) => statusVon(stand, phase.id)));
        const fristen = stand.phasen
          .filter((eintrag) => phasen.some((phase) => phase.id === eintrag.phaseId) && eintrag.fristEndeMs !== null)
          .map((eintrag) => eintrag.fristEndeMs as number);
        const fristText = status === 'kontrolliert' && fristen.length > 0 ? ` · Einspruchsfrist bis ${uhrzeit(Math.max(...fristen))}` : '';
        const hinweis =
          status === 'vorlaeufig' ? ' · Einspruchsfrist beginnt nach der Kontrolle' : fristText;
        return {
          key: klasse.key,
          label: klasse.label,
          status,
          statusText: `${PHASEN_STATUS_LABELS[status]}${hinweis}`,
          offiziell: status === 'offiziell',
          phasenText: phasen.map((phase) => `${phase.name} ${formatDatum(phase.datum)} ${phase.startzeit}`).join(' · '),
          zeilen: ergebnisseDerKlasse(wettkampf, stand, klasse.key),
        };
      });
  });

  constructor() {
    this.race.oeffnen(this.id);
    inject(DestroyRef).onDestroy(() => this.race.schliessen());
  }

  /** Die Klasse ist so weit wie ihre am wenigsten fortgeschrittene Phase. */
  private schwaechsterStatus(liste: PhasenStatus[]): PhasenStatus {
    if (liste.length === 0) return 'geplant';
    return liste.reduce((a, b) => (STATUS_REIHENFOLGE.indexOf(a) <= STATUS_REIHENFOLGE.indexOf(b) ? a : b));
  }

  protected phasenKoepfe(block: Block): { id: string; name: string }[] {
    return (block.zeilen[0]?.laeufe ?? []).map((anzeige) => ({ id: anzeige.phase.id, name: anzeige.phase.name }));
  }

  protected datum(iso: string): string {
    return formatDatum(iso);
  }

  protected zeit(ms: number | null | undefined): string {
    return formatZeit(ms);
  }

  protected kuerzel(irm: Irm | null | undefined): string {
    return irm ? irmKuerzel(irm, this.competition()?.regelprofil ?? null) : '';
  }

  protected filterSetzen(event: Event): void {
    this.filter.set((event.target as HTMLSelectElement).value);
  }

  protected drucken(): void {
    window.print();
  }
}
