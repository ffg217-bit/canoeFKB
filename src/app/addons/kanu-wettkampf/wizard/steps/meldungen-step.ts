import { Component, computed, inject, input, signal } from '@angular/core';
import { beispielAlter, alterDerKlasse, klassenLabel, klassenListe, saisonjahr } from '../../data/class-catalog';
import {
  CompetitionLibrary,
  MELDE_STATUS_LABELS,
  MeldeStatus,
  Meldung,
  neueId,
} from '../../data/competition-library';
import { istNachmeldung } from '../meldeschluss';
import { parseMeldungenText, validateMeldungen } from '../meldungen-rules';

const NACHNAMEN = ['Beispiel', 'Muster', 'Probe', 'Demo', 'Test', 'Platzhalter', 'Vorlage', 'Entwurf'];
const VORNAMEN = ['Alex', 'Sam', 'Robin', 'Kim', 'Toni', 'Jona', 'Luca', 'Nico'];
const VEREINE = ['Testverein A', 'Testverein B', 'Testverein C'];

@Component({
  selector: 'app-meldungen-step',
  template: `
    @if (klassen().length === 0) {
      <p class="errors">Bitte zuerst im Schritt Klassen die Klassen auswählen.</p>
    } @else {
      <section class="form">
        <h3>Neue Meldung</h3>
        <div class="row">
          <label>
            Familienname
            <input type="text" [value]="name()" (input)="name.set(wert($event))" />
          </label>
          <label>
            Vorname
            <input type="text" [value]="vorname()" (input)="vorname.set(wert($event))" />
          </label>
        </div>
        <div class="row">
          <label>
            Verein
            <input type="text" list="vereine" [value]="verein()" (input)="verein.set(wert($event))" />
            <datalist id="vereine">
              @for (eintrag of vereine(); track eintrag) {
                <option [value]="eintrag"></option>
              }
            </datalist>
          </label>
          <label>
            Geburtsjahr
            <input type="number" min="1900" step="1" [value]="jahr()" (input)="jahr.set(wert($event))" />
          </label>
        </div>
        <label>
          Klasse
          <select (change)="klasse.set(wert($event))">
            @for (eintrag of klassen(); track eintrag.key) {
              <option [value]="eintrag.key" [selected]="eintrag.key === gewaehlteKlasse()">{{ eintrag.label }}</option>
            }
          </select>
        </label>
        <div class="inline-actions">
          <button type="button" class="btn-primary" [disabled]="!kannHinzufuegen()" (click)="hinzufuegen()">
            Meldung hinzufügen
          </button>
          <button type="button" class="btn-secondary" (click)="testdaten()">Testmeldungen einfügen (12)</button>
        </div>
      </section>

      <details class="import">
        <summary>Aus Tabelle einfügen</summary>
        <p class="muted small">
          Eine Meldung pro Zeile, Spalten durch Tab (aus Excel) oder Semikolon getrennt: Familienname, Vorname, Verein,
          Geburtsjahr, Klasse. Die Klasse schreibst du wie in der Auswahl, zum Beispiel
          „{{ beispielKlasse() }}".
        </p>
        <textarea rows="5" [value]="importText()" (input)="importText.set(wert($event))"></textarea>
        <div class="inline-actions">
          <button type="button" class="btn-secondary" [disabled]="!importText().trim()" (click)="importieren()">
            Importieren
          </button>
        </div>
        @if (importInfo()) {
          <p class="muted small">{{ importInfo() }}</p>
        }
        @if (importFehler().length > 0) {
          <ul class="errors">
            @for (fehler of importFehler(); track fehler) {
              <li>{{ fehler }}</li>
            }
          </ul>
        }
      </details>

      @if (meldungen().length > 0) {
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Verein</th>
                <th>Jg.</th>
                <th>Klasse</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (meldung of meldungen(); track meldung.id) {
                <tr>
                  <td>{{ meldung.name }}, {{ meldung.vorname }}</td>
                  <td>{{ meldung.verein }}</td>
                  <td>{{ meldung.geburtsjahr }}</td>
                  <td>{{ label(meldung.klasse) }}</td>
                  <td>
                    <select (change)="statusSetzen(meldung.id, $event)">
                      @for (eintragS of statusListe; track eintragS) {
                        <option [value]="eintragS" [selected]="eintragS === meldung.status">{{ statusLabels[eintragS] }}</option>
                      }
                    </select>
                  </td>
                  <td><button type="button" class="btn-link" (click)="loeschen(meldung.id)">Löschen</button></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <p class="muted small">
          {{ aktive() }} Meldungen in {{ vereine().length }} Verein(en)@if (meldungen().length > aktive()) {
            , {{ meldungen().length - aktive() }} abgemeldet
          }.
          @if (meldeschluss()) {
            Meldeschluss war der {{ meldeschluss() }}. Spätere Meldungen werden als Nachmeldung geführt.
          }
        </p>
      }
    }

    @if (ergebnis().errors.length > 0 && klassen().length > 0) {
      <ul class="errors" role="alert">
        @for (error of ergebnis().errors; track error) {
          <li>{{ error }}</li>
        }
      </ul>
    }

    @if (ergebnis().hints.length > 0) {
      <div class="hints">
        <strong>Hinweise zu den Meldungen</strong>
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

    .form {
      display: grid;
      gap: 0.75rem;
    }

    .import summary {
      cursor: pointer;
    }

    textarea {
      width: 100%;
      padding: 0.55rem 0.7rem;
      font: inherit;
      border: 1px solid #d1d5db;
      border-radius: 8px;
    }
  `,
})
export class MeldungenStep {
  readonly competitionId = input.required<string>();

