// Crosshair.ts
// Builds the crosshair graphic shared by the image pointers and the map markers.

const SVG_NS = 'http://www.w3.org/2000/svg';
const SIZE = 32;
const CENTER = SIZE / 2;
const GAP = 4; // radius of the open center, keeps the marked spot visible

/**
 * Creates a zero-size element whose origin is the exact marked point. It contains a colored
 * crosshair centered on that origin and a label badge next to it.
 * @param color The color of the crosshair and label
 * @param label The label shown next to the crosshair (e.g. the marker id)
 */
export function createCrosshair(color: string, label: string): HTMLDivElement {
    const root = document.createElement('div');
    root.className = 'crosshair';
    root.style.setProperty('--pointer-color', color);

    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('width', String(SIZE));
    svg.setAttribute('height', String(SIZE));
    svg.setAttribute('viewBox', `0 0 ${SIZE} ${SIZE}`);
    svg.setAttribute('aria-hidden', 'true');

    const path = [
        `M${CENTER} 0V${CENTER - GAP}`,
        `M${CENTER} ${CENTER + GAP}V${SIZE}`,
        `M0 ${CENTER}H${CENTER - GAP}`,
        `M${CENTER + GAP} ${CENTER}H${SIZE}`,
    ].join('');

    // Outline first, colored stroke on top, so the crosshair is readable on light and dark backgrounds.
    for (const cls of ['crosshair__outline', 'crosshair__stroke']) {
        const group = document.createElementNS(SVG_NS, 'g');
        group.setAttribute('class', cls);
        const lines = document.createElementNS(SVG_NS, 'path');
        lines.setAttribute('d', path);
        const ring = document.createElementNS(SVG_NS, 'circle');
        ring.setAttribute('cx', String(CENTER));
        ring.setAttribute('cy', String(CENTER));
        ring.setAttribute('r', String(GAP + 2));
        group.append(lines, ring);
        svg.appendChild(group);
    }
    root.appendChild(svg);

    const labelEl = document.createElement('span');
    labelEl.className = 'crosshair__label';
    labelEl.textContent = label;
    root.appendChild(labelEl);

    return root;
}
