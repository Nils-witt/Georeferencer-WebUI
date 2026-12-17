import { useEffect, useRef, useState } from 'react';
import { LngLat, Map as MapLibreMap } from 'maplibre-gl';
import '../style.scss';
import {
    type ReactZoomPanPinchRef,
    TransformComponent,
    TransformWrapper,
} from 'react-zoom-pan-pinch';
import 'maplibre-gl/dist/maplibre-gl.css';
import { DataProvider } from '../data/DataProvider';
import { MapContextMenu } from '../contextmenu/MapContextMenu';
import { MapController } from '../controller/MapController';
import { ImageController } from '../controller/ImageController';
import { ImageContextMenu } from '../contextmenu/ImageContextMenu';
import {
    Box,
    Paper,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Typography,
} from '@mui/material';
import { type ICoordinatePair, Project } from '../data/entities/Project.ts';
import { del, get, set } from 'idb-keyval';
import MapSettingsDialog, { type MapSettings } from '../components/MapSettingsDialog';

const DEFAULT_MAP_STYLE =
    'https://sgx.geodatenzentrum.de/gdz_basemapde_vektor/styles/bm_web_col.json';
const MAP_STYLE_STORAGE_KEY = 'mapStyle';
const OVERLAY_TILES_STORAGE_KEY = 'overlayTilesUrl';
const OVERLAY_SOURCE_ID = 'overlay-tiles';
const OVERLAY_LAYER_ID = 'overlay-tiles-layer';
const CURRENT_YEAR = new Date().getFullYear();

const MARKER_IDS = [1, 2, 3, 4];
const MARKER_COLORS: Record<number, string> = {
    1: 'red',
    2: 'green',
    3: 'blue',
    4: 'orange',
};

// Minimum zoom levels used when focusing a marker from the marker positions box.
const FOCUS_MAP_ZOOM = 18;
const FOCUS_IMAGE_SCALE = 4;
const FOCUS_ANIMATION_MS = 500;

// Adds, replaces or removes the optional raster tile overlay on the map.
function applyOverlayTiles(map: MapLibreMap, url: string) {
    if (map.getLayer(OVERLAY_LAYER_ID)) {
        map.removeLayer(OVERLAY_LAYER_ID);
    }
    if (map.getSource(OVERLAY_SOURCE_ID)) {
        map.removeSource(OVERLAY_SOURCE_ID);
    }
    if (!url) {
        return;
    }
    map.addSource(OVERLAY_SOURCE_ID, {
        type: 'raster',
        tiles: [url],
        tileSize: 256,
        minzoom: 10,
        maxzoom: 22,
    });
    map.addLayer({
        id: OVERLAY_LAYER_ID,
        type: 'raster',
        source: OVERLAY_SOURCE_ID,
    });
}

type MarkerPosition = {
    img?: [number, number];
    map?: LngLat;
};

