import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CompetitionLibrary } from '../data/competition-library';
import { WizardLeaveService } from './wizard-leave.service';
import { WIZARD_STEPS, WizardStep } from './wizard-steps';

@Component({
  selector: 'app-wizard-page',
  imports: [RouterLink],
  template: `
    <section class="wizard">
      <header>
        <p class="muted">Neuer Wettkampf · Schritt {{ index() + 1 }} von {{ steps.length }}</p>
        <h1>{{ current().label }}</h1>
        <p class="muted">{{ current().hint }}</p>
      </header>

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
        @if (current().key === 'veranstaltung') {
          <label>
            Titel
            <input type="text" [value]="competition()?.titel ?? ''" (input)="setTitel($event)" />
          </label>
          <label>
            Ort
            <input type="text" [value]="competition()?.ort ?? ''" (input)="setOrt($event)" />
          </label>
        } @else {
          <p class="muted">Dieser Schritt ist noch ein Platzhalter.</p>
        }
      </div>

      <footer class="actions">
        <button type="button" class="btn-secondary" (click)="abort()">Abbrechen</button>
        <span class="spacer"></span>
        <button type="button" class="btn-secondary" [disabled]="!previous()" (click)="go(previous())">
          Zurück
        </button>
        @if (next(); as nextStep) {
          <button type="button" class="btn-primary" (click)="go(nextStep)">Weiter</button>
        } @else {
          <button type="button" class="btn-primary" (click)="start()">Wettkampf starten</button>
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

    label {
      display: grid;
      gap: 0.25rem;
      font-size: 0.9rem;
    }

    input {
      padding: 0.55rem 0.7rem;
      font: inherit;
      border: 1px solid #d1d5db;
      border-radius: 8px;
    }

    .actions {
      display: flex;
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
  private readonly library = inject(CompetitionLibrary);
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
  protected readonly current = computed(() => this.steps[this.index()]);
  protected readonly previous = computed(() => (this.index() > 0 ? this.steps[this.index() - 1] : null));
  protected readonly next = computed(() =>
    this.index() < this.steps.length - 1 ? this.steps[this.index() + 1] : null,
  );
  protected readonly competition = computed(() => this.library.find(this.eventId()));

  protected go(step: WizardStep | null): void {
    if (!step) return;
    this.router.navigate(['/apps/kanu/neu', this.eventId(), step.key]);
  }

  protected setTitel(event: Event): void {
    this.library.update(this.eventId(), { titel: (event.target as HTMLInputElement).value });
  }

  protected setOrt(event: Event): void {
    this.library.update(this.eventId(), { ort: (event.target as HTMLInputElement).value });
  }

  protected abort(): void {
    this.router.navigateByUrl('/apps/kanu');
  }

  protected start(): void {
    this.library.update(this.eventId(), { status: 'aktiv' });
    this.leave.allow();
    this.router.navigateByUrl(`/apps/kanu/uebersicht/${this.eventId()}`);
  }
}
