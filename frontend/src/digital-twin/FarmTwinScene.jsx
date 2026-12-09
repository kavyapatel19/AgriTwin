import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Html, Sky } from '@react-three/drei';

export const TWIN_MODES = [
  { id: 'normal', label: 'Normal Farm View' },
  { id: 'moisture', label: 'Soil Moisture View' },
  { id: 'health', label: 'Crop Health View' },
  { id: 'temperature', label: 'Temperature View' },
  { id: 'irrigation', label: 'Irrigation View' },
  { id: 'risk', label: 'Risk Detection View' },
];

function getZoneColor(zone, mode) {
  const t = zone.twinState || {};
  const m = t.soilMoisture ?? 50;
  const h = t.cropHealthScore ?? 85;
  const temp = t.airTemperature ?? 28;
  const risk = t.riskLevel || 'low';

  if (mode === 'moisture') {
    if (m < 28) return '#DC2626';
    if (m < 44) return '#F59E0B';
    if (m <= 72) return '#059669';
    return '#2563EB';
  }
  if (mode === 'health') {
    if (h < 62) return '#DC2626';
    if (h < 78) return '#F59E0B';
    return '#166534';
  }
  if (mode === 'temperature') {
    if (temp >= 34) return '#DC2626';
    if (temp >= 28) return '#F59E0B';
    return '#0D9488';
  }
  if (mode === 'irrigation') {
    if (zone.irrigationConfig?.valveOpen) return '#2563EB';
    if (m < (zone.irrigationConfig?.targetMoisturePct || 55) - 10) return '#F59E0B';
    return '#059669';
  }
  if (mode === 'risk') {
    if (risk === 'high') return '#DC2626';
    if (risk === 'moderate') return '#F59E0B';
    return '#16A34A';
  }
  return '#5C4033';
}

function getCropColor(zone, mode) {
  if (mode !== 'normal') return getZoneColor(zone, mode);
  const h = zone.twinState?.cropHealthScore ?? 85;
  if (h < 62) return '#A16207';
  if (h < 76) return '#65A30D';
  return '#15803D';
}

function CropRows({ zone, mode }) {
  const cropType = (zone.cropType || '').toLowerCase();
  const color = getCropColor(zone, mode);
  const rows = [-3, -1.5, 0, 1.5, 3];
  const cols = [-3, -1.5, 0, 1.5, 3];

  const isTall = cropType.includes('maize') || cropType.includes('corn');
  const isCotton = cropType.includes('cotton');
  const isWheat = cropType.includes('wheat');

  return (
    <group position={[0, 0.2, 0]}>
      {rows.map((rz, rIdx) =>
        cols.map((cx, cIdx) => {
          if (isTall) {
            return (
              <mesh key={`${rIdx}-${cIdx}`} position={[cx, 0.75, rz]} castShadow>
                <cylinderGeometry args={[0.09, 0.14, 1.5, 6]} />
                <meshStandardMaterial color={color} />
              </mesh>
            );
          }
          if (isWheat) {
            return (
              <mesh key={`${rIdx}-${cIdx}`} position={[cx, 0.45, rz]} castShadow>
                <coneGeometry args={[0.24, 0.9, 6]} />
                <meshStandardMaterial color={mode === 'normal' ? '#CA8A04' : color} />
              </mesh>
            );
          }
          if (isCotton) {
            return (
              <group key={`${rIdx}-${cIdx}`} position={[cx, 0.35, rz]}>
                <mesh castShadow>
                  <dodecahedronGeometry args={[0.32, 0]} />
                  <meshStandardMaterial color={color} />
                </mesh>
                {mode === 'normal' && (
                  <mesh position={[0.1, 0.25, 0.05]}>
                    <sphereGeometry args={[0.1, 6, 6]} />
                    <meshStandardMaterial color="#F8FAFC" />
                  </mesh>
                )}
              </group>
            );
          }
          return (
            <mesh key={`${rIdx}-${cIdx}`} position={[cx, 0.28, rz]} castShadow>
              <sphereGeometry args={[0.28, 7, 6]} />
              <meshStandardMaterial color={color} />
            </mesh>
          );
        })
      )}
    </group>
  );
}

function SensorBeacon({ sensorStatus = 'online', onClick }) {
  const pulseRef = useRef();
  useFrame(({ clock }) => {
    if (pulseRef.current) {
      const s = 1 + Math.sin(clock.getElapsedTime() * 3) * 0.18;
      pulseRef.current.scale.set(s, s, s);
    }
  });

  const beaconColor =
    sensorStatus === 'offline' ? '#DC2626' : sensorStatus === 'warning' ? '#F59E0B' : '#84CC16';

  return (
    <group position={[3.8, 0.2, -3.8]} onClick={onClick}>
      <mesh position={[0, 0.9, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.06, 1.8, 8]} />
        <meshStandardMaterial color="#475569" metalness={0.5} />
      </mesh>
      <mesh ref={pulseRef} position={[0, 1.85, 0]}>
        <sphereGeometry args={[0.22, 12, 12]} />
        <meshStandardMaterial color={beaconColor} emissive={beaconColor} emissiveIntensity={0.85} />
      </mesh>
    </group>
  );
}

