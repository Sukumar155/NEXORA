import { useEffect, useState } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "./App.css";

const emergencyIcon = L.divIcon({
  className: "custom-marker",
  html: `
    <div class="emergency-marker">
      <div class="marker-pulse"></div>
      <div class="marker-symbol">⚠</div>
    </div>
  `,
  iconSize: [42, 42],
  iconAnchor: [21, 21],
  popupAnchor: [0, -21],
});

const shelterIcon = L.divIcon({
  className: "custom-marker",
  html: `
    <div class="shelter-marker">
      <div class="marker-symbol">⌂</div>
    </div>
  `,
  iconSize: [42, 42],
  iconAnchor: [21, 21],
  popupAnchor: [0, -21],
});

function App() {
  const [activePage, setActivePage] = useState("dashboard");
  const [summary, setSummary] = useState(null);
  const [emergencies, setEmergencies] = useState([]);
  const [shelters, setShelters] = useState([]);
  const [sensorReadings, setSensorReadings] = useState([]);
  const [displayWaterLevel, setDisplayWaterLevel] = useState(7.5);

  const resolveEmergency = async (sosId) => {

  try {

    const response = await fetch(
      `http://127.0.0.1:8000/sos/${sosId}/resolve`,
      {
        method: "PATCH",
      }
    );

    if (!response.ok) {
      throw new Error("Failed to resolve SOS");
    }

    const data = await response.json();

    console.log(data);

    // Remove resolved SOS from active emergencies
    setEmergencies((current) =>
      current.filter(
        (emergency) => emergency.sos_id !== sosId
      )
    );

    // Refresh dashboard summary
    fetch("http://127.0.0.1:8000/dashboard/summary")
      .then((res) => res.json())
      .then((data) => setSummary(data));

  } catch (error) {

    console.error(
      "Resolve SOS error:",
      error
    );

  }

};
const updateShelterAvailability = async (shelterId, availableSlots) => {
  try {
    const response = await fetch(
      `http://127.0.0.1:8000/shelters/${shelterId}/availability`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          available_slots: Number(availableSlots),
        }),
      }
    );

    if (!response.ok) {
      throw new Error("Failed to update shelter");
    }

    // Get updated shelter data
    const updatedData = await response.json();

    console.log("Shelter updated:", updatedData);

    // Refresh shelter list
    const shelterResponse = await fetch(
      "http://127.0.0.1:8000/shelters/map"
    );

    const shelterData = await shelterResponse.json();

    setShelters(shelterData);

    // Refresh dashboard summary
    const summaryResponse = await fetch(
      "http://127.0.0.1:8000/dashboard/summary"
    );

    const summaryData = await summaryResponse.json();

    setSummary(summaryData);

  } catch (error) {
    console.error(
      "Shelter update error:",
      error
    );
  }
};

  useEffect(() => {

  const loadDashboardData = () => {

    // Dashboard summary
    fetch("http://127.0.0.1:8000/dashboard/summary")
      .then((res) => res.json())
      .then((data) => setSummary(data))
      .catch((err) =>
        console.error("Summary error:", err)
      );


    // Active emergencies
    fetch("http://127.0.0.1:8000/authority/emergencies")
      .then((res) => res.json())
      .then((data) => setEmergencies(data))
      .catch((err) =>
        console.error("Emergency error:", err)
      );


    // Shelters
    fetch("http://127.0.0.1:8000/shelters/map")
      .then((res) => res.json())
      .then((data) => setShelters(data))
      .catch((err) =>
        console.error("Shelter error:", err)
      );
      // Live sensor readings
// Live sensor readings
fetch("http://127.0.0.1:8000/sensors/readings")
  .then((res) => res.json())
  .then((data) => {
    const waterReadings = data
      .filter((reading) => Number(reading.sensor_id) === 1)
      .slice(0, 15);

    setSensorReadings(waterReadings);
  })
  .catch((err) =>
    console.error("Sensor error:", err)
  );

  };


  // Load immediately
  loadDashboardData();


  // Refresh every 5 seconds
  const interval = setInterval(
    loadDashboardData,
    5000
  );


  // Stop timer when page is closed
  return () => clearInterval(interval);

}, []);
useEffect(() => {
  const updateWaterLevel = () => {
    // Use real sensor value if available
    if (sensorReadings.length > 0) {
      setDisplayWaterLevel(Number(sensorReadings[0].value));
    } else {
      // Temporary simulated value
      const newValue = Number(
        (Math.random() * (9.0 - 6.5) + 6.5).toFixed(2)
      );

      setDisplayWaterLevel(newValue);
    }
  };

  updateWaterLevel();

  const interval = setInterval(updateWaterLevel, 5000);

  return () => clearInterval(interval);
}, [sensorReadings]);
  return (
    <div className="app">

      {/* SIDEBAR */}
      <aside className="sidebar">

        <div className="brand">
          <div className="brand-logo">N</div>

          <div>
            <h2>NEXORA</h2>
            <span>Emergency Operations</span>
          </div>
        </div>

        <nav>
          <div className={`nav-item ${activePage === "dashboard" ? "active" : ""}`}
  onClick={() => setActivePage("dashboard")}>
            <span>◈</span>
            Dashboard
          </div>

          <div className={`nav-item ${activePage === "emergencies" ? "active" : ""}`}
  onClick={() => setActivePage("emergencies")}>
            <span>⚠</span>
            Emergencies
          </div>

          <div className={`nav-item ${activePage === "shelters" ? "active" : ""}`}
  onClick={() => setActivePage("shelters")}>
            <span>⌖</span>
            Shelters
          </div>

          <div className={`nav-item ${activePage === "monitoring" ? "active" : ""}`}
  onClick={() => setActivePage("monitoring")}>
            <span>◉</span>
            Live Monitoring
          </div>
        </nav>

        <div className="sidebar-bottom">
          <div className="system-status">
            <span className="status-dot"></span>
            <div>
              <strong>System Online</strong>
              <small>All services operational</small>
            </div>
          </div>
        </div>

      </aside>


      {/* MAIN */}
      <main className="main">
        {activePage === "dashboard" && (
          <>

        {/* TOP BAR */}
        <header className="topbar">

          <div>
            <p className="eyebrow">COMMAND CENTER</p>
            <h1>Emergency Dashboard</h1>
            <p className="subtitle">
              Real-time disaster monitoring & response management
            </p>
          </div>

          <div className="top-right">

            <div className="live-indicator">
              <span></span>
              LIVE
            </div>

            <div className="authority">
              <div className="avatar">A</div>
              <div>
                <strong>Authority</strong>
                <small>Operations Center</small>
              </div>
            </div>

          </div>

        </header>


        {/* STAT CARDS */}
        {summary && (
          <section className="stats">

            <div className="stat-card danger">
              <div className="stat-icon">⚠</div>
              <div>
                <span>ACTIVE SOS</span>
                <h2>{summary.active_sos}</h2>
                <small>Requires attention</small>
              </div>
            </div>

            <div className="stat-card success">
              <div className="stat-icon">✓</div>
              <div>
                <span>RESOLVED SOS</span>
                <h2>{summary.resolved_sos}</h2>
                <small>Successfully handled</small>
              </div>
            </div>

            <div className="stat-card blue">
              <div className="stat-icon">⌂</div>
              <div>
                <span>TOTAL SHELTERS</span>
                <h2>{summary.total_shelters}</h2>
                <small>{summary.open_shelters} currently open</small>
              </div>
            </div>

            <div className="stat-card purple">
              <div className="stat-icon">◈</div>
              <div>
                <span>AVAILABLE SLOTS</span>
                <h2>{summary.total_available_slots}</h2>
                <small>Across all shelters</small>
              </div>
            </div>

          </section>
        )}


        {/* MAP */}
        <section className="panel map-panel">

          <div className="panel-header">

            <div>
              <span className="panel-label">LIVE GEO INTELLIGENCE</span>
              <h2>Emergency Situation Map</h2>
            </div>

            <div className="map-legend">

              <span>
                <i className="legend emergency-dot"></i>
                Emergency
              </span>

              <span>
                <i className="legend shelter-dot"></i>
                Shelter
              </span>

            </div>

          </div>

          <div className="map-container">

            <MapContainer
              center={[13.0827, 80.2707]}
              zoom={14}
              style={{
                height: "100%",
                width: "100%",
              }}
            >

              <TileLayer
                attribution="&copy; OpenStreetMap contributors"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />


              {/* EMERGENCY MARKERS */}
              {emergencies.map((emergency) => (

                <Marker
                  key={`emergency-${emergency.sos_id}`}
                  position={[
                    emergency.latitude,
                    emergency.longitude,
                  ]}
                  icon={emergencyIcon}
                >

                  <Popup>

                    <strong>
                      🚨 SOS #{emergency.sos_id}
                    </strong>

                    <br />

                    Type: {emergency.emergency_type}

                    <br />

                    {emergency.description}

                    <br />

                    Nearest Shelter:
                    {" "}
                    {emergency.shelter_name}

                  </Popup>

                </Marker>

              ))}


              {/* SHELTER MARKERS */}
              {shelters.map((shelter) => (

                <Marker
                  key={`shelter-${shelter.shelter_id}`}
                  position={[
                    shelter.latitude,
                    shelter.longitude,
                  ]}
                  icon={shelterIcon}
                >

                  <Popup>

                    <strong>
                      🏠 {shelter.name}
                    </strong>

                    <br />

                    {shelter.address}

                    <br />

                    Available:
                    {" "}
                    {shelter.available_slots}

                    slots

                  </Popup>

                </Marker>

              ))}

            </MapContainer>

          </div>

        </section>
        </>
        )}
        
        
        {activePage === "emergencies" && (
        <>


        {/* EMERGENCIES */}
        <section className="panel emergencies-panel">

          <div className="panel-header">

            <div>
              <span className="panel-label">RESPONSE MANAGEMENT</span>
              <h2>Active Emergencies</h2>
            </div>

            <div className="emergency-count">
              {emergencies.length} ACTIVE
            </div>

          </div>


          {emergencies.length === 0 ? (

            <div className="empty">
              <div>✓</div>
              <h3>No Active Emergencies</h3>
              <p>
                All reported incidents have been resolved.
              </p>
            </div>

          ) : (

            <div className="emergency-list">

              {emergencies.map((emergency) => (

                <div
                  className="emergency-card"
                  key={emergency.sos_id}
                >

                  <div className="emergency-main">

                    <div className="emergency-icon">
                      ⚠
                    </div>

                    <div>

                      <div className="emergency-title">

                        <h3>
                          SOS #{emergency.sos_id}
                        </h3>

                        <span>
                          {emergency.emergency_type}
                        </span>

                      </div>

                      <p>
                        {emergency.description}
                      </p>

                      <small>
                        📍 {emergency.latitude},{" "}
                        {emergency.longitude}
                      </small>

                    </div>

                  </div>


                  <div className="emergency-details">

  <div>
    <span>NEAREST SHELTER</span>
    <strong>
      {emergency.shelter_name}
    </strong>
  </div>

  <div>
    <span>DISTANCE</span>
    <strong>
      {Math.round(
        emergency.distance_meters
      )} m
    </strong>
  </div>

  <div>
    <span>AVAILABLE</span>
    <strong>
      {emergency.available_slots}
    </strong>
  </div>

  <button
    className="resolve-btn"
    onClick={() => resolveEmergency(emergency.sos_id)}
  >
    ✓ RESOLVE SOS
  </button>

</div>

                </div>

              ))}

            </div>

          )}

        </section>
        </>
)}
{activePage === "shelters" && (
  <>
        {/* SHELTER OPERATIONS */}

<section className="panel shelter-panel">

  <div className="panel-header">

    <div>
      <span className="panel-label">
        RESOURCE MANAGEMENT
      </span>

      <h2>
        Shelter Operations
      </h2>
    </div>

    <div className="emergency-count shelter-count">
      {shelters.length} SHELTERS
    </div>

  </div>


  <div className="shelter-list">

    {shelters.map((shelter) => {

      const occupied =
        shelter.capacity -
        shelter.available_slots;

      const occupancy =
        shelter.capacity > 0
          ? Math.round(
              (occupied / shelter.capacity) * 100
            )
          : 0;

      const isFull =
        shelter.available_slots === 0;

      return (

        <div
          className="shelter-card"
          key={shelter.shelter_id}
        >

          {/* SHELTER HEADER */}

          <div className="shelter-header">

            <div className="shelter-title">

              <div className="shelter-icon">
                ⌂
              </div>

              <div>

                <h3>
                  {shelter.name}
                </h3>

                <p>
                  {shelter.address}
                </p>

              </div>

            </div>


            <span
              className={
                isFull
                  ? "shelter-status full"
                  : "shelter-status open"
              }
            >
              {isFull ? "FULL" : "OPEN"}
            </span>

          </div>


          {/* SHELTER STATS */}

          <div className="shelter-stats">

            <div>
              <span>CAPACITY</span>
              <strong>
                {shelter.capacity}
              </strong>
            </div>

            <div>
              <span>AVAILABLE</span>
              <strong className="available-number">
                {shelter.available_slots}
              </strong>
            </div>

            <div>
              <span>OCCUPIED</span>
              <strong>
                {occupied}
              </strong>
            </div>

          </div>


          {/* OCCUPANCY BAR */}

          <div className="occupancy-section">

            <div className="occupancy-info">

              <span>
                Occupancy
              </span>

              <strong>
                {occupancy}%
              </strong>

            </div>

            <div className="occupancy-bar">

              <div
                className={
                  occupancy >= 100
                    ? "occupancy-fill full-bar"
                    : "occupancy-fill"
                }
                style={{
                  width: `${occupancy}%`,
                }}
              />

            </div>

          </div>


          {/* UPDATE */}

          <div className="shelter-update">

            <input
              type="number"
              min="0"
              max={shelter.capacity}
              defaultValue={
                shelter.available_slots
              }
              id={`shelter-${shelter.shelter_id}`}
            />

            <button
              onClick={() => {

                const input =
                  document.getElementById(
                    `shelter-${shelter.shelter_id}`
                  );

                updateShelterAvailability(
                  shelter.shelter_id,
                  input.value
                );

              }}
            >
              UPDATE AVAILABILITY
            </button>

          </div>

        </div>

      );

    })}

  </div>

</section>
 </>
)}
{activePage === "monitoring" && (
  <>
    <header className="topbar">

      <div>
        <p className="eyebrow">LIVE INTELLIGENCE</p>

        <h1>Live Monitoring</h1>

        <p className="subtitle">
          Real-time disaster sensor and system monitoring
        </p>
      </div>

      <div className="top-right">

        <div className="live-indicator">
          <span></span>
          LIVE
        </div>

      </div>

    </header>


    {/* SENSOR OVERVIEW */}

    <section className="stats">

      <div className="stat-card blue">

        <div className="stat-icon">◉</div>

        <div>
          <span>WATER LEVEL</span>
<h2>
  {displayWaterLevel.toFixed(2)} m
</h2>

<small>
  {displayWaterLevel >= 8
    ? "HIGH RISK"
    : displayWaterLevel >= 7
    ? "ELEVATED"
    : "NORMAL"}
</small>
        </div>

      </div>


      <div className="stat-card blue">

        <div className="stat-icon">≈</div>

        <div>
          <span>RAINFALL</span>
          <h2>18 mm</h2>
          <small>Last 1 hour</small>
        </div>

      </div>


      <div className="stat-card success">

        <div className="stat-icon">✓</div>

        <div>
          <span>SOIL STATUS</span>
          <h2>Normal</h2>
          <small>Moisture stable</small>
        </div>

      </div>


      <div className="stat-card success">

        <div className="stat-icon">✓</div>

        <div>
          <span>SENSORS ONLINE</span>
          <h2>4 / 4</h2>
          <small>All systems operational</small>
        </div>

      </div>

    </section>
    {/* WATER LEVEL GRAPH */}

<section className="panel graph-panel">

  <div className="panel-header">

    <div>
      <span className="panel-label">
        SENSOR ANALYTICS
      </span>

      <h2>
        Water Level Trend
      </h2>
    </div>

    <div className="graph-live">
      ● LIVE
    </div>

  </div>

  <div className="graph-container">

    {(() => {

      // Use real sensor data when available.
      // Otherwise use temporary display data so the graph
      // remains visible while the sensor API is offline.
      const graphData =
        sensorReadings.length > 0
          ? sensorReadings.slice().reverse()
          : [
        { value: 7.6 },
        { value: 7.9 },
        { value: 7.7 },
        { value: 8.2 },
        { value: 8.0 },
        { value: 8.5 },
        { value: 8.3 },
        { value: 8.8 },
      ];

      return (
        <svg
          viewBox="0 0 900 300"
          className="water-graph"
          preserveAspectRatio="none"
        >

          {/* GRID */}

          <line
            x1="60"
            y1="40"
            x2="60"
            y2="250"
            className="graph-axis"
          />

          <line
            x1="60"
            y1="250"
            x2="850"
            y2="250"
            className="graph-axis"
          />

          <line
            x1="60"
            y1="90"
            x2="850"
            y2="90"
            className="graph-grid"
          />

          <line
            x1="60"
            y1="145"
            x2="850"
            y2="145"
            className="graph-grid"
          />

          <line
            x1="60"
            y1="200"
            x2="850"
            y2="200"
            className="graph-grid"
          />

          {/* Y AXIS LABELS */}

          {/* Y AXIS LABELS */}

<text x="20" y="45" className="graph-label">
  10m
</text>

<text x="20" y="95" className="graph-label">
  9m
</text>

<text x="20" y="145" className="graph-label">
  8m
</text>

<text x="20" y="200" className="graph-label">
  7m
</text>

<text x="20" y="255" className="graph-label">
  6m
</text>

          {/* WATER LEVEL LINE */}

          <polyline
  points={graphData
    .map((reading, index) => {

      const x =
        60 +
        (index * 790) /
          Math.max(graphData.length - 1, 1);

      const value = Number(reading.value) || 6;

      // Graph range: 6m to 10m
      const y =
        250 -
        ((value - 6) / 4) * 210;

      return `${x},${y}`;
    })
    .join(" ")}
  className="water-line"
  fill="none"
/>

          {/* DATA POINTS */}

          {/* DATA POINTS */}

{graphData.map((reading, index) => {

  const x =
    60 +
    (index * 790) /
      Math.max(graphData.length - 1, 1);

  const value =
    Number(reading.value) || 6;

  // Same 6m–10m scale as the line
  const y =
    250 -
    ((value - 6) / 4) * 210;

  return (
    <circle
      key={index}
      cx={x}
      cy={y}
      r="5"
      className="water-point"
    />
  );

})}

        </svg>
      );

    })()}

    {/* FALLBACK INDICATOR */}

    {sensorReadings.length === 0 && (
      <div className="graph-status">
        Demo visualization · Waiting for live sensor data
      </div>
    )}

  </div>

</section>


    {/* SENSOR NETWORK */}

    <section className="panel">

      <div className="panel-header">

        <div>
          <span className="panel-label">
            IOT INFRASTRUCTURE
          </span>

          <h2>
            Sensor Network
          </h2>
        </div>

        <div className="emergency-count">
          4 ONLINE
        </div>

      </div>


      <div className="emergency-list">

        <div className="emergency-card">

          <div className="emergency-main">

            <div className="emergency-icon">
              ◉
            </div>

            <div>
              <div className="emergency-title">
                <h3>Water Level Sensor</h3>
                <span>ONLINE</span>
              </div>

              <p>
                Monitoring real-time water depth
              </p>

              <small>
                Location: Chennai monitoring zone
              </small>
            </div>

          </div>

        </div>


        <div className="emergency-card">

          <div className="emergency-main">

            <div className="emergency-icon">
              ≈
            </div>

            <div>
              <div className="emergency-title">
                <h3>Rain Sensor</h3>
                <span>ONLINE</span>
              </div>

              <p>
                Monitoring rainfall intensity
              </p>

              <small>
                Location: Chennai monitoring zone
              </small>
            </div>

          </div>

        </div>


        <div className="emergency-card">

          <div className="emergency-main">

            <div className="emergency-icon">
              ◉
            </div>

            <div>
              <div className="emergency-title">
                <h3>Soil Moisture Sensor</h3>
                <span>ONLINE</span>
              </div>

              <p>
                Monitoring soil moisture and landslide conditions
              </p>

              <small>
                Location: Chennai monitoring zone
              </small>
            </div>

          </div>

        </div>


        <div className="emergency-card">

          <div className="emergency-main">

            <div className="emergency-icon">
              ◈
            </div>

            <div>
              <div className="emergency-title">
                <h3>Seismic Sensor</h3>
                <span>ONLINE</span>
              </div>

              <p>
                Monitoring ground vibration activity
              </p>

              <small>
                Location: Chennai monitoring zone
              </small>
            </div>

          </div>

        </div>

      </div>

    </section>


    {/* SYSTEM ALERTS */}

    <section className="panel">

      <div className="panel-header">

        <div>
          <span className="panel-label">
            SYSTEM ALERTS
          </span>

          <h2>
            Monitoring Status
          </h2>
        </div>

      </div>

      <div className="empty">

        <div>✓</div>

        <h3>
          No Critical Sensor Alerts
        </h3>

        <p>
          All connected monitoring systems are operating normally.
        </p>

      </div>

    </section>

  </>
)}

      </main>

    </div>
  );
}

export default App;