export default function EditProjectPage() {
    // create ref for the map div
    const mapRef = useRef<HTMLDivElement | null>(null);
    const imgRef = useRef<HTMLDivElement | null>(null);
    const imgFileInputRef = useRef<HTMLInputElement | null>(null);

    const [confDirHandle, setConfDirHandle] = useState<FileSystemDirectoryHandle | undefined>(
        undefined,
    );

    const [imgUrl, setImgUrl] = useState<string | undefined>(undefined);

    const [markerPositions, setMarkerPositions] = useState<Map<number, MarkerPosition>>(new Map());

    const mapInstanceRef = useRef<MapLibreMap | null>(null);
    const transformRef = useRef<ReactZoomPanPinchRef | null>(null);
    const isInitialMapStyleRef = useRef(true);
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [mapStyle, setMapStyle] = useState<string>(
        () => localStorage.getItem(MAP_STYLE_STORAGE_KEY) || DEFAULT_MAP_STYLE,
    );
    const [overlayTilesUrl, setOverlayTilesUrl] = useState<string>(
        () => localStorage.getItem(OVERLAY_TILES_STORAGE_KEY) ?? '',
    );
    // Read from the map's style.load handler, which is registered only once.
    const overlayTilesUrlRef = useRef(overlayTilesUrl);

    const openDataDirWindow = async () => {
        const dirPickOpts: DirectoryPickerOptions = {
            mode: 'readwrite',
        };

        const dirHandle = await window.showDirectoryPicker(dirPickOpts);
        await set('workingDirectory', dirHandle);
        setConfDirHandle(dirHandle);
    };

    const closeDataDir = async () => {
        await del('workingDirectory');
        setConfDirHandle(undefined);
        setImgUrl(undefined);
        setMarkerPositions(new Map());
        DataProvider.getInstance().clear();
    };

    const openDataDir = async (dirHandle: FileSystemDirectoryHandle) => {
        for await (const entry of dirHandle.values()) {
            if (entry.kind === 'file' && entry.name == 'config.json') {
                await openConfig(entry);
            }
            if (entry.kind === 'file' && entry.name == 'image.png') {
                await openImg(await entry.getFile());
            }
        }
    };

    const openConfig = async (config: FileSystemFileHandle) => {
        const file = await config.getFile();
        const contents = await file.text();
        const data = JSON.parse(contents);
        const project = Project.of(data);
        console.log(project);

        project.coordinates.forEach((coord, index) => {
            if (coord.img.x !== 0 || coord.img.y !== 0) {
                DataProvider.getInstance().setImgCoords(index + 1, [coord.img.x, coord.img.y]);
            }
            if (coord.map.latitude !== 0 || coord.map.longitude !== 0) {
                DataProvider.getInstance().setMapCoords(
                    index + 1,
                    new LngLat(coord.map.longitude, coord.map.latitude),
                );
            }
        });
    };

    const openImg = async (file: File) => {
        const url = URL.createObjectURL(file);
        setImgUrl(url);
    };

    useEffect(() => {
        if (confDirHandle) {
            void openDataDir(confDirHandle);
        }
    }, [confDirHandle]);

    const uploadImage = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) {
            return;
        }

        if (confDirHandle) {
            const fileHandle = await confDirHandle.getFileHandle('image.png', { create: true });
            const writable = await fileHandle.createWritable();
            await writable.write(file);
            await writable.close();
            fileHandle.getFile().then((file) => {
                openImg(file);
            });
        }
    };

    const saveConfig = () => {
        let m_data: ICoordinatePair[] = [];

        if (!imgRef.current) {
            console.error("Element with ID 'imageBox' not found in the DOM.");
            return; // Exit the function early to prevent further errors
        }
        if (!confDirHandle) {
            console.log('No configuration directory selected.');
            return;
        }

        for (let i = 1; i <= 4; i++) {
            let img_data = DataProvider.getInstance().getAllImgCoords().get(i);
            let map_data = DataProvider.getInstance().getAllMapCoords().get(i);
            if (!img_data && !map_data) {
                continue;
            }
            if (!img_data) {
                img_data = [0, 0];
            }
            if (!map_data) {
                map_data = new LngLat(0, 0);
            }

            let data: ICoordinatePair = {
                img: {
                    x: img_data[0],
                    y: img_data[1],
                },
                map: {
                    latitude: map_data.lat,
                    longitude: map_data.lng,
                },
            };
            m_data.push(data);
        }
        let pg = new Project({
            id: '',
            name: 'Test',
            description: 'Test description',
            coordinates: m_data,
            min_zoom: 10,
            max_zoom: 14,
            img_scale: {
                width: imgRef.current.clientWidth,
                height: imgRef.current.clientHeight,
            },
        });

        confDirHandle.getFileHandle('config.json', { create: true }).then((fileHandle) => {
            fileHandle.createWritable().then((writable) => {
                writable.write(JSON.stringify(pg.toIProject())).then(() => {
                    writable.close();
                });
            });
        });
    };

    /**
     * Zooms the map and the image in on the given marker, wherever it has been placed.
     */
    const focusMarker = (id: number) => {
        const position = markerPositions.get(id);

        const map = mapInstanceRef.current;
        if (map && position?.map) {
            map.flyTo({
                center: position.map,
                zoom: Math.max(map.getZoom(), FOCUS_MAP_ZOOM),
                duration: FOCUS_ANIMATION_MS,
            });
        }

        const transform = transformRef.current;
        const wrapper = transform?.instance.wrapperComponent;
        if (transform && wrapper && position?.img) {
            // Image coordinates are untransformed layer pixels; center that point in the viewport.
            const scale = Math.min(
                Math.max(transform.state.scale, FOCUS_IMAGE_SCALE),
                transform.instance.setup.maxScale,
            );
            const [x, y] = position.img;
            transform.setTransform(
                wrapper.clientWidth / 2 - x * scale,
                wrapper.clientHeight / 2 - y * scale,
                scale,
                FOCUS_ANIMATION_MS,
            );
        }
    };

    useEffect(() => {
        get('workingDirectory').then((fileHandleOrUndefined) => {
            if (fileHandleOrUndefined) {
                const dirHandle = fileHandleOrUndefined as FileSystemDirectoryHandle;
                setConfDirHandle(dirHandle);
            }
        });

        const updatePosition = (id: number, update: Partial<MarkerPosition>) => {
            setMarkerPositions((prev) => {
                const next = new Map(prev);
                next.set(id, { ...next.get(id), ...update });
                return next;
            });
        };

        MARKER_IDS.forEach((id) => {
            const existingImg = DataProvider.getInstance().getImgCoords(id);
            const existingMap = DataProvider.getInstance().getMapCoords(id);
            if (existingImg || existingMap) {
                updatePosition(id, { img: existingImg, map: existingMap });
            }

            DataProvider.getInstance().addListener(`imgCoordsUpdated-${id}`, (data) => {
                updatePosition(id, { img: data.coords });
            });
            DataProvider.getInstance().addListener(`mapCoordsUpdated-${id}`, (data) => {
                updatePosition(id, { map: data.coords });
            });
        });
    }, []);

    useEffect(() => {
        if (mapRef.current) {
            if (!mapRef.current.className.includes('maplibregl-map')) {
                const map = new MapLibreMap({
                    container: 'map',
                    style: mapStyle,
                    center: localStorage.getItem('mapCenter')
                        ? JSON.parse(localStorage.getItem('mapCenter')!)
                        : [7.1532, 50.7427],
                    zoom: localStorage.getItem('mapZoom')
                        ? JSON.parse(localStorage.getItem('mapZoom')!)
                        : 12,
                });
                map.on('move', () => {
                    localStorage.setItem('mapCenter', JSON.stringify(map.getCenter()));
                    localStorage.setItem('mapZoom', JSON.stringify(map.getZoom()));
                });
                map.on('style.load', () => {
                    applyOverlayTiles(map, overlayTilesUrlRef.current);
                });
                mapInstanceRef.current = map;
                new MapController(map);
                new MapContextMenu(map);
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mapRef]);

    useEffect(() => {
        if (isInitialMapStyleRef.current) {
            isInitialMapStyleRef.current = false;
            return;
        }
        localStorage.setItem(MAP_STYLE_STORAGE_KEY, mapStyle);
        mapInstanceRef.current?.setStyle(mapStyle);
    }, [mapStyle]);

    useEffect(() => {
        if (overlayTilesUrlRef.current === overlayTilesUrl) {
            return;
        }
        overlayTilesUrlRef.current = overlayTilesUrl;
        localStorage.setItem(OVERLAY_TILES_STORAGE_KEY, overlayTilesUrl);
        const map = mapInstanceRef.current;
        if (map?.isStyleLoaded()) {
            applyOverlayTiles(map, overlayTilesUrl);
        }
    }, [overlayTilesUrl]);

    const saveMapSettings = (settings: MapSettings) => {
        setMapStyle(settings.mapStyle);
        setOverlayTilesUrl(settings.overlayTilesUrl);
    };

    useEffect(() => {
        if (imgRef.current) {
            new ImageController(imgRef.current);
            new ImageContextMenu(imgRef.current);
        }
    }, [imgRef]);

    return (
        <>
            <div className="split-container">
                <div className="split-half">
                    <div id="map" ref={mapRef}></div>
                </div>
                <div id="imgHalf" className="split-half image-container">
                    <TransformWrapper
                        ref={transformRef}
                        onTransform={(_ref, state) => {
                            imgRef.current?.style.setProperty(
                                '--marker-scale',
                                String(state.scale),
                            );
                        }}
                    >
                        <TransformComponent>
                            <div ref={imgRef} className="image-marker-layer">
                                <img id="imgImage" alt="" src={imgUrl} />
                            </div>
                        </TransformComponent>
                    </TransformWrapper>
                </div>
            </div>
            <div className={'controlButtonBox'}>
                {confDirHandle ? (
                    <>
                        <button onClick={saveConfig} disabled={!confDirHandle}>
                            Save
                        </button>
                        <button onClick={() => imgFileInputRef.current?.click()}>
                            Upload Image
                        </button>
                        <input
                            ref={imgFileInputRef}
                            type="file"
                            accept="image/*"
                            style={{ display: 'none' }}
                            onChange={uploadImage}
                        />
                        <button onClick={closeDataDir}>Close Data Directory</button>
                    </>
                ) : (
                    <button onClick={openDataDirWindow}>Open Data Directory</button>
                )}
                <button onClick={() => setSettingsOpen(true)}>Settings</button>
            </div>

            <MapSettingsDialog
                open={settingsOpen}
                settings={{ mapStyle, overlayTilesUrl }}
                onClose={() => setSettingsOpen(false)}
                onSave={saveMapSettings}
            />

            <Paper elevation={3} className="markerPositionsBox">
                <Typography variant="subtitle2" sx={{ p: 1, pb: 0 }}>
                    Marker Positions
                </Typography>
                <TableContainer>
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell>#</TableCell>
                                <TableCell>Image (x, y)</TableCell>
                                <TableCell>Map (lat, lng)</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {MARKER_IDS.map((id) => {
                                const position = markerPositions.get(id);
                                return (
                                    <TableRow
                                        key={id}
                                        hover
                                        onClick={() => focusMarker(id)}
                                        sx={{
                                            cursor:
                                                position?.img || position?.map
                                                    ? 'pointer'
                                                    : 'default',
                                        }}
                                    >
                                        <TableCell>
                                            <Box
                                                sx={{
                                                    width: 12,
                                                    height: 12,
                                                    borderRadius: '50%',
                                                    backgroundColor: MARKER_COLORS[id],
                                                }}
                                            />
                                        </TableCell>
                                        <TableCell>
                                            {position?.img
                                                ? `${position.img[0].toFixed(1)}, ${position.img[1].toFixed(1)}`
                                                : '—'}
                                        </TableCell>
                                        <TableCell>
                                            {position?.map
                                                ? `${position.map.lat.toFixed(6)}, ${position.map.lng.toFixed(6)}`
                                                : '—'}
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                </TableContainer>
            </Paper>

            <Typography variant="caption" className="copyrightNotice">
                © {CURRENT_YEAR} Nils Witt
            </Typography>
        </>
    );
}