function ZonePlot({ zone, position, mode, isSelected, sensorStatus, onSelect }) {
  const soilColor = getZoneColor(zone, mode);
  const valveActive = zone.irrigationConfig?.valveOpen || mode === 'irrigation';

  return (
    <group position={position}>
      {/* Raised Timber / Field Curb Frame */}
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <boxGeometry args={[9.5, 0.24, 9.5]} />
        <meshStandardMaterial color={isSelected ? '#84CC16' : '#78716C'} roughness={0.9} />
      </mesh>

      {/* Soil Plot Base */}
      <mesh
        position={[0, 0.14, 0]}
        receiveShadow
        castShadow
        onPointerOver={() => {
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(zone);
        }}
      >
        <boxGeometry args={[9.15, 0.28, 9.15]} />
        <meshStandardMaterial
          color={soilColor}
          roughness={0.85}
          emissive={isSelected ? '#84CC16' : '#000000'}
          emissiveIntensity={isSelected ? 0.22 : 0}
        />
      </mesh>

      {/* Crop Geometry */}
      <CropRows zone={zone} mode={mode} />

      {/* Lateral Irrigation Pipe */}
      <mesh position={[0, 0.3, -4.1]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.08, 0.08, 8.8, 8]} />
        <meshStandardMaterial
          color={valveActive ? '#38BDF8' : '#64748B'}
          emissive={zone.irrigationConfig?.valveOpen ? '#0284C7' : '#000000'}
          emissiveIntensity={0.6}
        />
      </mesh>

      {/* IoT Sensor Marker */}
      <SensorBeacon sensorStatus={sensorStatus} onClick={(e) => { e.stopPropagation(); onSelect(zone); }} />

      {/* Floating Zone Label */}
      <Html position={[0, 2.5, 0]} center distanceFactor={24} style={{ pointerEvents: 'none' }}>
        <div
          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold shadow-md whitespace-nowrap border ${
            isSelected
              ? 'bg-[#166534] text-white border-[#84CC16]'
              : 'bg-white/95 text-[#1E293B] border-slate-200'
          }`}
        >
          <span>{zone.name}</span>
          <span className="ml-1.5 opacity-85 tabular-nums">
            {mode === 'temperature'
              ? `${zone.twinState?.airTemperature ?? '-'}°C`
              : mode === 'health'
              ? `${zone.twinState?.cropHealthScore ?? '-'}%`
              : `${zone.twinState?.soilMoisture ?? '-'}%`}
          </span>
        </div>
      </Html>
    </group>
  );
}

function WaterTank({ levelPct = 75 }) {
  const fillHeight = Math.max(0.2, (levelPct / 100) * 2.4);
  return (
    <group position={[-13.5, 0, -10]}>
      <mesh position={[0, 0.7, 0]} castShadow>
        <cylinderGeometry args={[1.4, 1.6, 1.4, 12]} />
        <meshStandardMaterial color="#475569" metalness={0.4} />
      </mesh>
      <mesh position={[0, 2.7, 0]} castShadow>
        <cylinderGeometry args={[1.45, 1.45, 2.6, 18]} />
        <meshStandardMaterial color="#E2E8F0" transparent opacity={0.45} />
      </mesh>
      <mesh position={[0, 1.4 + fillHeight / 2, 0]}>
        <cylinderGeometry args={[1.32, 1.32, fillHeight, 18]} />
        <meshStandardMaterial color="#0284C7" emissive="#0369A1" emissiveIntensity={0.2} />
      </mesh>
      <Html position={[0, 4.4, 0]} center distanceFactor={24} style={{ pointerEvents: 'none' }}>
        <div className="px-2 py-0.5 rounded bg-sky-700 text-white text-[10px] font-semibold whitespace-nowrap shadow">
          Tank: {Math.round(levelPct)}%
        </div>
      </Html>
    </group>
  );
}

function WeatherStationMast() {
  const vaneRef = useRef();
  useFrame(({ clock }) => {
    if (vaneRef.current) {
      vaneRef.current.rotation.y = clock.getElapsedTime() * 1.4;
    }
  });
  return (
    <group position={[13.5, 0, -10]}>
      <mesh position={[0, 1.8, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.1, 3.6, 8]} />
        <meshStandardMaterial color="#64748B" metalness={0.5} />
      </mesh>
      <mesh position={[0, 2.3, 0.25]} rotation={[0.45, 0, 0]}>
        <boxGeometry args={[0.9, 0.05, 0.6]} />
        <meshStandardMaterial color="#1E3A8A" metalness={0.4} />
      </mesh>
      <group ref={vaneRef} position={[0, 3.7, 0]}>
        <mesh>
          <boxGeometry args={[0.9, 0.06, 0.06]} />
          <meshStandardMaterial color="#E2E8F0" />
        </mesh>
      </group>
      <Html position={[0, 4.3, 0]} center distanceFactor={24} style={{ pointerEvents: 'none' }}>
        <div className="px-2 py-0.5 rounded bg-slate-800 text-white text-[10px] font-semibold whitespace-nowrap shadow">
          Weather Mast
        </div>
      </Html>
    </group>
  );
}

function PerimeterTree({ position }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.8, 0]} castShadow>
        <cylinderGeometry args={[0.18, 0.25, 1.6, 7]} />
        <meshStandardMaterial color="#78350F" />
      </mesh>
      <mesh position={[0, 2.1, 0]} castShadow>
        <coneGeometry args={[1.1, 2.2, 8]} />
        <meshStandardMaterial color="#166534" />
      </mesh>
    </group>
  );
}

function CameraController({ cameraPreset }) {
  const controlsRef = useRef();
  const presets = useMemo(
    () => ({
      isometric: { pos: [18, 16, 20], target: [0, 0, 0] },
      top: { pos: [0, 28, 0.1], target: [0, 0, 0] },
      irrigation: { pos: [-16, 10, 12], target: [-4, 1, -2] },
      canopy: { pos: [10, 5, 14], target: [0, 1, 0] },
    }),
    []
  );

  React.useEffect(() => {
    const p = presets[cameraPreset];
    if (p && controlsRef.current) {
      controlsRef.current.object.position.set(...p.pos);
      controlsRef.current.target.set(...p.target);
      controlsRef.current.update();
    }
  }, [cameraPreset, presets]);

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.08}
      maxPolarAngle={Math.PI / 2 - 0.05}
      minDistance={8}
      maxDistance={48}
    />
  );
}

export default function FarmTwinScene({
  farm,
  zones = [],
  sensors = [],
  mode = 'normal',
  selectedZoneId,
  onSelectZone,
  cameraPreset = 'isometric',
}) {
  const treePositions = [
    [-16, 0, -16],
    [-8, 0, -16],
    [8, 0, -16],
    [16, 0, -16],
    [-16, 0, 16],
    [16, 0, 16],
    [16, 0, 0],
    [-16, 0, 4],
  ];

  const zonePositions = zones.map((z, idx) => {
    const col = idx % 2 === 0 ? -5.8 : 5.8;
    const row = Math.floor(idx / 2) * 11.6 - (Math.ceil(zones.length / 2) - 1) * 5.8;
    return [col, 0.2, row];
  });

  return (
    <div className="w-full h-full relative rounded-xl overflow-hidden bg-gradient-to-b from-sky-100 to-emerald-50">
      <Canvas shadows camera={{ position: [18, 16, 20], fov: 45 }}>
        <Sky sunPosition={[100, 40, 80]} turbidity={4} rayleigh={1.2} />
        <ambientLight intensity={0.68} />
        <directionalLight
          position={[18, 25, 14]}
          intensity={1.15}
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
        />

        {/* Farm Terrain Ground */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
          <planeGeometry args={[48, 48]} />
          <meshStandardMaterial color="#D9E8D2" roughness={0.95} />
        </mesh>

        {/* Subtle Survey Grid */}
        <gridHelper args={[44, 22, '#B6CCB0', '#C9DBC3']} position={[0, 0.01, 0]} />

        {/* Central Farm Pathway */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
          <planeGeometry args={[1.8, 34]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.9} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
          <planeGeometry args={[30, 1.6]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.9} />
        </mesh>

        {/* Main Irrigation Pipeline Spine */}
        <mesh position={[-10.8, 0.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.14, 0.14, 24, 10]} />
          <meshStandardMaterial color={mode === 'irrigation' ? '#0284C7' : '#475569'} />
        </mesh>

        {/* Water Tank & Weather Station */}
        <WaterTank levelPct={farm?.waterTankLevelPct ?? 75} />
        <WeatherStationMast />

        {/* Perimeter Trees */}
        {treePositions.map((pos, i) => (
          <PerimeterTree key={i} position={pos} />
        ))}

        {/* Dynamic Farm Zones */}
        {zones.map((z, idx) => {
          const sensor = sensors.find((s) => String(s.zone?._id || s.zone) === String(z._id));
          return (
            <ZonePlot
              key={z._id}
              zone={z}
              position={zonePositions[idx]}
              mode={mode}
              isSelected={String(z._id) === String(selectedZoneId)}
              sensorStatus={sensor?.status || 'online'}
              onSelect={onSelectZone}
            />
          );
        })}

        <CameraController cameraPreset={cameraPreset} />
      </Canvas>
    </div>
  );
}
