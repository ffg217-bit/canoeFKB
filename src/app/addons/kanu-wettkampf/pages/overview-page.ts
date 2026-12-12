import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { klassenLabel } from '../data/class-catalog';
import { CompetitionLibrary, STATUS_LABELS } from '../data/competition-library';
import { RULESETS } from '../data/rulesets';
import { startzeitFuer } from '../wizard/startlisten';
import { formatDatum } from '../wizard/time-utils';
import { sortierePhasen } from '../wizard/zeitplan-rules';

interface PhasenZeile {
  id: string;
  titel: string;
  datum: string;
  start: string;
  boote: number;
}

interface StartZeile {
  schluessel: string;
  zeit: string;
  datum: string;
  startnr: number;
  name: string;
  phase: string;
}

@Component({
  selector: 'app-overview-page',
  imports: [RouterLink, DatePipe],
  template: `
    <p><a routerLink="/apps/kanu">← Zur Bibliothek</a></p>

    @if (competition(); as c) {
      <header>
        <span class="badge" [class]="c.status">{{ labels[c.status] }}</span>
        <h1>{{ c.titel }}</h1>
        <p class="muted">
          {{ c.ort || 'Ort offen' }} · {{ c.von | date: 'dd.MM.yyyy' }}
          @if (c.bis !== c.von) {
            bis {{ c.bis | date: 'dd.MM.yyyy' }}
          }
          @if (profil()) {
            · {{ profil() }}
          }
        </p>
        @if (c.status === 'geplant') {
          <button type="button" class="btn-primary" (click)="aktivieren()">Wettkampf aktivieren</button>
        }
      </header>

      @if (c.status === 'abgeschlossen') {
        <p class="card">Dieser Wettkampf ist abgeschlossen und nur noch zum Ansehen offen.</p>
      }

      <div class="grid tiles">
        <div class="card">
          <strong>Strecke</strong>
          @if (c.strecke.tore !== null) {
            <p class="muted">
              {{ c.strecke.tore }} Tore, davon {{ c.strecke.aufwaerts }} aufwärts · {{ c.strecke.laenge }} m ·
              {{ c.strecke.zielabstand }} m bis zum Ziel
            </p>
          } @else {
            <p class="muted">Noch keine Strecke erfasst.</p>
          }
        </div>
        <div class="card">
          <strong>Meldungen</strong>
          <p class="muted">{{ c.meldungen.length }} Meldungen in {{ klassenMitMeldungen() }} Klasse(n).</p>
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

      <section class="block">
        <h2>Phasen</h2>
        @if (phasen().length > 0) {
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Phase</th>
                  <th>Datum</th>
                  <th>Start</th>
                  <th>Boote</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                @for (phase of phasen(); track phase.id) {
                  <tr>
                    <td>{{ phase.titel }}</td>
                    <td>{{ phase.datum }}</td>
                    <td>{{ phase.start }}</td>
                    <td>{{ phase.boote }}</td>
                    <td><span class="badge geplant">Geplant</span></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else {
          <p class="muted">Kein Zeitplan vorhanden.</p>
        }
      </section>

      <section class="block">
        <h2>Erste Starts</h2>
        @if (ersteStarts().length > 0) {
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Datum</th>
                  <th>Zeit</th>
                  <th>Nr.</th>
                  <th>Name</th>
                  <th>Phase</th>
                </tr>
              </thead>
              <tbody>
                @for (start of ersteStarts(); track start.schluessel) {
                  <tr>
                    <td>{{ start.datum }}</td>
                    <td>{{ start.zeit }}</td>
                    <td>{{ start.startnr }}</td>
                    <td>{{ start.name }}</td>
                    <td>{{ start.phase }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else {
          <p class="muted">Keine Startlisten vorhanden.</p>
        }
      </section>
    } @else if (library.loading()) {
      <p class="muted">Wird geladen …</p>
    } @else {
      <p>Wettkampf nicht gefunden.</p>
    }
  `,
  styles: `
    .tiles {
      margin-top: 1.5rem;
    }

    .block {
      margin-top: 1.5rem;
    }
  `,
})
export class OverviewPage {
  private readonly route = inject(ActivatedRoute);
  protected readonly library = inject(CompetitionLibrary);

  protected readonly labels = STATUS_LABELS;
  protected readonly competition = computed(() =>
    this.library.find(this.route.snapshot.paramMap.get('id')),
  );

  protected readonly profil = computed(() => {
    const kennung = this.competition()?.regelprofil;
    return RULESETS.find((eintrag) => eintrag.id === kennung)?.label ?? '';
  });

  protected readonly klassenMitMeldungen = computed(
    () => new Set((this.competition()?.meldungen ?? []).map((meldung) => meldung.klasse)).size,
  );

  protected readonly phasen = computed<PhasenZeile[]>(() => {
    const wettkampf = this.competition();
    if (!wettkampf) return [];
    return sortierePhasen(wettkampf.zeitplan).map((phase) => ({
      id: phase.id,
      titel: `${phase.name} · ${klassenLabel(phase.klasse)}`,
      datum: formatDatum(phase.datum),
      start: phase.startzeit,
      boote: wettkampf.meldungen.filter((meldung) => meldung.klasse === phase.klasse).length,
    }));
  });

  protected readonly ersteStarts = computed<StartZeile[]>(() => {
    const wettkampf = this.competition();
    if (!wettkampf?.startlisten) return [];

    const meldungen = new Map(wettkampf.meldungen.map((meldung) => [meldung.id, meldung]));
    const zeilen: StartZeile[] = [];

    for (const phase of wettkampf.zeitplan) {
      const liste = wettkampf.startlisten.listen.find((eintrag) => eintrag.phaseId === phase.id);
      if (!liste) continue;
      for (const eintrag of liste.eintraege) {
        const meldung = meldungen.get(eintrag.meldungId);
        const zeit = startzeitFuer(phase, eintrag.position);
        zeilen.push({
          schluessel: `${phase.datum} ${zeit} ${phase.id}-${eintrag.position}`,
          zeit,
          datum: formatDatum(phase.datum),
          startnr: eintrag.startnr,
          name: meldung ? `${meldung.name}, ${meldung.vorname}` : 'unbekannt',
          phase: `${phase.name} · ${klassenLabel(phase.klasse)}`,
        });
      }
    }

    return zeilen.sort((a, b) => a.schluessel.localeCompare(b.schluessel)).slice(0, 8);
  });

  protected aktivieren(): void {
    const wettkampf = this.competition();
    if (wettkampf) {
      this.library.update(wettkampf.id, { status: 'aktiv' });
    }
  }
}
