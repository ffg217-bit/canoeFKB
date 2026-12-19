import { Component, DestroyRef, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CompetitionLibrary, aktiveMeldungen } from '../data/competition-library';
import { Ausgabe, AusgabeFeld } from '../data/race.model';
import { RaceService } from '../data/race.service';

interface Vereinszeile {
  verein: string;
  anzahl: number;
  passDa: boolean;
  bezahlt: boolean;
  pfand: boolean;
  zurueck: boolean;
}

/** Checkliste der Startnummernausgabe je Verein (Gesamtkonzept Kapitel 6): Pass da, bezahlt, Pfand, zurück. */
@Component({
  selector: 'app-ausgabe-page',
  imports: [RouterLink],
  template: `
    <p><a [routerLink]="['/apps/kanu/uebersicht', id]">← Zur Übersicht</a></p>

    @if (competition(); as c) {
      <header>
        <h1>Startnummernausgabe</h1>
        <p class="muted">{{ c.titel }}</p>
      </header>

      @if (race.fehler(); as meldung) {
        <p class="errors" role="alert">{{ meldung }}</p>
      }

      <p class="muted">
        Sportpässe abgeben, Startgeld zahlen, gegebenenfalls Pfand hinterlegen. Bei der Rückgabe der Startnummern wird
        "zurück" abgehakt. Die Haken gelten für alle Geräte.
      </p>

      @if (zeilen().length > 0) {
        <div class="table-wrap card">
          <table class="table">
            <thead>
              <tr>
                <th>Verein</th>
                <th>Boote</th>
                <th>Pass da</th>
                <th>Startgeld bezahlt</th>
                <th>Pfand</th>
                <th>Nummern zurück</th>
              </tr>
            </thead>
            <tbody>
              @for (zeile of zeilen(); track zeile.verein) {
                <tr>
                  <td>{{ zeile.verein }}</td>
                  <td>{{ zeile.anzahl }}</td>
                  <td>
                    <input type="checkbox" [checked]="zeile.passDa" (change)="setzen(zeile.verein, 'pass_da', $event)" />
                  </td>
                  <td>
                    <input type="checkbox" [checked]="zeile.bezahlt" (change)="setzen(zeile.verein, 'bezahlt', $event)" />
                  </td>
                  <td>
                    <input type="checkbox" [checked]="zeile.pfand" (change)="setzen(zeile.verein, 'pfand', $event)" />
                  </td>
                  <td>
                    <input type="checkbox" [checked]="zeile.zurueck" (change)="setzen(zeile.verein, 'zurueck', $event)" />
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <p class="muted small">
          {{ summe().passDa }} von {{ zeilen().length }} Pässen da · {{ summe().bezahlt }} bezahlt · {{ summe().pfand }} Pfand ·
          {{ summe().zurueck }} Nummern zurück
        </p>
      } @else {
        <p class="card">Noch keine Meldungen.</p>
      }
    } @else {
      <p class="muted">Wettkampf wird geladen …</p>
    }
  `,
})
export class AusgabePage {
  private readonly route = inject(ActivatedRoute);
  private readonly library = inject(CompetitionLibrary);
  protected readonly race = inject(RaceService);

  protected readonly id = this.route.snapshot.paramMap.get('id') ?? '';
  protected readonly competition = computed(() => this.library.find(this.id));

  protected readonly zeilen = computed<Vereinszeile[]>(() => {
    const wettkampf = this.competition();
    if (!wettkampf) return [];
    const stand = new Map<string, Ausgabe>(this.race.stand().ausgabe.map((eintrag) => [eintrag.verein, eintrag]));

    const anzahl = new Map<string, number>();
    for (const meldung of aktiveMeldungen(wettkampf)) {
      anzahl.set(meldung.verein, (anzahl.get(meldung.verein) ?? 0) + 1);
    }
    return [...anzahl.entries()]
      .sort(([a], [b]) => a.localeCompare(b, 'de'))
      .map(([verein, boote]) => {
        const gespeichert = stand.get(verein);
        return {
          verein,
          anzahl: boote,
          passDa: gespeichert?.passDa ?? false,
          bezahlt: gespeichert?.bezahlt ?? false,
          pfand: gespeichert?.pfand ?? false,
          zurueck: gespeichert?.zurueck ?? false,
        };
      });
  });

  protected readonly summe = computed(() => {
    const zeilen = this.zeilen();
    return {
      passDa: zeilen.filter((zeile) => zeile.passDa).length,
      bezahlt: zeilen.filter((zeile) => zeile.bezahlt).length,
      pfand: zeilen.filter((zeile) => zeile.pfand).length,
      zurueck: zeilen.filter((zeile) => zeile.zurueck).length,
    };
  });

  constructor() {
    this.race.oeffnen(this.id);
    inject(DestroyRef).onDestroy(() => this.race.schliessen());
  }

  protected setzen(verein: string, feld: AusgabeFeld, event: Event): void {
    this.race.ausgabe(verein, feld, (event.target as HTMLInputElement).checked);
  }
}
