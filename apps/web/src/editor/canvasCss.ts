/** Styles for the editing view, added inside the shadow root after the template's own CSS. */
export const canvasCss = `
[data-s].selected { outline: 2px dashed #1b7cf5; outline-offset: 8px; border-radius: 2px; }
[data-ph]:empty::before, [data-blank]::before { content: attr(data-ph); opacity: .4; }
.add-box { display: none; }
.ProseMirror { outline: none; white-space: pre-wrap; word-wrap: break-word; }
[data-rich] { cursor: text; }
`;
