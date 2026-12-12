import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { klassenLabel } from '../data/class-catalog';
import { CompetitionLibrary } from '../data/competition-library';
import { RaceService } from '../data/race.service';
import { Startplatz, formatCountdown, formatZeit, istAufStrecke, istOffen, startplaetze, uhrzeit } from '../race/zeiten';

@Component({
  selector: 'app-clock-page',
  imports: [RouterLink],
  template: `
    <p class="no-print">
      <a [routerLink]="['/apps/kanu/uebersicht', id]">← Zur Übersicht</a>
    </p>

    @if (competition(); as c) {
      <header class="kopf">
        <div>
          <h1>Startuhr</h1>
          <p class="muted">{{ c.titel }}</p>
        </div>
        <div class="kopf-rechts">
          <span class="tageszeit">{{ tageszeit() }}</span>
          <button type="button" class="btn-secondary" (click)="vollbild()">Vollbild</button>
        </div>
      </header>

      @if (race.fehler(); as meldung) {
        <p class="errors" role="alert">{{ meldung }}</p>
      }

      @if (!c.startlisten) {
        <p class="card">Für diesen Wettkampf gibt es keine Startlisten.</p>
      } @else {
        @if (aktuell(); as a) {
          <section class="card gross">
            <p class="muted">Nächster Start · {{ phaseText(a) }}</p>
            <p class="nummer">{{ a.startnr }}</p>
            <p class="name">{{ a.meldung.name }}, {{ a.meldung.vorname }}</p>
            <p class="muted">{{ a.meldung.verein }}</p>
            <p class="countdown" [class.faellig]="countdownMs() <= 0">{{ countdownText() }}</p>
            <p class="muted">geplant {{ plan(a) }}</p>
            <div class="inline-actions">
              <button type="button" class="btn-primary gross-knopf" (click)="starten(a)">Start</button>
              <button type="button" class="btn-secondary gross-knopf" (click)="nichtGestartet(a)">Nicht gestartet</button>
            </div>
          </section>

          @if (danach().length > 0) {
            <section class="card">
              <h2>Danach</h2>
              <ul class="liste">
                @for (platz of danach(); track platz.meldung.id + platz.phase.id) {
                  <li>
                    <strong>{{ platz.startnr }}</strong> {{ platz.meldung.name }}, {{ platz.meldung.vorname }}
                    <span class="muted"> · {{ plan(platz) }}</span>
                  </li>
                }
              </ul>
            </section>
          }
        } @else {
          <p class="card">Keine offenen Starts mehr.</p>
        }

        <section class="card">
          <h2>Startverzögerung</h2>
          <p class="muted">
            Verschiebt alle noch nicht gestarteten Boote, ohne die Startliste zu ändern. Aktuell:
            {{ race.stand().verzoegerungS }} s.
          </p>
          <div class="inline-actions">
            <button type="button" class="btn-secondary" (click)="verschieben(10)">+10 s</button>
            <button type="button" class="btn-secondary" (click)="verschieben(30)">+30 s</button>
            <button type="button" class="btn-secondary" (click)="verschieben(60)">+1 min</button>
            <button type="button" class="btn-secondary" (click)="verschieben(-10)">−10 s</button>
            <button type="button" class="btn-secondary" (click)="race.verzoegerung(0)">Zurücksetzen</button>
          </div>
        </section>

        <section class="card">
          <h2>Auf der Strecke</h2>
          @if (aufStrecke().length > 0) {
            <ul class="liste">
              @for (platz of aufStrecke(); track platz.meldung.id + platz.phase.id) {
                <li>
                  <strong>{{ platz.startnr }}</strong> {{ platz.meldung.name }}, {{ platz.meldung.vorname }}
                  <span class="lauf">{{ laufzeit(platz) }}</span>
                  <button type="button" class="btn-primary" (click)="ziel(platz)">Ziel</button>
                </li>
              }
            </ul>
          } @else {
            <p class="muted">Niemand auf der Strecke.</p>
          }
        </section>
      }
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

    .kopf-rechts {
      display: flex;
      align-items: center;
      gap: 1rem;
    }

    .tageszeit {
      font-size: 2rem;
      font-variant-numeric: tabular-nums;
    }

    section {
      margin-bottom: 1rem;
    }

    .gross {
      text-align: center;
    }

    .nummer {
      margin: 0;
      font-size: 5rem;
      font-weight: 700;
      line-height: 1;
    }

    .name {
      margin: 0.25rem 0;
      font-size: 1.8rem;
    }

    .countdown {
      margin: 0.5rem 0;
      font-size: 4rem;
      font-variant-numeric: tabular-nums;
    }

    .countdown.faellig {
      color: #b91c1c;
    }

    .gross .inline-actions {
      justify-content: center;
    }

    .gross-knopf {
      padding: 0.9rem 2rem;
      font-size: 1.2rem;
    }

    .liste {
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .liste li {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.5rem 0;
      border-bottom: 1px solid #e5e7eb;
    }

    .lauf {
      margin-left: auto;
      font-size: 1.4rem;
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class ClockPage {
  private readonly route = inject(ActivatedRoute);
  private readonly library = inject(CompetitionLibrary);
  protected readonly race = inject(RaceService);

  protected readonly id = this.route.snapshot.paramMap.get('id') ?? '';
  protected readonly competition = computed(() => this.library.find(this.id));

  /** Aktuelle Serverzeit, mehrmals pro Sekunde aktualisiert. */
  private readonly jetzt = signal(Date.now());

  protected readonly alle = computed(() => {
    const wettkampf = this.competition();
    return wettkampf ? startplaetze(wettkampf, this.race.stand()) : [];
  });
  protected readonly offen = computed(() => this.alle().filter((platz) => istOffen(platz, this.race.stand())));
  protected readonly aktuell = computed(() => this.offen()[0]);
  protected readonly danach = computed(() => this.offen().slice(1, 4));
  protected readonly aufStrecke = computed(() =>
    this.alle()
      .filter((platz) => istAufStrecke(platz))
      .sort((a, b) => (a.lauf?.startMs ?? 0) - (b.lauf?.startMs ?? 0)),
  );

  protected readonly tageszeit = computed(() => uhrzeit(this.jetzt()));
  protected readonly countdownMs = computed(() => (this.aktuell()?.geplantMs ?? 0) - this.jetzt());
  protected readonly countdownText = computed(() => formatCountdown(this.countdownMs()));

  constructor() {
    this.race.oeffnen(this.id);
    const takt = setInterval(() => this.jetzt.set(this.race.jetzt()), 250);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(takt);
      this.race.schliessen();
    });
  }

  protected phaseText(platz: Startplatz): string {
    return `${platz.phase.name} · ${klassenLabel(platz.phase.klasse)}`;
  }

  protected plan(platz: Startplatz): string {
    return uhrzeit(platz.geplantMs);
  }

  protected laufzeit(platz: Startplatz): string {
    return formatZeit(this.jetzt() - (platz.lauf?.startMs ?? this.jetzt()));
  }

  protected starten(platz: Startplatz): void {
    this.race.start(platz.phase.id, platz.meldung.id);
  }

  protected nichtGestartet(platz: Startplatz): void {
    this.race.kennzeichen(platz.phase.id, platz.meldung.id, 'DNS', null);
  }

  protected ziel(platz: Startplatz): void {
    this.race.ziel(platz.phase.id, platz.meldung.id);
  }

  protected verschieben(sekunden: number): void {
    const neu = Math.min(7200, Math.max(0, this.race.stand().verzoegerungS + sekunden));
    this.race.verzoegerung(neu);
  }

  protected vollbild(): void {
    void document.documentElement.requestFullscreen?.();
  }
}
