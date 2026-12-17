// ImagePointer.ts
// Crosshair pointer that marks an exact pixel on the image.

import { createCrosshair } from './Crosshair.ts';

/**
 * ImagePointer renders a colored crosshair with a numbered label, centered on a point of the image.
 * The element is positioned in the untransformed coordinate space of the image layer and is
 * counter-scaled via the `--marker-scale` CSS variable so it keeps a constant on-screen size.
 */
export class ImagePointer {
    // The pointer root element
    readonly element: HTMLDivElement;

    /**
     * Constructs a pointer with the specified color and label.
     * @param color The color of the pointer
     * @param label The label shown next to the crosshair (e.g. the marker id)
     */
    constructor(color: string, label: string) {
        this.element = document.createElement('div');
        this.element.className = 'image-pointer';
        this.element.hidden = true;
        this.element.appendChild(createCrosshair(color, label));
    }

    /**
     * Centers the pointer on the given image coordinates.
     * @param x X coordinate (image layer pixels)
     * @param y Y coordinate (image layer pixels)
     */
    setPosition(x: number, y: number) {
        this.element.style.left = `${x}px`;
        this.element.style.top = `${y}px`;
        this.element.hidden = false;
    }
}
