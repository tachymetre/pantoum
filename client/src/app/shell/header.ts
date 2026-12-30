import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  effect,
  type ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { messageOf } from '../api/errors';
import { Session } from '../session/session';
import { Avatar } from '../ui/avatar';
import { Icon } from '../ui/icon';
import { icons } from '../ui/icons';
import { Notice } from '../ui/notice';
import { Bell } from './bell';

/** While somebody types, wait this long for the next letter before searching, in milliseconds. */
const PAUSE = 250;

@Component({
  selector: 'app-header',
  imports: [Avatar, Bell, Icon, RouterLink],
  templateUrl: './header.html',
  styleUrl: './header.css',
  host: { role: 'banner', '[class.is-away]': 'isAway()' },
})
export class Header {
  private readonly router = inject(Router);
  private readonly session = inject(Session);
  private readonly notice = inject(Notice);
  private readonly params = toSignal(inject(ActivatedRoute).queryParamMap);
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');
  private timer?: ReturnType<typeof setTimeout>;
  /** What the field and the address bar have last agreed on. */
  private searched = '';

  /** The home page has a sidebar with the brand and the way to the editor. */
  readonly isHome = input(false);
  /** Whoever is writing already does not need the way there. */
  readonly isEditor = input(false);

  protected readonly icons = icons;
  protected readonly user = this.session.user;
  protected readonly query = computed(() => this.params()?.get('search') ?? '');
  protected readonly isAway = signal(false);

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      destroyRef.onDestroy(this.makeWayWhenReading());
    });
    destroyRef.onDestroy(() => {
      clearTimeout(this.timer);
    });

    effect(() => {
      const query = this.query();
      // If this is our own search, the visitor may have typed more in the meantime.
      if (query !== this.searched) this.field().nativeElement.value = this.searched = query;
    });
  }

  protected type(text: string): void {
    // Elsewhere, the results would take away the page before the words are complete.
    if (!this.isHome()) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.search(text);
    }, PAUSE);
  }

  protected submit(event: Event, text: string): void {
    event.preventDefault();
    this.search(text);
  }

  protected async logOut(): Promise<void> {
    try {
      await this.session.logOut();
      await this.router.navigateByUrl('/', { onSameUrlNavigation: 'reload' });
    } catch (error) {
      this.notice.show(messageOf(error));
    }
  }

  private search(text: string): void {
    clearTimeout(this.timer);
    const search = text.trim();
    if (search === this.searched && this.isHome()) return;
    this.searched = search;
    void this.router.navigate(['/'], {
      queryParams: { search: search || null },
      // One search is one step in the history, no matter how many letters it took.
      replaceUrl: this.isHome() && this.query() !== '',
      // This is why the results do not fade in.
      info: 'search',
    });
  }

  /** The header leaves when the visitor scrolls down to read on, and comes back when they scroll up. */
  private makeWayWhenReading(): () => void {
    // Asking for the position right now would force the browser to lay out the page before anything else can happen.
    let last: number | undefined;
    const onScroll = () => {
      const moved = scrollY - (last ??= scrollY);
      if (Math.abs(moved) < 8) return;
      this.isAway.set(moved > 0 && scrollY > 80);
      last = scrollY;
    };
    addEventListener('scroll', onScroll, { passive: true });
    return () => {
      removeEventListener('scroll', onScroll);
    };
  }
}
