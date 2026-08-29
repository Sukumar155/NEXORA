import { useEffect, useState } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMap,
} from "react-leaflet";
import L from "leaflet";

import "leaflet/dist/leaflet.css";
import "./App.css";


/* =========================================================
   CUSTOM MAP MARKERS
   ========================================================= */

const shelterIcon = L.divIcon({
  className: "custom-map-icon",
  html: `
    <div class="shelter-marker">
      <span>⌂</span>
    </div>
  `,
  iconSize: [42, 42],
  iconAnchor: [21, 21],
});

const fullShelterIcon = L.divIcon({
  className: "custom-map-icon",
  html: `
    <div class="shelter-marker full">
      <span>⌂</span>
    </div>
  `,
  iconSize: [42, 42],
  iconAnchor: [21, 21],
});


/* =========================================================
   MAP CENTER COMPONENT
   ========================================================= */

function LocationController({ location }) {
  const map = useMap();

  useEffect(() => {
    if (location) {
      map.flyTo(
        [location.latitude, location.longitude],
        15,
        {
          duration: 1.2,
        }
      );
    }
  }, [location, map]);

  return null;
}


/* =========================================================
   MAIN APP
   ========================================================= */

function App() {

  const [location, setLocation] = useState(null);

  const [shelters, setShelters] = useState([]);

  const [nearestShelter, setNearestShelter] = useState(null);

  const [loadingLocation, setLoadingLocation] = useState(false);

  const [loadingShelter, setLoadingShelter] = useState(false);

  const [sosLoading, setSosLoading] = useState(false);

  const [sosStatus, setSosStatus] = useState(null);

  const [activeSection, setActiveSection] = useState("dashboard");


  /* =======================================================
     LOAD SHELTERS
     ======================================================= */

  useEffect(() => {

    fetch("http://127.0.0.1:8000/shelters/map")

      .then((response) => {

        if (!response.ok) {
          throw new Error("Shelter API failed");
        }

        return response.json();

      })

      .then((data) => {

        console.log("Shelters:", data);

        setShelters(data);

      })

      .catch((error) => {

        console.error(
          "Shelter loading error:",
          error
        );

      });

  }, []);


  /* =======================================================
     DETECT LOCATION
     ======================================================= */

  const getLocation = () => {

    if (!navigator.geolocation) {

      alert(
        "Location is not supported by your browser."
      );

      return;
    }

    setLoadingLocation(true);

    navigator.geolocation.getCurrentPosition(

      (position) => {

        const userLocation = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };

        console.log(
          "Citizen location:",
          userLocation
        );

        setLocation(userLocation);

        setLoadingLocation(false);

      },

      (error) => {

  console.error(
    "Location error:",
    error
  );

  setLoadingLocation(false);

  // Temporary demo location
  const demoLocation = {
    latitude: 13.0827,
    longitude: 80.2707,
  };

  setLocation(demoLocation);

  alert(
    "GPS unavailable. Using NEXORA demo location."
  );

},

      {
  enableHighAccuracy: false,
  timeout: 20000,
  maximumAge: 60000,
}

    );

  };


  /* =======================================================
     FIND NEAREST SHELTER
     ======================================================= */

  const findNearestShelter = () => {

    if (!location) {

      alert(
        "Please detect your location first."
      );

      getLocation();

      return;
    }

    setLoadingShelter(true);

    fetch(
      `http://127.0.0.1:8000/shelters/nearest?latitude=${location.latitude}&longitude=${location.longitude}`
    )

      .then((response) => {

        if (!response.ok) {
          throw new Error(
            "Nearest shelter API failed"
          );
        }

        return response.json();

      })

      .then((data) => {

        console.log(
          "Nearest shelter:",
          data
        );

        setNearestShelter(data);

        setActiveSection("shelter");

      })

      .catch((error) => {

        console.error(
          "Shelter error:",
          error
        );

        alert(
          "Unable to find a shelter right now."
        );

      })

      .finally(() => {

        setLoadingShelter(false);

      });

  };


  /* =======================================================
     SEND SOS
     ======================================================= */

  const sendSOS = () => {

  setSosLoading(true);

  // Use detected location if available.
  // Otherwise use NEXORA test location.
  const sosLocation = location || {
    latitude: 13.0827,
    longitude: 80.2707,
  };

  const params = new URLSearchParams({

    latitude: sosLocation.latitude,

    longitude: sosLocation.longitude,

    emergency_type: "flood",

    description:
      "Emergency reported by citizen through NEXORA",

    user_id: "1",

  });

  fetch(
    `http://127.0.0.1:8000/sos?${params.toString()}`
  )

    .then((response) => {

      if (!response.ok) {
        throw new Error("SOS request failed");
      }

      return response.json();

    })

    .then((data) => {

      console.log("SOS response:", data);

      setSosStatus(data);

      setActiveSection("sos");

    })

    .catch((error) => {

      console.error("SOS error:", error);

      alert(
        "Unable to send SOS. Please try again."
      );

    })

    .finally(() => {

      setSosLoading(false);

    });

};


  /* =======================================================
     NAVIGATION
     ======================================================= */

  const goTo = (section) => {

    setActiveSection(section);

    setTimeout(() => {

      const element =
        document.getElementById(section);

      if (element) {

        element.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });

      }

    }, 50);

  };


  /* =======================================================
     RENDER
     ======================================================= */

  return (

    <div className="citizen-layout">


      {/* =================================================
          SIDEBAR
          ================================================= */}

      <aside className="sidebar">

        <div className="brand-area">

          <div className="brand-logo">
            N
          </div>

          <div>

            <div className="brand-name">
              NEXORA
            </div>

            <div className="brand-subtitle">
              Citizen Safety
            </div>

          </div>

        </div>


        {/* NAVIGATION */}

        <nav className="sidebar-nav">

          <button
            className={
              activeSection === "dashboard"
                ? "nav-item active"
                : "nav-item"
            }
            onClick={() =>
              goTo("dashboard")
            }
          >
            <span className="nav-icon">
              ◈
            </span>

            Dashboard
          </button>


          <button
            className={
              activeSection === "sos"
                ? "nav-item active"
                : "nav-item"
            }
            onClick={() =>
              goTo("sos")
            }
          >
            <span className="nav-icon emergency-icon">
              △
            </span>

            Emergency SOS
          </button>


          <button
            className={
              activeSection === "shelter"
                ? "nav-item active"
                : "nav-item"
            }
            onClick={() =>
              goTo("shelter")
            }
          >
            <span className="nav-icon">
              ⌂
            </span>

            Find Shelter
          </button>


          <button
            className={
              activeSection === "map"
                ? "nav-item active"
                : "nav-item"
            }
            onClick={() =>
              goTo("map")
            }
          >
            <span className="nav-icon">
              ◎
            </span>

            Shelter Map
          </button>

        </nav>


        {/* SYSTEM STATUS */}

        <div className="sidebar-status">

          <div className="online-row">

            <span className="online-dot"></span>

            <strong>
              System Online
            </strong>

          </div>

          <p>
            All services operational
          </p>

        </div>

      </aside>


      {/* =================================================
          MAIN CONTENT
          ================================================= */}

      <main className="main-content">


        {/* TOP BAR */}

        <header className="topbar">

          <div>

            <div className="topbar-label">
              CITIZEN PORTAL
            </div>

            <h1>
              Safety Dashboard
            </h1>

          </div>


          <div className="connection-status">

            <span className="status-dot"></span>

            SAFE

          </div>

        </header>


        {/* =================================================
            DASHBOARD
            ================================================= */}

        <section
          id="dashboard"
          className="dashboard-section"
        >

          <div className="welcome-panel">

            <div>

              <div className="panel-label">
                NEXORA EMERGENCY NETWORK
              </div>

              <h2>
                Stay Safe.
                <span>
                  NEXORA is here.
                </span>
              </h2>

              <p>
                Access emergency assistance,
                locate nearby shelters and
                report incidents instantly.
              </p>

            </div>


            <div className="location-panel">

              <div className="location-symbol">
                ●
              </div>

              <div>

                <small>
                  YOUR LOCATION
                </small>

                {location ? (

                  <strong>
                    {location.latitude.toFixed(4)},
                    {" "}
                    {location.longitude.toFixed(4)}
                  </strong>

                ) : (

                  <strong>
                    Location not detected
                  </strong>

                )}

              </div>

            </div>


            <button
              className="location-button"
              onClick={getLocation}
              disabled={loadingLocation}
            >

              <span>
                📍
              </span>

              <span>

                {loadingLocation
                  ? "Detecting location..."
                  : location
                    ? "Location detected"
                    : "Detect my location"}

              </span>

              <span className="button-arrow">
                →
              </span>

            </button>

          </div>


          {/* QUICK STATS */}

          <div className="stats-grid">

            <div className="stat-card">

              <div className="stat-icon blue">
                ⌂
              </div>

              <div>

                <span>
                  AVAILABLE SHELTERS
                </span>

                <strong>
                  {
                    shelters.filter(
                      (shelter) =>
                        shelter.available_slots > 0
                    ).length
                  }
                </strong>

              </div>

            </div>


            <div className="stat-card">

              <div className="stat-icon green">
                ✓
              </div>

              <div>

                <span>
                  AVAILABLE SLOTS
                </span>

                <strong>
                  {
                    shelters.reduce(
                      (total, shelter) =>
                        total +
                        shelter.available_slots,
                      0
                    )
                  }
                </strong>

              </div>

            </div>


            <div className="stat-card">

              <div className="stat-icon purple">
                ◎
              </div>

              <div>

                <span>
                  NETWORK STATUS
                </span>

                <strong className="online-text">
                  ONLINE
                </strong>

              </div>

            </div>

          </div>

        </section>


        {/* =================================================
            EMERGENCY SOS
            ================================================= */}

        <section
          id="sos"
          className="content-panel"
        >

          <div className="panel-header">

            <div>

              <div className="panel-label danger-label">
                EMERGENCY RESPONSE
              </div>

              <h2>
                Emergency SOS
              </h2>

            </div>

            <div className="panel-badge danger-badge">
              SOS READY
            </div>

          </div>


          <div className="sos-card">

            <div className="sos-symbol">
              !
            </div>

            <div className="sos-description">

              <h3>
                Need immediate help?
              </h3>

              <p>
                Send your current location
                directly to emergency authorities.
              </p>

            </div>

            <button
              className="sos-button"
              onClick={sendSOS}
              disabled={sosLoading}
            >

              {sosLoading
                ? "SENDING..."
                : "SEND SOS"}

            </button>

          </div>


          {sosStatus && (

            <div className="success-message">

              <div className="success-check">
                ✓
              </div>

              <div>

                <strong>
                  Emergency reported successfully
                </strong>

                <p>
                  SOS #{sosStatus.sos_id}
                  {" • "}
                  {sosStatus.nearest_shelter?.name}
                </p>

              </div>

            </div>

          )}

        </section>


        {/* =================================================
            SHELTER OPERATIONS
            ================================================= */}

        <section
          id="shelter"
          className="content-panel"
        >

          <div className="panel-header">

            <div>

              <div className="panel-label">
                SAFE LOCATION
              </div>

              <h2>
                Shelter Operations
              </h2>

            </div>

            <div className="panel-badge">
              {shelters.length} SHELTERS
            </div>

          </div>


          <div className="shelter-actions">

            <button
              className="primary-button"
              onClick={findNearestShelter}
              disabled={loadingShelter}
            >

              <span>
                ⌖
              </span>

              {loadingShelter
                ? "Finding shelter..."
                : "Find Nearest Shelter"}

            </button>

          </div>


          {nearestShelter && (

            <div className="nearest-shelter">

              <div className="nearest-top">

                <div>

                  <span className="small-label">
                    RECOMMENDED SAFE LOCATION
                  </span>

                  <h3>
                    {nearestShelter.name}
                  </h3>

                  <p>
                    {nearestShelter.address}
                  </p>

                </div>

                <div className="open-status">

                  {nearestShelter.available_slots > 0
                    ? "OPEN"
                    : "FULL"}

                </div>

              </div>


              <div className="shelter-metrics">

                <div>

                  <span>
                    DISTANCE
                  </span>

                  <strong>
                    {Math.round(
                      nearestShelter.distance_meters
                    )} m
                  </strong>

                </div>


                <div>

                  <span>
                    AVAILABLE
                  </span>

                  <strong className="green-value">
                    {nearestShelter.available_slots}
                  </strong>

                </div>


                <div>

                  <span>
                    CAPACITY
                  </span>

                  <strong>
                    {nearestShelter.capacity}
                  </strong>

                </div>

              </div>


              <div className="shelter-contact">

                <span>
                  CONTACT
                </span>

                <strong>
                  {nearestShelter.contact_phone}
                </strong>

              </div>

            </div>

          )}


          {/* SHELTER LIST */}

          <div className="shelter-list">

            {shelters.map((shelter) => (

              <div
                className="mini-shelter-card"
                key={shelter.shelter_id}
              >

                <div className="mini-shelter-icon">
                  ⌂
                </div>

                <div className="mini-shelter-info">

                  <strong>
                    {shelter.name}
                  </strong>

                  <span>
                    {shelter.address}
                  </span>

                </div>

                <div
                  className={
                    shelter.available_slots > 0
                      ? "mini-availability open"
                      : "mini-availability full"
                  }
                >

                  {shelter.available_slots > 0
                    ? `${shelter.available_slots} AVAILABLE`
                    : "FULL"}

                </div>

              </div>

            ))}

          </div>

        </section>


        {/* =================================================
            MAP
            ================================================= */}

        <section
          id="map"
          className="content-panel map-panel"
        >

          <div className="panel-header">

            <div>

              <div className="panel-label">
                LIVE LOCATION NETWORK
              </div>

              <h2>
                Shelter Map
              </h2>

            </div>

            <div className="panel-badge">
              {shelters.length} LOCATIONS
            </div>

          </div>


          <div className="map-wrapper">

            <MapContainer
              center={[
                13.0827,
                80.2707
              ]}
              zoom={14}
              className="citizen-map"
            >

              <TileLayer
                attribution="&copy; OpenStreetMap contributors"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />


              <LocationController
                location={location}
              />


              {shelters.map((shelter) => (

                <Marker
                  key={shelter.shelter_id}
                  position={[
                    shelter.latitude,
                    shelter.longitude
                  ]}
                  icon={
                    shelter.available_slots > 0
                      ? shelterIcon
                      : fullShelterIcon
                  }
                >

                  <Popup>

                    <div className="map-popup">

                      <strong>
                        {shelter.name}
                      </strong>

                      <span>
                        {shelter.address}
                      </span>

                      <span>
                        Capacity: {shelter.capacity}
                      </span>

                      <span>
                        Available: {shelter.available_slots}
                      </span>

                      <b>
                        {shelter.available_slots > 0
                          ? "OPEN"
                          : "FULL"}
                      </b>

                    </div>

                  </Popup>

                </Marker>

              ))}

            </MapContainer>

          </div>

        </section>


        {/* FOOTER */}

        <footer>

          <div className="footer-brand">
            NEXORA
          </div>

          <p>
            Next Generation Emergency Operations
            and Response Analytics
          </p>

          <span>
            CITIZEN SAFETY NETWORK • SYSTEM ONLINE
          </span>

        </footer>

      </main>

    </div>

  );
}

export default App;