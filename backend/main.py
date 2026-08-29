from fastapi import FastAPI, Depends
from backend.sensor import get_sensor_readings, add_sensor_reading
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session
from fastapi import Body
from backend.database import get_db

app = FastAPI(title="NEXORA API")
class SensorReading(BaseModel):
    sensor_id: int
    value: float
    unit: str
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://localhost:5175",
        "http://127.0.0.1:5175",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def home():
    return {
        "message": "NEXORA Backend is running!",
        "status": "success"
    }


@app.get("/shelters")
def get_shelters(db: Session = Depends(get_db)):
    query = text("""
        SELECT
            shelter_id,
            name,
            address,
            capacity,
            available_slots,
            contact_phone,
            status
        FROM shelters
        WHERE status = 'open'
        ORDER BY available_slots DESC
    """)

    result = db.execute(query)

    return [dict(row._mapping) for row in result]
@app.get("/shelters/nearest")
def nearest_shelter(
    latitude: float,
    longitude: float,
    db: Session = Depends(get_db)
):
    query = text("""
        SELECT
            shelter_id,
            name,
            address,
            capacity,
            available_slots,
            contact_phone,
            status,
            ST_Distance(
                location,
                ST_SetSRID(
                    ST_MakePoint(:longitude, :latitude),
                    4326
                )::geography
            ) AS distance_meters
        FROM shelters
        WHERE status = 'open'
          AND available_slots > 0
        ORDER BY distance_meters
        LIMIT 1
    """)

    result = db.execute(
        query,
        {"latitude": latitude, "longitude": longitude}
    ).fetchone()

    if not result:
        return {"message": "No available shelter found"}

    return dict(result._mapping)
@app.get("/sos")
def citizen_sos(
    latitude: float,
    longitude: float,
    emergency_type: str = "general",
    description: str = "Emergency reported by citizen",
    user_id: int = 1,
    db: Session = Depends(get_db)
):
    # 1. Find nearest available shelter
    shelter_query = text("""
        SELECT
            shelter_id,
            name,
            address,
            capacity,
            available_slots,
            contact_phone,
            status,
            ST_Distance(
                location,
                ST_SetSRID(
                    ST_MakePoint(:longitude, :latitude),
                    4326
                )::geography
            ) AS distance_meters
        FROM shelters
        WHERE status = 'open'
          AND available_slots > 0
        ORDER BY distance_meters
        LIMIT 1
    """)

    result = db.execute(
        shelter_query,
        {
            "latitude": latitude,
            "longitude": longitude
        }
    ).fetchone()

    # 2. Save the SOS report
    if result:
        shelter = dict(result._mapping)
        nearest_shelter_id = shelter["shelter_id"]
    else:
        shelter = None
        nearest_shelter_id = None

    insert_query = text("""
        INSERT INTO sos_reports
        (
            user_id,
            emergency_type,
            description,
            location,
            status
        )
        VALUES
        (
            :user_id,
            :emergency_type,
            :description,
            ST_SetSRID(
                ST_MakePoint(:longitude, :latitude),
                4326
            )::geography,
            'active'
        )
        RETURNING sos_id, created_at
    """)

    sos_result = db.execute(
        insert_query,
        {
            "user_id": user_id,
            "emergency_type": emergency_type,
            "description": description,
            "latitude": latitude,
            "longitude": longitude
        }
    ).fetchone()

    # 3. Save the transaction
    db.commit()

    # 4. Return emergency response
    if not shelter:
        return {
            "sos_status": "active",
            "message": "Emergency reported, but no available shelter was found.",
            "sos_id": sos_result.sos_id
        }

    return {
        "sos_status": "active",
        "message": "Emergency reported successfully.",
        "sos_id": sos_result.sos_id,
        "emergency_type": emergency_type,
        "description": description,
        "nearest_shelter": shelter
    }
@app.get("/sos/active")
def get_active_sos(db: Session = Depends(get_db)):

    query = text("""
        SELECT
            sos_id,
            user_id,
            emergency_type,
            description,
            ST_Y(location::geometry) AS latitude,
            ST_X(location::geometry) AS longitude,
            status,
            created_at
        FROM sos_reports
        WHERE status = 'active'
        ORDER BY created_at DESC
    """)

    result = db.execute(query)

    return [dict(row._mapping) for row in result]
@app.get("/authority/emergencies")
def authority_emergencies(db: Session = Depends(get_db)):

    query = text("""
        SELECT
            s.sos_id,
            s.user_id,
            s.emergency_type,
            s.description,

            ST_Y(s.location::geometry) AS latitude,
            ST_X(s.location::geometry) AS longitude,

            s.status,
            s.created_at,

            sh.shelter_id,
            sh.name AS shelter_name,
            sh.address AS shelter_address,
            sh.available_slots,
            sh.contact_phone,

            ST_Distance(
                sh.location,
                s.location
            ) AS distance_meters

        FROM sos_reports s

        LEFT JOIN LATERAL (
            SELECT *
            FROM shelters
            WHERE status = 'open'
              AND available_slots > 0
            ORDER BY ST_Distance(
                location,
                s.location
            )
            LIMIT 1
        ) sh ON TRUE

        WHERE s.status = 'active'

        ORDER BY s.created_at DESC
    """)

    result = db.execute(query)

    return [dict(row._mapping) for row in result]
