import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** The pitch's closing slide: the motto and a call for questions. */
@Component({
  selector: 'app-thanks',
  imports: [RouterLink],
  templateUrl: './thanks.html',
  styleUrls: ['../homepage/homepage.scss', './thanks.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Thanks {}
