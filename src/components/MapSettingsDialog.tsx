import { useState } from 'react';
import {
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    MenuItem,
    Stack,
    TextField,
} from '@mui/material';

export const MAP_STYLE_PRESETS = [
    {
        label: 'BasemapDE',
        value: 'https://sgx.geodatenzentrum.de/gdz_basemapde_vektor/styles/bm_web_col.json',
    },
    {
        label: 'MapLibre Demo',
        value: 'https://demotiles.maplibre.org/style.json',
    },
];

const CUSTOM_VALUE = '__custom__';

export type MapSettings = {
    mapStyle: string;
    overlayTilesUrl: string;
};

type MapSettingsDialogProps = {
    open: boolean;
    settings: MapSettings;
    onClose: () => void;
    onSave: (settings: MapSettings) => void;
};

export default function MapSettingsDialog({
    open,
    settings,
    onClose,
    onSave,
}: MapSettingsDialogProps) {
    const [styleUrl, setStyleUrl] = useState(settings.mapStyle);
    const [overlayTilesUrl, setOverlayTilesUrl] = useState(settings.overlayTilesUrl);

    const matchingPreset = MAP_STYLE_PRESETS.find((preset) => preset.value === styleUrl);
    const selectValue = matchingPreset ? matchingPreset.value : CUSTOM_VALUE;

    const handlePresetChange = (value: string) => {
        if (value !== CUSTOM_VALUE) {
            setStyleUrl(value);
        }
    };

    const handleClose = () => {
        setStyleUrl(settings.mapStyle);
        setOverlayTilesUrl(settings.overlayTilesUrl);
        onClose();
    };

    const handleSave = () => {
        if (!styleUrl.trim()) {
            return;
        }
        onSave({ mapStyle: styleUrl.trim(), overlayTilesUrl: overlayTilesUrl.trim() });
        onClose();
    };

    return (
        <Dialog open={open} onClose={handleClose} fullWidth maxWidth="sm">
            <DialogTitle>Map Settings</DialogTitle>
            <DialogContent>
                <Stack spacing={2} sx={{ mt: 1 }}>
                    <TextField
                        select
                        label="Map style preset"
                        value={selectValue}
                        onChange={(event) => handlePresetChange(event.target.value)}
                        fullWidth
                    >
                        {MAP_STYLE_PRESETS.map((preset) => (
                            <MenuItem key={preset.value} value={preset.value}>
                                {preset.label}
                            </MenuItem>
                        ))}
                        <MenuItem value={CUSTOM_VALUE}>Custom</MenuItem>
                    </TextField>
                    <TextField
                        label="Map style URL"
                        value={styleUrl}
                        onChange={(event) => setStyleUrl(event.target.value)}
                        placeholder="https://example.com/style.json"
                        fullWidth
                    />
                    <TextField
                        label="Overlay tile URL (optional)"
                        value={overlayTilesUrl}
                        onChange={(event) => setOverlayTilesUrl(event.target.value)}
                        placeholder="http://localhost:8080/{z}/{x}/{y}.png"
                        helperText="Raster tiles drawn on top of the map. Leave empty to disable."
                        fullWidth
                    />
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button onClick={handleClose}>Cancel</Button>
                <Button onClick={handleSave} variant="contained">
                    Save
                </Button>
            </DialogActions>
        </Dialog>
    );
}
