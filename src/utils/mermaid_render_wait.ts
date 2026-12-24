/**
 * Runs inside the page, so it must not reference anything outside its own body.
 * mermaid 13 puts the class `mermaid` on the SVG it generates; only the containers are waited for.
 */
export const areMermaidDiagramsDrawn = (): boolean =>
  Array.from(document.querySelectorAll(".mermaid:not(svg)")).every((container) => container.querySelector("svg") !== null);
