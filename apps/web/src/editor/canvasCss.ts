/** Styles for the editing view, added inside the shadow root after the template's own CSS. */
export const canvasCss = `
[data-s].hover { outline: 1.5px solid rgba(27, 124, 245, .45); outline-offset: 8px; border-radius: 2px; }
[data-s].selected { outline: 2px dashed #1b7cf5; outline-offset: 8px; border-radius: 2px; }
[data-ph]:empty::before, [data-blank]::before { content: attr(data-ph); opacity: .4; }
.add-box { display: block; grid-column: 1 / -1; box-sizing: border-box; width: 100%; margin: 6px 0; padding: 8px; font: 600 12px/1.2 system-ui, sans-serif; color: inherit; opacity: .55; background: transparent; border: 1.5px dashed currentColor; border-radius: 6px; cursor: pointer; }
.add-box::before { content: "+ "; }
li > .add-box { display: inline-block; grid-column: auto; width: auto; margin: 0; padding: 2px 8px; }
.add-box:hover { opacity: 1; background: #eef4ff; color: #1b7cf5; }
img[data-f="photo"] { cursor: pointer; }
.photo-add { box-sizing: border-box; padding: 0; font: 600 12px/1.2 system-ui, sans-serif; color: #4a5560; background: #eef0f3; border: 1.5px dashed #8a949e; cursor: pointer; }
.photo-add:hover { background: #eef4ff; color: #1b7cf5; }
[data-f]:focus, [data-rich]:focus-within, .add-box:focus-visible, .photo-add:focus-visible { outline: 2px dashed #1b7cf5; outline-offset: 4px; border-radius: 2px; }
.ProseMirror { outline: none; white-space: pre-wrap; word-wrap: break-word; }
[data-rich] { cursor: text; }
`;
