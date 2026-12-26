import { useEffect, useState } from "react";

/** The part of the screen the on-screen keyboard leaves free. Undefined: all of it. */
function read() {
  const v = window.visualViewport;
  // A pinch zoom shrinks the visual viewport too, and must not resize anything.
  if (!v || v.scale > 1.01) return;
  return { height: v.height, top: v.offsetTop };
}

export function useVisibleBox() {
  const [box, setBox] = useState(read);
  useEffect(() => {
    const v = window.visualViewport;
    if (!v) return;
    const update = () => setBox(read());
    v.addEventListener("resize", update);
    v.addEventListener("scroll", update);
    return () => {
      v.removeEventListener("resize", update);
      v.removeEventListener("scroll", update);
    };
  }, []);
  return box;
}
