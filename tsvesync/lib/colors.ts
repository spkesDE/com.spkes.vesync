export type RGB = { red: number; green: number; blue: number };
export type HSV = { hue: number; saturation: number; value: number };

/** Hue 0-360, saturation and value 0-100. Returns red, green and blue 0-255. */
export function hsvToRgb(hue: number, saturation: number, value: number): RGB {
    const v = value / 100;
    const c = v * (saturation / 100);
    const h = (hue % 360) / 60;
    const x = c * (1 - Math.abs((h % 2) - 1));
    const m = v - c;
    const [r, g, b] = h < 1 ? [c, x, 0]
        : h < 2 ? [x, c, 0]
        : h < 3 ? [0, c, x]
        : h < 4 ? [0, x, c]
        : h < 5 ? [x, 0, c]
        : [c, 0, x];
    return {
        red: Math.round((r + m) * 255),
        green: Math.round((g + m) * 255),
        blue: Math.round((b + m) * 255),
    };
}

/** Red, green and blue 0-255. Returns hue 0-360, saturation and value 0-100. */
export function rgbToHsv(red: number, green: number, blue: number): HSV {
    const r = red / 255;
    const g = green / 255;
    const b = blue / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;
    let sector = 0;
    if (delta !== 0) {
        if (max === r) sector = ((g - b) / delta) % 6;
        else if (max === g) sector = (b - r) / delta + 2;
        else sector = (r - g) / delta + 4;
    }
    return {
        hue: (sector * 60 + 360) % 360,
        saturation: max === 0 ? 0 : (delta / max) * 100,
        value: max * 100,
    };
}
