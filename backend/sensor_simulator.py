import time
import random
import requests


API_URL = "http://127.0.0.1:8000/sensors/readings"
SENSOR_ID = 1


while True:

    # Simulate a changing water level
    water_level = round(
        random.uniform(6.5, 9.0),
        2
    )

    data = {
        "sensor_id": SENSOR_ID,
        "value": water_level,
        "unit": "meters"
    }

    try:

        response = requests.post(
            API_URL,
            json=data
        )

        if response.ok:

            print(
                f"Water Level: {water_level} m | "
                f"Saved successfully"
            )

        else:

            print(
                "API Error:",
                response.status_code,
                response.text
            )

    except Exception as error:

        print(
            "Connection Error:",
            error
        )

    time.sleep(5)