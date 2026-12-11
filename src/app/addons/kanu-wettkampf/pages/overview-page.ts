import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CompetitionLibrary, STATUS_LABELS } from '../data/competition-library';

@Component({
  selector: 'app-overview-page',
  imports: [RouterLink, DatePipe],
  template: `
    <p><a routerLink="/apps/kanu">← Zur Bibliothek</a></p>

    @if (competition(); as c) {
      <header>
        <span class="badge" [class]="c.status">{{ labels[c.status] }}</span>
        <h1>{{ c.titel }}</h1>
        <p class="muted">{{ c.ort || 'Ort offen' }} · {{ c.von | date: 'dd.MM.yyyy' }}</p>
      </header>

      @if (c.status === 'abgeschlossen') {
        <p class="card">Dieser Wettkampf ist abgeschlossen und nur noch zum Ansehen offen.</p>
      }

      <div class="grid tiles">
        <div class="card">
          <strong>Phasen</strong>
          <p class="muted">Status der Läufe (Platzhalter).</p>
        </div>
        <div class="card">
          <strong>Nächste Starts</strong>
          <p class="muted">Startuhr und Startliste (Platzhalter).</p>
        </div>
        <div class="card">
          <strong>Ergebnisse</strong>
          <p class="muted">Laufergebnisse und Gesamtwertung (Platzhalter).</p>
        </div>
        <div class="card">
          <strong>Einsprüche</strong>
          <p class="muted">Offene Einsprüche und Fristen (Platzhalter).</p>
        </div>
      </div>
    } @else {
      <p>Wettkampf nicht gefunden. Er war vermutlich nur im Speicher und ist nach dem Neuladen weg.</p>
    }
  `,
  styles: `
    .tiles {
      margin-top: 1.5rem;
    }
  `,
})
export class OverviewPage {
  private readonly route = inject(ActivatedRoute);
  private readonly library = inject(CompetitionLibrary);

  protected readonly labels = STATUS_LABELS;
  protected readonly competition = computed(() =>
    this.library.find(this.route.snapshot.paramMap.get('id')),
  );
}
