import { AbstractZoomAltitudeConverter, WebMercatorZoomAltitudeConverter } from '@mapconductor/js-sdk-core';

/**
 * MapKit JS の `cameraDistance` と、ビューポート**幅**に写る地表距離の比。
 *
 * MapKit JS は水平画角を固定してカメラを置く。地表スパン（中心緯度の meter/px ×
 * 幅 px）を `cameraDistance` で割った値は、ズーム・ビューポート高さ・縦横比に
 * よらず一定（≈ 2·tan(30°)、水平画角 60° 弱）。
 *
 * 実測（2026-12-08, MapKit JS 5.x, Chrome）: `map.region` で Google のズームを当て、
 * 生きた投影から測った地表スパン幅 / `cameraDistance` を取った。
 * - 幅 300〜800px・高さ 300〜800px（縦長・横長・正方形）で 1.1609 のまま不変
 * - 緯度 0°→75° で 1.1625→1.1520 とわずかに動く（±0.006 ズームレベル）。中央値を採る
 * - ズーム 4/10/16 で不変
 */
const MAPKIT_JS_GROUND_SPAN_PER_DISTANCE = 1.158;

/**
 * 統一ズーム（Google Maps 基準・256px タイル）⇄ 高度の変換。
 *
 * MapKit JS はカメラを `cameraDistance`（地図中心の上空にあるカメラの高さ、メートル）で
 * 表す。Google のズーム z で画面に写る地表の meter/px は
 * `WEB_MERCATOR_INITIAL_MPP_256 · cos(lat) / 2^z` で、MapKit JS はそれを幅いっぱいに
 * 広げる距離にカメラを置くので
 *
 * ```
 * cameraDistance = WEB_MERCATOR_INITIAL_MPP_256 · widthPx / K · cos(lat) / 2^z
 * ```
 *
 * となる（K = {@link MAPKIT_JS_GROUND_SPAN_PER_DISTANCE}）。距離が**ビューポート幅に比例**
 * するので、定数の zoom0Altitude では幅の違う地図で Google とズームが合わない
 * （camera-sync の 342px 幅ペインで約 1.9 レベル引いていた）。
 *
 * 幅はプロバイダが {@link setViewportWidthProvider} で渡す。幅が分からない間
 * （レイアウト前・単体利用）は従来どおり定数 `zoom0Altitude` で近似する。
 */
export class MapKitZoomAltitudeConverter extends WebMercatorZoomAltitudeConverter {
    /** Matches the native `MapKitZoomAltitudeConverter` default. */
    static readonly MAPKIT_OPTIMIZED_ZOOM0_ALTITUDE = 171_319_879.0;

    private viewportWidthProvider: (() => number | null | undefined) | null = null;

    constructor(zoom0Altitude = MapKitZoomAltitudeConverter.MAPKIT_OPTIMIZED_ZOOM0_ALTITUDE) {
        super(zoom0Altitude, 0.0);
    }

    /**
     * 地図要素の幅（CSS px）を返す関数を登録する。距離はこの幅に比例する。
     * 0 や null を返す間は定数 `zoom0Altitude` にフォールバックする。
     *
     * @internal
     */
    setViewportWidthProvider(provider: (() => number | null | undefined) | null): void {
        this.viewportWidthProvider = provider;
    }

    /** ズーム 0・赤道での `cameraDistance`。幅が分かればそこから導く。 */
    private effectiveZoom0Altitude(): number {
        const width = this.viewportWidthProvider?.();
        if (width != null && Number.isFinite(width) && width > 0) {
            return (AbstractZoomAltitudeConverter.WEB_MERCATOR_INITIAL_MPP_256 * width) / MAPKIT_JS_GROUND_SPAN_PER_DISTANCE;
        }
        return this.zoom0Altitude;
    }

    /** 定数 `zoom0Altitude` で計算する親の式に掛ける倍率。 */
    private viewportScale(): number {
        return this.effectiveZoom0Altitude() / this.zoom0Altitude;
    }

    override zoomLevelToAltitude(params: { zoomLevel: number; latitude: number; tilt: number }): number {
        return clampAltitude(super.zoomLevelToAltitude(params) * this.viewportScale());
    }

    override altitudeToZoomLevel({ altitude, latitude, tilt }: { altitude: number; latitude: number; tilt: number }): number {
        return super.altitudeToZoomLevel({ altitude: altitude / this.viewportScale(), latitude, tilt });
    }
}

function clampAltitude(altitude: number): number {
    return Math.min(
        Math.max(altitude, AbstractZoomAltitudeConverter.MIN_ALTITUDE),
        AbstractZoomAltitudeConverter.MAX_ALTITUDE,
    );
}
