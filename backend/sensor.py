from sqlalchemy import text


def get_risk_level(value):
    if value < 7:
        return "NORMAL"
    elif value < 8:
        return "WARNING"
    else:
        return "DANGER"


def get_sensor_readings(db):
    query = text("""
        SELECT
            s.sensor_id,
            s.sensor_name,
            s.sensor_type,
            s.device_id,
            s.status,
            sr.reading_id,
            sr.value,
            sr.unit,
            sr.recorded_at
        FROM sensors s
        LEFT JOIN sensor_readings sr
            ON s.sensor_id = sr.sensor_id
        ORDER BY sr.recorded_at DESC NULLS LAST
    """)

    result = db.execute(query)

    readings = []

    for row in result:
        data = dict(row._mapping)

        if data["value"] is not None:
            data["risk_level"] = get_risk_level(
                data["value"]
            )
        else:
            data["risk_level"] = "NO DATA"

        readings.append(data)

    return readings


def add_sensor_reading(
    db,
    sensor_id,
    value,
    unit
):
    query = text("""
        INSERT INTO sensor_readings
        (sensor_id, value, unit)
        VALUES
        (:sensor_id, :value, :unit)
        RETURNING
            reading_id,
            sensor_id,
            value,
            unit,
            recorded_at
    """)

    result = db.execute(
        query,
        {
            "sensor_id": sensor_id,
            "value": value,
            "unit": unit,
        }
    )

    db.commit()

    data = dict(result.fetchone()._mapping)

    data["risk_level"] = get_risk_level(
        data["value"]
    )

    return data