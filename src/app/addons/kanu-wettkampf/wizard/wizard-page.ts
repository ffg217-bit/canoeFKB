import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CompetitionLibrary } from '../data/competition-library';
import { KlassenStep } from './steps/klassen-step';
import { MeldungenStep } from './steps/meldungen-step';
import { StartlistenStep } from './steps/startlisten-step';
import { StreckeStep } from './steps/strecke-step';
import { VeranstaltungStep } from './steps/veranstaltung-step';
import { ZeitplanStep } from './steps/zeitplan-step';
import { firstInvalidStep, stepErrors } from './step-validation';
import { WizardLeaveService } from './wizard-leave.service';
import { WIZARD_STEPS, WizardStep } from './wizard-steps';

@Component({
  selector: 'app-wizard-page',
  imports: [RouterLink, VeranstaltungStep, StreckeStep, KlassenStep, MeldungenStep, ZeitplanStep, StartlistenStep],
  template: `
    <section class="wizard">
      <header>
        <p class="muted">Neuer Wettkampf · Schritt {{ index() + 1 }} von {{ steps.length }}</p>
        <h1>{{ current().label }}</h1>
        <p class="muted">{{ current().hint }}</p>
      </header>

      @if (library.error(); as fehler) {
        <p class="errors" role="alert">{{ fehler }}</p>
      }

      <nav class="steps" aria-label="Wizard-Schritte">
        @for (step of steps; track step.key; let i = $index) {
          <a
            class="chip"
            [class.active]="step.key === current().key"
            [class.done]="i < index()"
            [routerLink]="['/apps/kanu/neu', eventId(), step.key]"
          >
            <span class="n">{{ i + 1 }}</span>
            {{ step.label }}
          </a>
        }
      </nav>

      <div class="card body">
        @switch (current().key) {
          @case ('veranstaltung') {
            <app-veranstaltung-step [competitionId]="eventId()" />
          }
          @case ('strecke') {
            <app-strecke-step [competitionId]="eventId()" />
          }
          @case ('klassen') {
            <app-klassen-step [competitionId]="eventId()" />
          }
          @case ('meldungen') {
            <app-meldungen-step [competitionId]="eventId()" />
          }
          @case ('zeitplan') {
            <app-zeitplan-step [competitionId]="eventId()" />
          }
          @case ('startlisten') {
            <app-startlisten-step [competitionId]="eventId()" />
          }
        }
      </div>

      <footer class="actions">
        <button type="button" class="btn-secondary" (click)="abort()">Abbrechen</button>
        <span class="spacer"></span>
        <button type="button" class="btn-secondary" [disabled]="!previous()" (click)="go(previous())">
          Zurück
        </button>
        @if (next(); as nextStep) {
          <button type="button" class="btn-primary" [disabled]="!canContinue()" (click)="go(nextStep)">
            Weiter
          </button>
        } @else {
          <button type="button" class="btn-secondary" (click)="finish('geplant')">Als geplant speichern</button>
          <button type="button" class="btn-primary" (click)="finish('aktiv')">Wettkampf starten</button>
        }
      </footer>
    </section>

    @if (leave.open()) {
      <div class="backdrop">
        <div class="modal" role="dialog" aria-modal="true" aria-labelledby="leave-title">
          <h3 id="leave-title">Geführten Ablauf verlassen?</h3>
          <p class="muted">
            Der Wettkampf bleibt als Entwurf in der Bibliothek. Du kannst später weitermachen.
          </p>
          <div class="modal-actions">
            <button type="button" class="btn-secondary" (click)="leave.stay()">Im Wizard bleiben</button>
            <button type="button" class="btn-primary" (click)="leave.confirm()">Verlassen</button>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .steps {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin: 1rem 0;
    }

    .chip {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.4rem 0.75rem;
      color: #374151;
      text-decoration: none;
      background: #f3f4f6;
      border: 1px solid transparent;
      border-radius: 999px;
    }

    .chip.done {
      color: #166534;
      background: #dcfce7;
    }

    .chip.active {
      color: #0b57d0;
      background: #e8f0fe;
      border-color: #0b57d0;
    }

    .n {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 1.4rem;
      height: 1.4rem;
      font-size: 0.75rem;
      background: #fff;
      border-radius: 50%;
    }

    .body {
      display: grid;
      gap: 1rem;
      min-height: 10rem;
    }

    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-top: 1rem;
    }

    .spacer {
      flex: 1;
    }

    .backdrop {
      position: fixed;
      inset: 0;
      z-index: 1200;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1.5rem;
      background: rgba(15, 23, 42, 0.4);
    }

    .modal {
      width: min(100%, 460px);
      padding: 1.5rem;
      background: #fff;
      border-radius: 16px;
      box-shadow: 0 24px 80px rgba(15, 23, 42, 0.2);
    }

    .modal-actions {
      display: flex;
      justify-content: flex-end;
      gap: 0.75rem;
      margin-top: 1.25rem;
    }
  `,
})
export class WizardPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly library = inject(CompetitionLibrary);
  protected readonly leave = inject(WizardLeaveService);

  protected readonly steps = WIZARD_STEPS;

  private readonly params = toSignal(this.route.paramMap, {
    initialValue: this.route.snapshot.paramMap,
  });

  protected readonly eventId = computed(() => this.params().get('eventId') ?? '');
  protected readonly index = computed(() =>
    Math.max(
      0,
      this.steps.findIndex((step) => step.key === this.params().get('step')),
    ),
  );
  protected readonly current = computed(() => this.steps[this.index()] as WizardStep);
  protected readonly previous = computed(() => (this.index() > 0 ? (this.steps[this.index() - 1] ?? null) : null));
  protected readonly next = computed(() =>
    this.index() < this.steps.length - 1 ? (this.steps[this.index() + 1] ?? null) : null,
  );
  protected readonly competition = computed(() => this.library.find(this.eventId()));

  protected readonly canContinue = computed(
    () => stepErrors(this.current().key, this.competition()).length === 0,
  );

  protected go(step: WizardStep | null): void {
    if (!step) return;
    this.router.navigate(['/apps/kanu/neu', this.eventId(), step.key]);
  }

  protected abort(): void {
    this.router.navigateByUrl('/apps/kanu');
  }

  /** Schließt den Wizard ab: "aktiv" öffnet die Übersicht, "geplant" geht zurück in die Bibliothek. */
  protected finish(status: 'aktiv' | 'geplant'): void {
    const invalid = firstInvalidStep(this.competition());
    if (invalid) {
      this.router.navigate(['/apps/kanu/neu', this.eventId(), invalid]);
      return;
    }
    this.library.update(this.eventId(), { status });
    this.leave.allow();
    this.router.navigateByUrl(status === 'aktiv' ? `/apps/kanu/uebersicht/${this.eventId()}` : '/apps/kanu');
  }
}
