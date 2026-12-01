"""Create and populate mco2_db.trips (24,000 rows: 12k H1 + 12k H2, 6 columns) from mco2_db.yellow_taxi_trips."""

import csv
import os
from pathlib import Path

from dotenv import load_dotenv
import pymysql

BASE_DIR = Path(__file__).resolve().parent
ENV_PATH = BASE_DIR / ".env"
ZONE_CSV = BASE_DIR / "reference_data" / "taxi_zone_lookup.csv"

load_dotenv(ENV_PATH)

DB_USER = os.getenv("DB_USER", "root")
DB_PASSWORD = os.getenv("DB_PASSWORD", "")
DB_HOST = os.getenv("DB_HOST", "localhost")
DB_PORT = int(os.getenv("DB_PORT", "3306"))
DB_NAME = os.getenv("DB_NAME", "mco2_db")


def load_zones():
    zones = []
    with ZONE_CSV.open("r", encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f):
            zones.append((int(row["LocationID"]), row["Borough"]))
    return zones


INSERT_HALF_SQL = """
INSERT INTO trips (
    pickup_date,
    pickup_borough,
    payment_method,
    total_amount,
    trip_distance
)
SELECT
    DATE(y.tpep_pickup_datetime) AS pickup_date,
    z.borough AS pickup_borough,
    CASE y.payment_type
        WHEN 0 THEN 'Flex Fare'
        WHEN 1 THEN 'Credit Card'
        WHEN 2 THEN 'Cash'
        WHEN 3 THEN 'No Charge'
        WHEN 4 THEN 'Dispute'
        WHEN 5 THEN 'Unknown'
        WHEN 6 THEN 'Voided Trip'
        ELSE 'Unknown'
    END AS payment_method,
    CAST(y.total_amount AS DECIMAL(10, 2)) AS total_amount,
    CAST(y.trip_distance AS DECIMAL(8, 2)) AS trip_distance
FROM yellow_taxi_trips y
JOIN tmp_zone_lookup z
    ON y.PULocationID = z.location_id
WHERE y.tpep_pickup_datetime >= %s
  AND y.tpep_pickup_datetime <  %s
  AND y.total_amount > 0
  AND y.total_amount < 1000
  AND y.trip_distance > 0
  AND y.trip_distance < 200
  AND z.borough NOT IN ('Unknown', 'N/A')
  AND RAND(42) < 0.015
LIMIT 12000
"""


def main():
    conn = pymysql.connect(
        host=DB_HOST,
        port=DB_PORT,
        user=DB_USER,
        password=DB_PASSWORD,
        database=DB_NAME,
        charset="utf8mb4",
    )
    try:
        with conn.cursor() as cur:
            # 1. Create temporary lookup table for LocationID -> Borough
            cur.execute("DROP TEMPORARY TABLE IF EXISTS tmp_zone_lookup")
            cur.execute(
                """
                CREATE TEMPORARY TABLE tmp_zone_lookup (
                    location_id INT PRIMARY KEY,
                    borough VARCHAR(50) NOT NULL
                ) ENGINE=InnoDB
                """
            )
            cur.executemany(
                "INSERT INTO tmp_zone_lookup (location_id, borough) VALUES (%s, %s)",
                load_zones(),
            )

            # 2. Create the target MCO2 table with pickup_date index
            cur.execute("DROP TABLE IF EXISTS trips")
            cur.execute(
                """
                CREATE TABLE trips (
                    trip_id INT AUTO_INCREMENT PRIMARY KEY,
                    pickup_date DATE NOT NULL,
                    pickup_borough VARCHAR(50) NOT NULL,
                    payment_method VARCHAR(30) NOT NULL,
                    total_amount DECIMAL(10, 2) NOT NULL,
                    trip_distance DECIMAL(8, 2) NOT NULL,
                    INDEX idx_trips_pickup_date (pickup_date)
                ) ENGINE=InnoDB
                """
            )

            # 3. Populate 12,000 rows from Jun 1-15 and 12,000 rows from Jun 16-30
            cur.execute(INSERT_HALF_SQL, ("2026-06-01 00:00:00", "2026-06-16 00:00:00"))
            cur.execute(INSERT_HALF_SQL, ("2026-06-16 00:00:00", "2026-07-01 00:00:00"))

            # 4. Set AUTO_INCREMENT = 100001 so future multi-node inserts start cleanly above seed IDs
            cur.execute("ALTER TABLE trips AUTO_INCREMENT = 100001")
            conn.commit()

            # 5. Verify counts, index, and auto_increment
            cur.execute("SELECT COUNT(*), MIN(pickup_date), MAX(pickup_date), MIN(trip_id), MAX(trip_id) FROM trips")
            total, min_d, max_d, min_id, max_id = cur.fetchone()
            print(f"Created {DB_NAME}.trips: {total:,} rows (dates: {min_d} to {max_d}, trip_id: {min_id}..{max_id})")

            cur.execute(
                """
                SELECT
                    SUM(pickup_date <= '2026-06-15') AS f1_first_half,
                    SUM(pickup_date >= '2026-06-16') AS f2_second_half
                FROM trips
                """
            )
            f1_d, f2_d = cur.fetchone()
            print(f"Split by pickup_date (<= Jun 15 vs >= Jun 16): {f1_d:,} / {f2_d:,}")

            cur.execute("SHOW INDEX FROM trips WHERE Key_name = 'idx_trips_pickup_date'")
            print("Index present:", bool(cur.fetchone()))

            cur.execute(
                "SELECT AUTO_INCREMENT FROM information_schema.TABLES "
                "WHERE TABLE_SCHEMA = %s AND TABLE_NAME = 'trips'",
                (DB_NAME,),
            )
            print("Next AUTO_INCREMENT:", cur.fetchone()[0])
    finally:
        conn.close()


if __name__ == "__main__":
    main()
