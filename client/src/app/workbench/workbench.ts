import { computed, inject, Injectable, signal, type WritableSignal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { messageOf } from '../api/errors';
import { PicturesApi } from '../api/pictures-api';
import type { Box, Boxes, BoxOf, Picture, Profile } from '../api/types';
import { PictureError, shrink } from '../composer/shrink';
import { recordingAt } from '../document/player';
import { RecordingNames } from '../document/recording-names';
import { Notice } from '../ui/notice';
import {
  across,
  type Arrangement,
  type Column,
  COLUMNS,
  find,
  type Item,
  moved,
  type Place,
  stepped,
  withBox,
  withItem,
  without,
} from './arrangement';
import { blank, neat, ONLY_ONCE, problemOf } from './kinds';
import { MAX_BOXES, MAX_PHOTOS } from './limits';

/** Something new about a box. What that can be depends on its kind. */
export type BoxChange = {
  [Kind in Box['kind']]: Partial<Omit<BoxOf<Kind>, 'kind'>>;
}[Box['kind']];

/** The number of the card at the top. It is not a box, but it is changed in the same way. */
export const ABOUT = 0;

/** Where authors arrange their page. Nobody else sees any of this before it is saved. */
@Injectable()
export class Workbench {
  private readonly api = inject(PicturesApi);
  private readonly names = inject(RecordingNames);
  private readonly notice = inject(Notice);

  private readonly current = signal<Arrangement>({ side: [], main: [] });
  private readonly past = signal<readonly Arrangement[]>([]);
  private readonly future = signal<readonly Arrangement[]>([]);
  private readonly uploads = signal(0);
  private readonly items = computed(() => COLUMNS.flatMap((column) => this.current()[column]));
  private lastId = ABOUT;
  /** The field that somebody is typing into. */
  private field: string | null = null;
  /** The names of songs that nobody has typed. */
  private readonly found = new Map<number, Pick<BoxOf<'music'>, 'song' | 'artist'>>();

  readonly arrangement = this.current.asReadonly();
  /** All pictures that are known. Not all of them need to be on the page. */
  readonly pictures = signal<readonly Picture[]>([]);
  /** What is being changed right now. */
  readonly open = signal<number | null>(null);
  /** What is wrong with it. */
  readonly problem = signal<string | null>(null);

  readonly isUploading = computed(() => this.uploads() > 0);
  readonly isFull = computed(() => this.items().length >= MAX_BOXES);
  readonly canUndo = computed(() => this.past().length > 0);
  readonly canRedo = computed(() => this.future().length > 0);
  /** What would be saved right now. */
  readonly boxes = computed<Boxes>(() => {
    const { side, main } = this.current();
    return { side: side.map(({ box }) => neat(box)), main: main.map(({ box }) => neat(box)) };
  });

  start({ boxes, pictures }: Pick<Profile, 'boxes' | 'pictures'>): void {
    const itemsOf = (list: readonly Box[]) => list.map((box) => this.numbered(box));
    this.current.set({ side: itemsOf(boxes.side), main: itemsOf(boxes.main) });
    this.pictures.set(pictures);
    this.past.set([]);
    this.future.set([]);
    this.edit(null);
  }

  /** Whether there can be another box of this kind. */
  canAdd(kind: Box['kind']): boolean {
    const isThere = this.items().some(({ box }) => box.kind === kind);
    return !this.isFull() && !(isThere && ONLY_ONCE.includes(kind));
  }

  /** Puts a new box at the top, where nobody can miss it, and opens it. */
  add(kind: Box['kind']): void {
    const item = this.numbered(blank(kind));
    this.arrange((all) => withItem(all, item, { column: 'side', gap: 0 }));
    this.edit(item.id);
  }

  remove(id: number): void {
    this.arrange((all) => without(all, id));
    if (this.open() === id) this.edit(null);
  }

  move(id: number, to: Place): void {
    this.arrange((all) => moved(all, id, to));
  }

  step(id: number, step: -1 | 1): void {
    this.arrange((all) => stepped(all, id, step));
  }

  cross(id: number, to: Column): void {
    this.arrange((all) => across(all, id, to));
  }

  /** @param isTyping Typing into the same field is a single step, no matter how many letters it takes. */
  change(id: number, changes: BoxChange, isTyping = false): void {
    const field = isTyping ? `${id}.${Object.keys(changes).join()}` : null;
    this.arrange((all) => withBox(all, id, (box) => ({ ...box, ...changes })), field);
    this.problem.set(null);
  }

  edit(id: number | null): void {
    this.field = null;
    this.open.set(id);
    this.problem.set(null);
  }

  undo(): void {
    this.travel(this.past, this.future);
  }

  redo(): void {
    this.travel(this.future, this.past);
  }

  /** Opens the first box that is not complete. Returns whether all of them are. */
  check(): boolean {
    for (const { id, box } of this.items()) {
      const problem = problemOf(box);
      if (problem === null) continue;
      this.edit(id);
      this.problem.set(problem);
      return false;
    }
    return true;
  }

  async addPhotos(id: number, files: readonly File[]): Promise<void> {
    await Promise.all(files.map((file) => this.addPhoto(id, file)));
  }

  private async addPhoto(id: number, file: File): Promise<void> {
    this.uploads.update((count) => count + 1);
    try {
      const picture = await firstValueFrom(this.api.upload(await shrink(file)));
      this.pictures.update((pictures) => [...pictures, picture]);
      this.hang(id, picture.id);
    } catch (error) {
      this.notice.show(error instanceof PictureError ? error.message : messageOf(error));
    } finally {
      this.uploads.update((count) => count - 1);
    }
  }

  /** Fills in what the song at an address is called, unless the author has a name for it. */
  async nameSong(id: number): Promise<void> {
    const href = this.songToName(id)?.href;
    const recording = recordingAt(href);
    if (!recording) return;
    const name = await this.names.find(recording.source);
    // In the meantime, there may be another address, or a name.
    if (!name || this.songToName(id)?.href !== href) return;
    const { title: song, artist } = name;
    const found = { song, artist: artist ?? '' };
    this.found.set(id, found);
    // It belongs to the address, so both of them are a single step.
    this.arrange((all) => withBox(all, id, (box) => ({ ...box, ...found })), this.field);
    this.problem.set(null);
  }

  /** The song in a box, if nobody has typed its name yet. Until then, another address brings another name along. */
  private songToName(id: number): BoxOf<'music'> | null {
    const box = this.items().find((item) => item.id === id)?.box;
    if (box?.kind !== 'music') return null;
    const { song, artist = '' } = box;
    const found = this.found.get(id);
    const isFound = song === found?.song && artist === found.artist;
    return isFound || (song + artist).trim() === '' ? box : null;
  }

  /** Takes a photo off the wall. */
  takeDown(id: number, photo: number): void {
    this.change(id, { pictures: this.photosIn(id).filter((picture) => picture !== photo) });
  }

  private hang(id: number, photo: number): void {
    // In the meantime, the box may have been removed.
    if (!this.items().some((item) => item.id === id)) return;
    const pictures = this.photosIn(id);
    if (pictures.length < MAX_PHOTOS) this.change(id, { pictures: [...pictures, photo] });
    else this.notice.show(`There is only room for ${MAX_PHOTOS} photos.`);
  }

  private photosIn(id: number): readonly number[] {
    const { box } = find(this.current(), id).item;
    return box.kind === 'photos' ? box.pictures : [];
  }

  private arrange(change: (all: Arrangement) => Arrangement, field: string | null = null): void {
    const before = this.current();
    const after = change(before);
    if (after === before) return;
    if (field === null || field !== this.field) this.past.update((steps) => [...steps, before]);
    this.field = field;
    this.future.set([]);
    this.current.set(after);
  }

  private travel(
    from: WritableSignal<readonly Arrangement[]>,
    to: WritableSignal<readonly Arrangement[]>,
  ): void {
    const there = from().at(-1);
    if (!there) return;
    to.update((steps) => [...steps, this.current()]);
    from.update((steps) => steps.slice(0, -1));
    this.current.set(there);
    // Its fields would not know.
    if (this.open() !== ABOUT) this.edit(null);
  }

  private numbered(box: Box): Item {
    return { id: ++this.lastId, box };
  }
}
