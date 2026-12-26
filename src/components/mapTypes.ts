import {
  CalculatedRoute,
  CheckInRecord,
  EvacuationCenter,
  GeoPoint,
  HazardZone,
  MapLayerVisibility,
  RoadNode,
  RoadSegment,
  UserRole,
} from '../types/models';

export interface ELikasMapProps {
  role: UserRole;
  userLocation: GeoPoint;
  roadNodes: RoadNode[];
  roadSegments: RoadSegment[];
  hazards: HazardZone[];
  centers: EvacuationCenter[];
  calculatedRoute: CalculatedRoute | null;
  checkIns: CheckInRecord[];
  layers: MapLayerVisibility;
  isOfflineMode: boolean;
  height?: number;
  onSelectCenter?: (centerId: string) => void;
  onSelectRoad?: (segmentId: string) => void;
  onMapClickLocation?: (point: GeoPoint) => void;
}
