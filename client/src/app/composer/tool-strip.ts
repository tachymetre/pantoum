import { Component, ViewEncapsulation } from '@angular/core';

/** Tools in a row. The formats of a text have a toolbar of their own, but look the same. */
@Component({
  selector: 'app-tool-strip',
  template: '<ng-content />',
  // The menus have the same buttons.
  styleUrl: './toolbar.css',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'toolbar' },
})
export class ToolStrip {}
