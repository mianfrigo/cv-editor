import StarterKit from "@tiptap/starter-kit";

/** What a description can hold: paragraphs, bold, italic and bullet lists. Used by the form and the page. */
export const richExtensions = [
  StarterKit.configure({
    heading: false,
    blockquote: false,
    code: false,
    codeBlock: false,
    horizontalRule: false,
    strike: false,
  }),
];
