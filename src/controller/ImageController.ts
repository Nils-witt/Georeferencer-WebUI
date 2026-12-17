import { ImagePointer } from '../utils/ImagePointer.ts';
import { DataProvider } from '../data/DataProvider.ts';

export class ImageController {
    private imageBox: HTMLElement;
    private imgImage: HTMLImageElement = document.getElementById('imgImage')! as HTMLImageElement;

    constructor(imageBox: HTMLElement) {
        this.imageBox = imageBox;
        this.setUpMarkers();
    }

    private setUpMarkers() {
        this.setUpMarker(1, 'red');
        this.setUpMarker(2, 'green');
        this.setUpMarker(3, 'blue');
        this.setUpMarker(4, 'orange');
    }

    private setUpMarker(id: number, color: string) {
        const pointer = new ImagePointer(color, String(id));
        this.imageBox.appendChild(pointer.element);

        DataProvider.getInstance().addListener(`imgCoordsUpdated-${id}`, (data) => {
            pointer.setPosition(data.coords[0], data.coords[1]);
        });
    }

    public getImage(): HTMLImageElement {
        return this.imgImage;
    }
}
