import { Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { Phase } from '../data/competition-library';
import {
  EINSPRUCH_ARTEN,
  EINSPRUCH_AUSWIRKUNGEN,
  EINSPRUCH_GEGENSTAENDE,
  EinspruchArt,
  EinspruchAuswirkung,
  EinspruchGegenstand,
} from '../data/race.model';
import { RaceService } from '../data/race.service';
import { Startplatz, formatCountdown, statusVon, uhrzeit } from './zeiten';

/** Kontrolle, Einspruchsfrist und Einsprüche einer Phase (Gesamtkonzept, Kapitel 10). */
@Component({
  selector: 'app-kontrolle-panel',
  template: `
    @switch (status()) {
      @case ('vorlaeufig') {
        <section class="card block">
          <h3>Kontrolle</h3>
          <p class="muted">
            Zwei Kampfrichter prüfen Zeitnahme und Ergebniserfassung gegen die Wertungsunterlagen. Danach beginnt die
            Einspruchsfrist von {{ race.stand().fristMinuten }} Minuten. Ein vorläufiges Ergebnis darf vorher ausgehängt werden.
          </p>
          @if (!formOffen()) {
            <button type="button" class="btn-primary" (click)="formOffen.set(true)">Kontrolle quittieren</button>
          } @else {
            <div class="row">
              <label>
                Kampfrichter 1
                <input type="text" [value]="name1()" (input)="name1.set(wert($event))" />
              </label>
              <label>
                Landesverband {{ lvPflicht() ? '(Pflicht)' : '(optional)' }}
                <input type="text" [value]="lv1()" (input)="lv1.set(wert($event))" />
              </label>
            </div>
            <div class="row">
              <label>
                Kampfrichter 2
                <input type="text" [value]="name2()" (input)="name2.set(wert($event))" />
              </label>
              <label>
                Landesverband {{ lvPflicht() ? '(Pflicht)' : '(optional)' }}
                <input type="text" [value]="lv2()" (input)="lv2.set(wert($event))" />
              </label>
            </div>
            @if (kontrolleFehler(); as hinweis) {
              <p class="errors">{{ hinweis }}</p>
            }
            <div class="inline-actions">
              <button type="button" class="btn-primary" [disabled]="!kontrolleGueltig()" (click)="quittieren()">
                Kontrolle quittieren
              </button>
              <button type="button" class="btn-secondary" (click)="formOffen.set(false)">Abbrechen</button>
            </div>
          }
        </section>
      }
      @case ('kontrolliert') {
        <section class="card block">
          <h3>Kontrolliert</h3>
          @if (eintrag()?.kontrolle; as k) {
            <p>
              Kontrolle durch {{ k.von1 }}@if (k.landesverband1) { ({{ k.landesverband1 }}) } und {{ k.von2 }}@if (k.landesverband2) { ({{ k.landesverband2 }}) }
              um {{ zeit(k.ms) }}.
            </p>
          }
          @if (fristRest() > 0) {
            <p>
              Einspruchsfrist bis {{ zeit(eintrag()?.fristEndeMs ?? 0) }}, noch
              <strong>{{ countdown() }}</strong>
            </p>
          } @else {
            <p>Die Einspruchsfrist ist abgelaufen.</p>
          }
          @if (offene().length > 0) {
            <p class="hints">Es sind noch {{ offene().length }} Einsprüche offen. Sie hemmen die Freigabe.</p>
          }
          <div class="inline-actions">
            <button type="button" class="btn-primary" [disabled]="!offiziellMoeglich()" (click)="race.offiziell(phase().id)">
              Offiziell setzen
            </button>
            <button type="button" class="btn-secondary" (click)="zurueck()">Zurück auf vorläufig</button>
          </div>
          <p class="muted small">
            Ändert sich danach ein Ergebnis, verfällt die Kontrolle und die Frist beginnt nach einer neuen Kontrolle.
          </p>
        </section>
      }
      @case ('offiziell') {
        <section class="card block">
          <h3>Offiziell</h3>
          @if (eintrag()?.kontrolle; as k) {
            <p class="muted">Kontrolliert durch {{ k.von1 }} und {{ k.von2 }} um {{ zeit(k.ms) }}.</p>
          }
        </section>
      }
    }

    @if (status() === 'vorlaeufig' || status() === 'kontrolliert' || status() === 'offiziell') {
      <section class="card block">
        <h3>Einsprüche und Proteste</h3>
        @for (e of liste(); track e.id) {
          <div class="einspruch" [class.offen]="e.status === 'offen'">
            <p>
              <strong>{{ arten[e.typ] }}</strong> · {{ gegenstaende[e.gegenstand] }} · {{ zeit(e.eingangMs) }}
              @if (starterName(e.entryId); as starter) {
                · {{ starter }}
              }
              <span class="badge" [class]="e.status === 'offen' ? 'entwurf' : 'aktiv'">
                {{ e.status === 'offen' ? 'offen' : 'entschieden' }}
              </span>
            </p>
            <p>
              {{ e.beschreibung }}
              @if (e.eingereichtVon) {
                <span class="muted"> – {{ e.eingereichtVon }}</span>
              }
            </p>
            @if (e.status === 'entschieden') {
              <p class="muted">
                Entscheidung: {{ e.entscheidung }} ({{ auswirkungen[e.auswirkung ?? 'keine'] }}@if (e.gebuehrCent !== null) {, Gebühr {{ euro(e.gebuehrCent) }} })
              </p>
            } @else if (status() !== 'offiziell') {
              @if (entscheidungFuer() !== e.id) {
                <button type="button" class="btn-secondary" (click)="entscheidungFuer.set(e.id)">Entscheiden</button>
              } @else {
                <label>
                  Entscheidung
                  <textarea rows="2" [value]="entscheidungText()" (input)="entscheidungText.set(wert($event))"></textarea>
                </label>
                <div class="row">
                  <label>
                    Auswirkung
                    <select (change)="auswirkung.set(auswirkungWert($event))">
                      @for (eintragA of auswirkungListe; track eintragA) {
                        <option [value]="eintragA" [selected]="eintragA === auswirkung()">{{ auswirkungen[eintragA] }}</option>
                      }
                    </select>
                  </label>
                  <label>
                    Gebühr in Euro (optional)
                    <input type="text" [value]="gebuehr()" (input)="gebuehr.set(wert($event))" />
                  </label>
                </div>
                <div class="inline-actions">
                  <button type="button" class="btn-primary" [disabled]="entscheidungText().trim() === ''" (click)="entscheiden(e.id)">
                    Entscheidung speichern
                  </button>
                  <button type="button" class="btn-secondary" (click)="entscheidungFuer.set(null)">Abbrechen</button>
                </div>
              }
            }
          </div>
        } @empty {
          <p class="muted">Keine Einsprüche.</p>
        }

        @if (einspruchMoeglich()) {
          <details class="neu">
            <summary>Einspruch oder Protest erfassen</summary>
            <div class="row">
              <label>
                Art
                <select (change)="art.set(artWert($event))">
                  @for (eintragA of artListe; track eintragA) {
                    <option [value]="eintragA" [selected]="eintragA === art()">{{ arten[eintragA] }}</option>
                  }
                </select>
              </label>
              <label>
                Gegenstand
                <select (change)="gegenstand.set(gegenstandWert($event))">
                  @for (eintragG of gegenstandListe; track eintragG) {
                    <option [value]="eintragG" [selected]="eintragG === gegenstand()">{{ gegenstaende[eintragG] }}</option>
                  }
                </select>
              </label>
            </div>
            <label>
              Betroffener Starter (optional)
              <select (change)="betroffen.set(wert($event))">
                <option value="" [selected]="betroffen() === ''">kein bestimmter Starter</option>
                @for (platz of starter(); track platz.meldung.id) {
                  <option [value]="platz.meldung.id" [selected]="platz.meldung.id === betroffen()">
                    {{ platz.startnr }} {{ platz.meldung.name }}, {{ platz.meldung.vorname }}
                  </option>
                }
              </select>
            </label>
            <label>
              Beschreibung
              <textarea rows="2" [value]="beschreibung()" (input)="beschreibung.set(wert($event))"></textarea>
            </label>
            <label>
              Eingereicht von
              <input type="text" [value]="vonText()" (input)="vonText.set(wert($event))" />
            </label>
            <div class="inline-actions">
              <button type="button" class="btn-primary" [disabled]="beschreibung().trim() === ''" (click)="erfassen()">
                Erfassen
              </button>
            </div>
          </details>
        } @else if (status() === 'kontrolliert') {
          <p class="muted small">Die Einspruchsfrist ist abgelaufen, neue Einsprüche sind nicht mehr möglich.</p>
        }
      </section>
    }
  `,
  styles: `
    .block {
      display: grid;
      gap: 0.75rem;
      margin-bottom: 1rem;
    }

    .einspruch {
      padding: 0.6rem 0.8rem;
      border: 1px solid #e5e7eb;
      border-radius: 10px;
    }

    .einspruch.offen {
      border-color: #fcd34d;
      background: #fffbeb;
    }

    .einspruch p {
      margin: 0.25rem 0;
    }

    .neu summary {
      cursor: pointer;
      padding: 0.3rem 0;
    }

    textarea {
      width: 100%;
    }
  `,
})
export class KontrollePanel {
  protected readonly race = inject(RaceService);

  readonly phase = input.required<Phase>();
  readonly regelprofil = input<string | null>(null);
  readonly starter = input.required<Startplatz[]>();

  protected readonly arten = EINSPRUCH_ARTEN;
  protected readonly gegenstaende = EINSPRUCH_GEGENSTAENDE;
  protected readonly auswirkungen = EINSPRUCH_AUSWIRKUNGEN;
  protected readonly artListe: EinspruchArt[] = ['einspruch', 'protest', 'berufung'];
  protected readonly gegenstandListe: EinspruchGegenstand[] = ['wertung', 'fahrzeit', 'nachstart', 'sonstiges'];
  protected readonly auswirkungListe: EinspruchAuswirkung[] = ['keine', 'wertung_geaendert', 'nachstart'];

  private readonly jetzt = signal(Date.now());

  protected readonly formOffen = signal(false);
  protected readonly name1 = signal('');
  protected readonly lv1 = signal('');
  protected readonly name2 = signal('');
  protected readonly lv2 = signal('');

  protected readonly art = signal<EinspruchArt>('einspruch');
  protected readonly gegenstand = signal<EinspruchGegenstand>('wertung');
  protected readonly betroffen = signal('');
  protected readonly beschreibung = signal('');
  protected readonly vonText = signal('');

  protected readonly entscheidungFuer = signal<number | null>(null);
  protected readonly entscheidungText = signal('');
  protected readonly auswirkung = signal<EinspruchAuswirkung>('keine');
  protected readonly gebuehr = signal('');

  protected readonly status = computed(() => statusVon(this.race.stand(), this.phase().id));
  protected readonly eintrag = computed(() => this.race.stand().phasen.find((e) => e.phaseId === this.phase().id));
  protected readonly liste = computed(() => this.race.stand().einsprueche.filter((e) => e.phaseId === this.phase().id));
  protected readonly offene = computed(() => this.liste().filter((e) => e.status === 'offen'));
  protected readonly lvPflicht = computed(() => this.race.stand().landesverbandPflicht);

  protected readonly fristRest = computed(() => (this.eintrag()?.fristEndeMs ?? 0) - this.jetzt());
  protected readonly countdown = computed(() => formatCountdown(this.fristRest()));
  protected readonly offiziellMoeglich = computed(
    () => this.status() === 'kontrolliert' && this.fristRest() <= 0 && this.offene().length === 0,
  );
  protected readonly einspruchMoeglich = computed(
    () => this.status() === 'vorlaeufig' || (this.status() === 'kontrolliert' && this.fristRest() > 0),
  );

  protected readonly kontrolleFehler = computed<string | null>(() => {
    const n1 = this.name1().trim().toLowerCase();
    const n2 = this.name2().trim().toLowerCase();
    if (n1 !== '' && n1 === n2) return 'Die Kontrolle braucht zwei verschiedene Kampfrichter.';
    if (this.lvPflicht() && n1 !== '' && n2 !== '') {
      const a = this.lv1().trim().toLowerCase();
      const b = this.lv2().trim().toLowerCase();
      if (a === '' || b === '') return 'Bei DKV-Veranstaltungen ist der Landesverband beider Kampfrichter anzugeben.';
      if (a === b) return 'Die beiden Kampfrichter müssen aus verschiedenen Landesverbänden kommen.';
    }
    return null;
  });
  protected readonly kontrolleGueltig = computed(
    () => this.name1().trim() !== '' && this.name2().trim() !== '' && this.kontrolleFehler() === null,
  );

  constructor() {
    const takt = setInterval(() => this.jetzt.set(this.race.jetzt()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(takt));
  }

  protected wert(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement).value;
  }

  protected artWert(event: Event): EinspruchArt {
    return this.artListe.find((eintrag) => eintrag === this.wert(event)) ?? 'einspruch';
  }

  protected gegenstandWert(event: Event): EinspruchGegenstand {
    return this.gegenstandListe.find((eintrag) => eintrag === this.wert(event)) ?? 'wertung';
  }

  protected auswirkungWert(event: Event): EinspruchAuswirkung {
    return this.auswirkungListe.find((eintrag) => eintrag === this.wert(event)) ?? 'keine';
  }

  protected zeit(ms: number): string {
    return uhrzeit(ms);
  }

  protected euro(cent: number): string {
    return `${(cent / 100).toFixed(2).replace('.', ',')} €`;
  }

  protected starterName(entryId: string | null): string {
    if (entryId === null) return '';
    const platz = this.starter().find((eintrag) => eintrag.meldung.id === entryId);
    return platz ? `${platz.startnr} ${platz.meldung.name}, ${platz.meldung.vorname}` : '';
  }

  protected quittieren(): void {
    if (!this.kontrolleGueltig()) return;
    this.race.kontrolle(
      this.phase().id,
      { name: this.name1().trim(), landesverband: this.lv1().trim() },
      { name: this.name2().trim(), landesverband: this.lv2().trim() },
    );
    this.formOffen.set(false);
  }

  protected zurueck(): void {
    const grund = window.prompt('Grund für das Zurücksetzen auf vorläufig (wird protokolliert):', 'Korrektur');
    if (grund !== null) this.race.phaseStatus(this.phase().id, 'vorlaeufig', grund.trim());
  }

  protected erfassen(): void {
    if (this.beschreibung().trim() === '') return;
    this.race.einspruch({
      phaseId: this.phase().id,
      entryId: this.betroffen() === '' ? null : this.betroffen(),
      typ: this.art(),
      gegenstand: this.gegenstand(),
      beschreibung: this.beschreibung().trim(),
      eingereichtVon: this.vonText().trim(),
    });
    this.beschreibung.set('');
  }

  protected entscheiden(id: number): void {
    const text = this.entscheidungText().trim();
    if (text === '') return;

    const roh = this.gebuehr().trim().replace(',', '.');
    const euro = roh === '' ? null : Number(roh);
    if (euro !== null && (!Number.isFinite(euro) || euro < 0)) {
      this.race.fehler.set('Ungültige Gebühr. Beispiel: 25 oder 25,50');
      return;
    }
    this.race.entscheidung(id, text, this.auswirkung(), euro === null ? null : Math.round(euro * 100));
    this.entscheidungFuer.set(null);
    this.entscheidungText.set('');
    this.gebuehr.set('');
    this.auswirkung.set('keine');
  }
}
