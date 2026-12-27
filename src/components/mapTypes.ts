import type {
  CalculatedRoute,
  EvacuationCenter,
  GeoPoint,
  HazardZone,
  MapLayerVisibility,
  RoadNode,
  RoadSegment,
} from '../types/models';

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
  onSelectCenter?: (centerId: string) => void;
  onMapClickLocation?: (point: GeoPoint) => void;
}
