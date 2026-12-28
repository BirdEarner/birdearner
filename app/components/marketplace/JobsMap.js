import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  StyleSheet,
  Platform,
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import MapView, { PROVIDER_GOOGLE, Marker, Circle } from 'react-native-maps';
import { Briefcase, Crosshair } from 'phosphor-react-native';
import { MARKETPLACE_CONSTANTS } from '../../utils/marketplaceUtils';

const JobsMap = ({
  location,
  distance,
  jobs,
  mapRef,
  onMyLocationPress,
  locating = false,
}) => {
  // Own ref so the map can re-center itself, forwarded to the parent when given
  const localMapRef = useRef(null);
  const [isMapReady, setIsMapReady] = useState(false);
  const [isLocating, setIsLocating] = useState(false);

  const setMapRef = useCallback(
    (ref) => {
      localMapRef.current = ref;
      if (mapRef) mapRef.current = ref;
    },
    [mapRef]
  );

  const region = location
    ? {
        latitude: location.latitude,
        longitude: location.longitude,
        ...MARKETPLACE_CONSTANTS.ZOOM_REGION,
      }
    : MARKETPLACE_CONSTANTS.DEFAULT_REGION;

  const centerOn = useCallback((coords) => {
    if (!coords || !localMapRef.current) return;
    localMapRef.current.animateToRegion(
      {
        latitude: coords.latitude,
        longitude: coords.longitude,
        ...MARKETPLACE_CONSTANTS.ZOOM_REGION,
      },
      350 // smooth re-center
    );
  }, []);

  const latitude = location ? location.latitude : null;
  const longitude = location ? location.longitude : null;

  // Follow the user as soon as the map is ready and whenever the fix changes
  useEffect(() => {
    if (!isMapReady || latitude === null || longitude === null) return;
    centerOn({ latitude, longitude });
  }, [isMapReady, latitude, longitude, centerOn]);

  const isBusy = isLocating || locating;

  /** "Where am I": re-center on the user (fetching a fresh fix when missing). */
  const handleLocatePress = useCallback(async () => {
    if (isBusy) return;

    let target = location;

    if (!target && onMyLocationPress) {
      setIsLocating(true);
      try {
        target = (await onMyLocationPress()) || null;
      } finally {
        setIsLocating(false);
      }
    }

    if (target) centerOn(target);
  }, [isBusy, location, onMyLocationPress, centerOn]);

  // Custom colors for map circle matching the UI
  const CIRCLE_STROKE = "#762BAD";
  const CIRCLE_FILL = "rgba(118, 43, 173, 0.1)";

  // Helper to get color based on priority
  const getMarkerColor = (priority) => {
    switch (priority) {
      case 'Immediate': return "#FF3B30"; // Red/Pink
      case 'High': return "#FFCC00"; // Yellow/Orange
      default: return "#762BAD"; // Default purple
    }
  };

  const renderJobMarkers = (jobList, priority) => {
    const markerColor = getMarkerColor(priority);

    return jobList.map((job, index) =>
      job.latitude && job.longitude ? (
        <Marker
          key={`${priority.toLowerCase()}-${job.id}-${index}`}
          coordinate={{
            latitude: parseFloat(job.latitude),
            longitude: parseFloat(job.longitude),
          }}
          tracksViewChanges={false} // Performance optimization for custom markers
        >
          <View style={styles.customMarkerContainer}>
            <View style={styles.markerBubble}>
              <View style={[styles.iconContainer, { backgroundColor: markerColor }]}>
                <Briefcase size={12} color="#FFF" weight="fill" />
              </View>
              {job.title && (
                <Text style={[styles.markerText, { color: markerColor }]} numberOfLines={2}>
                  {job.title}
                </Text>
              )}
            </View>
            <View style={[styles.markerTriangle, { borderTopColor: '#FFF' }]} />
            <View style={[styles.markerDot, { backgroundColor: markerColor }]} />
          </View>
        </Marker>
      ) : null
    );
  };

  return (
    <View style={styles.mapContainer}>
      <MapView
        style={styles.map}
        provider={Platform.OS === "android" ? PROVIDER_GOOGLE : undefined}
        showsMyLocationButton={false} // replaced by our own "my location" button
        ref={setMapRef}
        onMapReady={() => setIsMapReady(true)}
        onError={(e) => {
          console.error("Map error:", e.nativeEvent);
        }}
        initialRegion={region}
      >
        {/* User location circle */}
        {location && (
          <Circle
            key={(location.latitude + location.longitude).toString()}
            center={{
              latitude: location.latitude,
              longitude: location.longitude,
            }}
            radius={distance * 1000}
            strokeWidth={1.5}
            strokeColor={CIRCLE_STROKE}
            fillColor={CIRCLE_FILL}
          />
        )}

        {/* "You are here" dot at the centre of the radius */}
        {location && (
          <Marker
            key={`me-${location.latitude}-${location.longitude}`}
            coordinate={{
              latitude: location.latitude,
              longitude: location.longitude,
            }}
            anchor={{ x: 0.5, y: 0.5 }}
            tracksViewChanges={false}
          >
            <View style={styles.userDotRing} pointerEvents="none">
              <View style={styles.userDot} />
            </View>
          </Marker>
        )}

        {/* Job markers by priority */}
        {renderJobMarkers(jobs.Immediate, 'Immediate')}
        {renderJobMarkers(jobs.High, 'High')}
        {renderJobMarkers(jobs.Standard, 'Standard')}
      </MapView>

      {/* Go to my location */}
      <TouchableOpacity
        style={[styles.locateButton, isBusy && styles.locateButtonBusy]}
        onPress={handleLocatePress}
        disabled={isBusy}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel="Go to my location"
        accessibilityHint="Re-centers the map on your current location"
      >
        {isBusy ? (
          <ActivityIndicator size="small" color="#762BAD" />
        ) : (
          <Crosshair size={22} color="#762BAD" weight="bold" />
        )}
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  mapContainer: {
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 20,
    backgroundColor: '#E5E5EA',
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  map: {
    width: "100%",
    height: MARKETPLACE_CONSTANTS.MAP_HEIGHT || 300,
  },
  customMarkerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  markerBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 3,
    maxWidth: 120, // Keep title contained
  },
  iconContainer: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  markerText: {
    fontSize: 10,
    fontWeight: 'bold',
    flexShrink: 1,
  },
  markerTriangle: {
    width: 0,
    height: 0,
    backgroundColor: "transparent",
    borderStyle: "solid",
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 8,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    marginTop: -1, // Overlap slightly to fix gaps
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 1,
  },
  markerDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 2,
  },
  userDotRing: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    borderWidth: 2,
    borderColor: "#762BAD",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
    elevation: 4,
  },
  userDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#762BAD",
  },
  locateButton: {
    position: "absolute",
    right: 10,
    bottom: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#E5E5EA",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  locateButtonBusy: {
    opacity: 0.9,
  },
});

export default JobsMap;