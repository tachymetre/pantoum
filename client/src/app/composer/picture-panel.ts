import { Component, computed, input } from '@angular/core';
import { type Frame, FRAMES, MAX_TILT, MIN_WIDTH, type PictureAttrs } from '../document/document';
import { Icon } from '../ui/icon';
import type { Editor } from './editor';
import { editorIcons } from './editor-icons';
import { ToolMenu } from './tool-menu';

/** Another row of the toolbar, for the picture that is selected. */
@Component({
  selector: 'app-picture-panel',
  imports: [Icon, ToolMenu],
  templateUrl: './picture-panel.html',
  styleUrl: './picture-panel.css',
  host: { role: 'group', 'aria-label': 'Picture', class: 'toolbar' },
})
export class PicturePanel {
  readonly editor = input.required<Editor>();
  readonly picture = input.required<PictureAttrs>();

  protected readonly icons = editorIcons;
  protected readonly frames: readonly (Frame | null)[] = [null, ...FRAMES];
  protected readonly minWidth = MIN_WIDTH;
  protected readonly maxTilt = MAX_TILT;
  protected readonly places = [
    { align: 'left', icon: 'left', name: 'On the left, with text next to it' },
    { align: null, icon: 'center', name: 'In the middle' },
    { align: 'right', icon: 'right', name: 'On the right, with text next to it' },
  ] as const;
  protected readonly frameName = computed(() => this.picture().frame ?? 'no frame');

  protected setFrame(frame: Frame | null): void {
    this.editor().dressPicture({ frame });
  }

  protected setAlign(align: PictureAttrs['align']): void {
    const { width } = this.picture();
    // Next to a picture as wide as the text, there would be no place for the text.
    const isTooWide = align !== null && (width ?? 100) > 60;
    this.editor().dressPicture(isTooWide ? { align, width: 45 } : { align });
  }

  /** Sliders and fields show at once what they do, but only the result counts. */
  protected change(event: Event): void {
    const field = event.target as HTMLInputElement;
    const change = this.read(field);
    if (event.type === 'input') this.editor().previewPicture(change);
    else this.editor().dressPicture(change);
  }

  protected remove(): void {
    this.editor().deleteSelected();
  }

  private read({ name, value }: HTMLInputElement): Partial<PictureAttrs> {
    switch (name) {
      case 'width':
        return { width: value === '100' ? null : Number(value) };
      case 'tilt':
        return { tilt: Number(value) || null };
      default:
        return { [name]: value.trim() || null };
    }
  }
}
