import type {
  CalculatedRoute,
  EvacuationCenter,
  GeoPoint,
  HazardZone,
  MapLayerVisibility,
  RoadNode,
  RoadSegment,
} from '../types/models';
import type { Prepared3DScene } from './map3d/scene3dEngine';

export interface ELikasMapProps {
  userLocation: GeoPoint | null;
  userLocationLabel?: string;
  roadNodes: RoadNode[];
  roadSegments: RoadSegment[];
  hazards: HazardZone[];
  centers: EvacuationCenter[];
  calculatedRoute: CalculatedRoute | null;
  layers: MapLayerVisibility;
  isOffline: boolean;
  isDemoMode: boolean;
  height?: number;
  selectedHazardId?: string | null;
  onSelectCenter?: (centerId: string) => void;
  onSelectHazard?: (hazardId: string) => void;
  onMapClickLocation?: (point: GeoPoint) => void;
}

export interface ELikasMap3DProps extends ELikasMapProps {
  /** Optional precomputed 3D scene shared with parent inspector & accessible list. */
  preparedScene?: Prepared3DScene;
}