  private readonly library = inject(CompetitionLibrary);

  protected readonly name = signal('');
  protected readonly vorname = signal('');
  protected readonly verein = signal('');
  protected readonly jahr = signal('');
  protected readonly klasse = signal('');
  protected readonly importText = signal('');
  protected readonly importFehler = signal<string[]>([]);
  protected readonly importInfo = signal('');

  protected readonly competition = computed(() => this.library.find(this.competitionId()));
  protected readonly meldungen = computed(() => this.competition()?.meldungen ?? []);
  protected readonly klassen = computed(() => {
    const wettkampf = this.competition();
    return wettkampf ? klassenListe(wettkampf.klassen) : [];
  });
  protected readonly saison = computed(() => saisonjahr(this.competition()?.von ?? ''));
  protected readonly ergebnis = computed(() => validateMeldungen(this.competition()));
  protected readonly statusListe: MeldeStatus[] = ['gemeldet', 'nachgemeldet', 'abgemeldet'];
  protected readonly statusLabels = MELDE_STATUS_LABELS;
  protected readonly meldeschluss = computed(() => this.competition()?.meldeschluss ?? '');
  protected readonly aktive = computed(() => this.meldungen().filter((meldung) => meldung.status !== 'abgemeldet').length);
  protected readonly vereine = computed(() => [...new Set(this.meldungen().map((meldung) => meldung.verein))].sort());

  protected readonly gewaehlteKlasse = computed(() => {
    const aktuell = this.klasse();
    return this.klassen().some((eintrag) => eintrag.key === aktuell) ? aktuell : (this.klassen()[0]?.key ?? '');
  });

  protected readonly beispielKlasse = computed(() => this.klassen()[0]?.label ?? 'K1 männlich U14');

  protected readonly kannHinzufuegen = computed(() => {
    const geburtsjahr = Number(this.jahr());
    return (
      this.name().trim() !== '' &&
      this.vorname().trim() !== '' &&
      this.verein().trim() !== '' &&
      Number.isInteger(geburtsjahr) &&
      geburtsjahr >= 1900 &&
      geburtsjahr <= this.saison() &&
      this.gewaehlteKlasse() !== ''
    );
  });

  protected wert(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement).value;
  }

  protected label(klasse: string): string {
    return klassenLabel(klasse);
  }

  protected hinzufuegen(): void {
    if (!this.kannHinzufuegen()) return;

    const neu: Meldung = {
      id: neueId('m'),
      name: this.name().trim(),
      vorname: this.vorname().trim(),
      verein: this.verein().trim(),
      geburtsjahr: Number(this.jahr()),
      klasse: this.gewaehlteKlasse(),
      status: this.neuerStatus(),
    };
    this.library.update(this.competitionId(), { meldungen: [...this.meldungen(), neu] });
    this.name.set('');
    this.vorname.set('');
    this.jahr.set('');
  }

  private neuerStatus(): MeldeStatus {
    return istNachmeldung(this.meldeschluss()) ? 'nachgemeldet' : 'gemeldet';
  }

  protected statusSetzen(id: string, event: Event): void {
    const wert = (event.target as HTMLSelectElement).value;
    const status = this.statusListe.find((eintrag) => eintrag === wert) ?? 'gemeldet';
    this.library.update(this.competitionId(), {
      meldungen: this.meldungen().map((meldung) => (meldung.id === id ? { ...meldung, status } : meldung)),
    });
  }

  protected loeschen(id: string): void {
    this.library.update(this.competitionId(), {
      meldungen: this.meldungen().filter((meldung) => meldung.id !== id),
    });
  }

  protected testdaten(): void {
    const klassen = this.klassen();
    if (klassen.length === 0) return;

    const neue: Meldung[] = [];
    for (let i = 0; i < 12; i++) {
      const klasse = klassen[i % klassen.length];
      if (!klasse) continue;
      neue.push({
        id: neueId('m'),
        name: `${NACHNAMEN[i % NACHNAMEN.length]} ${i + 1}`,
        vorname: VORNAMEN[(i * 3) % VORNAMEN.length] ?? 'Alex',
        verein: VEREINE[i % VEREINE.length] ?? 'Testverein A',
        geburtsjahr: this.saison() - beispielAlter(alterDerKlasse(klasse.key)),
        klasse: klasse.key,
        status: 'gemeldet',
      });
    }
    this.library.update(this.competitionId(), { meldungen: [...this.meldungen(), ...neue] });
  }

  protected importieren(): void {
    const ergebnis = parseMeldungenText(this.importText(), this.klassen(), this.saison());
    const status = this.neuerStatus();
    const neue: Meldung[] = ergebnis.meldungen.map((meldung) => ({ ...meldung, id: neueId('m'), status }));

    if (neue.length > 0) {
      this.library.update(this.competitionId(), { meldungen: [...this.meldungen(), ...neue] });
    }
    this.importFehler.set(ergebnis.fehler);
    this.importInfo.set(`${neue.length} Meldung(en) übernommen, ${ergebnis.fehler.length} Zeile(n) mit Fehlern.`);
    if (ergebnis.fehler.length === 0) {
      this.importText.set('');
    }
  }
}
