import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { CaseSummary } from '@ninti/shared';

@Component({
  selector: 'app-case-card',
  imports: [RouterLink],
  templateUrl: './case-card.html',
  styleUrl: './case-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CaseCard {
  readonly summary = input.required<CaseSummary>();
}