@app.patch("/shelters/{shelter_id}/availability")
def update_shelter_availability(
    shelter_id: int,
    available_slots: int = Body(..., embed=True),
    db: Session = Depends(get_db)
):
    # Check that shelter exists
    check_query = text("""
        SELECT shelter_id, name, capacity, available_slots, status
        FROM shelters
        WHERE shelter_id = :shelter_id
    """)

    shelter = db.execute(
        check_query,
        {"shelter_id": shelter_id}
    ).fetchone()

    if not shelter:
        return {
            "message": "Shelter not found"
        }

    # Validate available slots
    if available_slots < 0:
        return {
            "message": "Available slots cannot be negative"
        }

    if available_slots > shelter.capacity:
        return {
            "message": "Available slots cannot exceed shelter capacity"
        }

    # Update shelter
    update_query = text("""
        UPDATE shelters
        SET available_slots = :available_slots
        WHERE shelter_id = :shelter_id
        RETURNING shelter_id, name, capacity, available_slots, status
    """)

    updated = db.execute(
        update_query,
        {
            "shelter_id": shelter_id,
            "available_slots": available_slots
        }
    ).fetchone()

    db.commit()

    return {
        "message": "Shelter availability updated successfully",
        "shelter": dict(updated._mapping)
    }
@app.patch("/sos/{sos_id}/resolve")
def resolve_sos(
    sos_id: int,
    db: Session = Depends(get_db)
):
    # Check if SOS exists and is active
    check_query = text("""
        SELECT
            sos_id,
            status
        FROM sos_reports
        WHERE sos_id = :sos_id
    """)

    sos = db.execute(
        check_query,
        {"sos_id": sos_id}
    ).fetchone()

    if not sos:
        return {
            "message": "SOS not found"
        }

    if sos.status == "resolved":
        return {
            "message": "SOS is already resolved"
        }

    # Resolve SOS
    update_query = text("""
        UPDATE sos_reports
        SET
            status = 'resolved',
            resolved_at = CURRENT_TIMESTAMP
        WHERE sos_id = :sos_id
        RETURNING
            sos_id,
            user_id,
            emergency_type,
            description,
            status,
            created_at,
            resolved_at
    """)

    resolved = db.execute(
        update_query,
        {"sos_id": sos_id}
    ).fetchone()

    db.commit()

    return {
        "message": "SOS resolved successfully",
        "sos": dict(resolved._mapping)
    }
@app.get("/dashboard/summary")
def dashboard_summary(db: Session = Depends(get_db)):

    # Count active SOS
    active_sos_query = text("""
        SELECT COUNT(*)
        FROM sos_reports
        WHERE status = 'active'
    """)

    active_sos = db.execute(active_sos_query).scalar()

    # Count resolved SOS
    resolved_sos_query = text("""
        SELECT COUNT(*)
        FROM sos_reports
        WHERE status = 'resolved'
    """)

    resolved_sos = db.execute(resolved_sos_query).scalar()

    # Shelter statistics
    shelter_query = text("""
        SELECT
            COUNT(*) AS total_shelters,
            COUNT(*) FILTER (WHERE status = 'open') AS open_shelters,
            COALESCE(SUM(available_slots), 0) AS total_available_slots
        FROM shelters
    """)

    shelter_stats = db.execute(shelter_query).fetchone()

    return {
        "active_sos": active_sos,
        "resolved_sos": resolved_sos,
        "total_shelters": shelter_stats.total_shelters,
        "open_shelters": shelter_stats.open_shelters,
        "total_available_slots": shelter_stats.total_available_slots
    }
@app.get("/shelters/map")
def get_shelters_for_map(db: Session = Depends(get_db)):

    query = text("""
        SELECT
            shelter_id,
            name,
            address,
            capacity,
            available_slots,
            contact_phone,
            status,
            ST_Y(location::geometry) AS latitude,
            ST_X(location::geometry) AS longitude
        FROM shelters
        ORDER BY shelter_id
    """)

    result = db.execute(query)

    return [dict(row._mapping) for row in result]
@app.get("/sensors/readings")
def read_sensor_readings(db=Depends(get_db)):
    return get_sensor_readings(db)


@app.post("/sensors/readings")
def create_sensor_reading(
    reading: SensorReading,
    db=Depends(get_db)
):
    return add_sensor_reading(
        db,
        reading.sensor_id,
        reading.value,
        reading.unit
    )