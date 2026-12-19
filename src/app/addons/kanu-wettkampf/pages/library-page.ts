import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  Competition,
  CompetitionLibrary,
  CompetitionStatus,
  STATUS_LABELS,
} from '../data/competition-library';

@Component({
  selector: 'app-library-page',
  imports: [RouterLink, DatePipe],
  template: `
    <header class="head">
      <div>
        <h1>Bibliothek</h1>
        <p class="muted">Alle Wettkämpfe: aktive, geplante, Entwürfe und vergangene.</p>
      </div>
      <div class="head-actions">
        <input #datei type="file" accept=".sqlite,.db" hidden (change)="importieren($event)" />
        <button
          type="button"
          class="btn-secondary"
          title="Eine zuvor exportierte Wettkampf-Datei einlesen"
          (click)="datei.click()"
        >
          Wettkampf importieren
        </button>
        <button type="button" class="btn-primary" (click)="createNew()">Neuer Wettkampf</button>
      </div>
    </header>

    @if (library.error(); as fehler) {
      <p class="errors" role="alert">{{ fehler }}</p>
    }

    @if (importFehler(); as fehler) {
      <p class="errors" role="alert">{{ fehler }}</p>
    }

    @if (library.loading()) {
      <p class="muted">Wettkämpfe werden geladen …</p>
    } @else if (library.all().length === 0 && !library.error()) {
      <p class="card">Noch keine Wettkämpfe. Lege mit „Neuer Wettkampf" den ersten an.</p>
    }

    @for (status of groups; track status) {
      @if (library.byStatus(status).length > 0) {
        <section class="group">
          <h2>{{ labels[status] }}</h2>
          <div class="grid">
            @for (item of library.byStatus(status); track item.id) {
              <a class="card item" [routerLink]="linkFor(item)">
                <span class="badge" [class]="status">{{ labels[status] }}</span>
                <strong>{{ item.titel }}</strong>
                <span class="muted">
                  {{ item.ort || 'Ort offen' }} · {{ item.von | date: 'dd.MM.yyyy' }}
                </span>
              </a>
            }
          </div>
        </section>
      }
    }
  `,
  styles: `
    .head {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      justify-content: space-between;
      gap: 1rem;
    }

    .head-actions {
      display: flex;
      gap: 0.5rem;
    }

    .group {
      margin-top: 1.5rem;
    }

    .item {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      color: inherit;
      text-decoration: none;
    }

    .item:hover {
      border-color: #0b57d0;
    }
  `,
})
export class LibraryPage {
  private readonly router = inject(Router);
  protected readonly library = inject(CompetitionLibrary);

  protected readonly labels = STATUS_LABELS;
  protected readonly groups: readonly CompetitionStatus[] = ['aktiv', 'entwurf', 'geplant', 'abgeschlossen'];

  protected linkFor(item: Competition): string {
    return item.status === 'entwurf'
      ? `/apps/kanu/neu/${item.id}/veranstaltung`
      : `/apps/kanu/uebersicht/${item.id}`;
  }

  protected readonly importFehler = signal<string | null>(null);

  protected async importieren(event: Event): Promise<void> {
    const feld = event.target as HTMLInputElement;
    const datei = feld.files?.[0];
    if (!datei) return;

    this.importFehler.set(null);
    try {
      const ergebnis = await this.library.importieren(datei);
      await this.router.navigateByUrl(`/apps/kanu/uebersicht/${ergebnis.id}`);
    } catch (fehler) {
      this.importFehler.set(fehler instanceof Error ? fehler.message : 'Der Import ist fehlgeschlagen.');
    } finally {
      feld.value = '';
    }
  }

  protected createNew(): void {
    const id = this.library.create();
    this.router.navigateByUrl(`/apps/kanu/neu/${id}/veranstaltung`);
  }
}
