import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

/** Zustand des Bestätigungs-Popups beim Verlassen des Wizards. */
@Injectable({ providedIn: 'root' })
export class WizardLeaveService {
  private readonly router = inject(Router);

  readonly open = signal(false);
  private pendingUrl: string | null = null;
  private allowed = false;

  /** Erlaubt das nächste Verlassen ohne Popup (z. B. nach "Wettkampf starten"). */
  allow(): void {
    this.allowed = true;
  }

  /** Wird vom Guard abgefragt. Gibt true zurück, wenn das Verlassen erlaubt ist. */
  consumeAllowed(): boolean {
    const value = this.allowed;
    this.allowed = false;
    return value;
  }

  request(targetUrl: string): void {
    this.pendingUrl = targetUrl;
    this.open.set(true);
  }

  stay(): void {
    this.pendingUrl = null;
    this.open.set(false);
  }

  confirm(): void {
    const target = this.pendingUrl ?? '/apps/kanu';
    this.pendingUrl = null;
    this.open.set(false);
    this.allowed = true;
    this.router.navigateByUrl(target);
  }
}
