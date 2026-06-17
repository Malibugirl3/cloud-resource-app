import os
import time
from contextlib import contextmanager

import psycopg2
from flask import Flask, jsonify, request
from psycopg2.extras import RealDictCursor


app = Flask(__name__)

VALID_STATUSES = {"pending", "approved", "rejected"}


def db_config():
    return {
        "host": os.getenv("DB_HOST", "db"),
        "port": int(os.getenv("DB_PORT", "5432")),
        "dbname": os.getenv("DB_NAME", "cloud_resource"),
        "user": os.getenv("DB_USER", "gaussdb"),
        "password": os.getenv("DB_PASSWORD", "Gaussdb@123"),
    }


@contextmanager
def get_connection():
    conn = psycopg2.connect(**db_config())
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def wait_for_database():
    retries = int(os.getenv("DB_CONNECT_RETRIES", "20"))
    for attempt in range(retries):
        try:
            with get_connection() as conn:
                with conn.cursor() as cursor:
                    cursor.execute("SELECT 1")
            return
        except psycopg2.Error:
            if attempt == retries - 1:
                raise
            time.sleep(2)


@app.after_request
def add_cors_headers(response):
    response.headers["Access-Control-Allow-Origin"] = os.getenv("CORS_ORIGIN", "*")
    response.headers["Access-Control-Allow-Headers"] = "Content-Type"
    response.headers["Access-Control-Allow-Methods"] = "GET,POST,PUT,DELETE,OPTIONS"
    return response


@app.route("/api/<path:_path>", methods=["OPTIONS"])
def options_handler(_path):
    return ("", 204)


@app.get("/api/health")
def health_check():
    return jsonify({"status": "ok"})


@app.get("/api/requests")
def list_requests():
    status = request.args.get("status")
    if status and status not in VALID_STATUSES:
        return jsonify({"message": "status must be pending, approved, or rejected"}), 400

    with get_connection() as conn:
        with conn.cursor(cursor_factory=RealDictCursor) as cursor:
            if status:
                cursor.execute(
                    """
                    SELECT id, applicant, resource_type, specification, purpose,
                           duration_days, status, created_at
                    FROM resource_requests
                    WHERE status = %s
                    ORDER BY id DESC
                    """,
                    (status,),
                )
            else:
                cursor.execute(
                    """
                    SELECT id, applicant, resource_type, specification, purpose,
                           duration_days, status, created_at
                    FROM resource_requests
                    ORDER BY id DESC
                    """
                )
            return jsonify(cursor.fetchall())


@app.get("/api/stats")
def get_stats():
    with get_connection() as conn:
        with conn.cursor(cursor_factory=RealDictCursor) as cursor:
            cursor.execute(
                """
                SELECT
                    COUNT(*) AS total,
                    COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) AS pending,
                    COALESCE(SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END), 0) AS approved,
                    COALESCE(SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END), 0) AS rejected
                FROM resource_requests
                """
            )
            return jsonify(cursor.fetchone())


@app.get("/api/requests/<int:request_id>")
def get_request(request_id):
    with get_connection() as conn:
        with conn.cursor(cursor_factory=RealDictCursor) as cursor:
            cursor.execute(
                """
                SELECT id, applicant, resource_type, specification, purpose,
                       duration_days, status, created_at
                FROM resource_requests
                WHERE id = %s
                """,
                (request_id,),
            )
            item = cursor.fetchone()

    if item is None:
        return jsonify({"message": "Request not found"}), 404
    return jsonify(item)


@app.post("/api/requests")
def create_request():
    data = request.get_json(silent=True) or {}
    required_fields = ["applicant", "resource_type", "specification", "purpose", "duration_days"]
    missing_fields = [field for field in required_fields if not data.get(field)]
    if missing_fields:
        return jsonify({"message": "Missing required fields", "fields": missing_fields}), 400

    try:
        duration_days = int(data["duration_days"])
    except (TypeError, ValueError):
        return jsonify({"message": "duration_days must be a positive integer"}), 400

    if duration_days <= 0:
        return jsonify({"message": "duration_days must be greater than 0"}), 400

    with get_connection() as conn:
        with conn.cursor(cursor_factory=RealDictCursor) as cursor:
            cursor.execute(
                """
                INSERT INTO resource_requests
                    (applicant, resource_type, specification, purpose, duration_days)
                VALUES (%s, %s, %s, %s, %s)
                RETURNING id, applicant, resource_type, specification, purpose,
                          duration_days, status, created_at
                """,
                (
                    data["applicant"].strip(),
                    data["resource_type"].strip(),
                    data["specification"].strip(),
                    data["purpose"].strip(),
                    duration_days,
                ),
            )
            created = cursor.fetchone()

    return jsonify(created), 201


@app.put("/api/requests/<int:request_id>/status")
def update_status(request_id):
    data = request.get_json(silent=True) or {}
    status = data.get("status")
    if status not in VALID_STATUSES:
        return jsonify({"message": "status must be pending, approved, or rejected"}), 400

    with get_connection() as conn:
        with conn.cursor(cursor_factory=RealDictCursor) as cursor:
            cursor.execute(
                """
                UPDATE resource_requests
                SET status = %s
                WHERE id = %s
                RETURNING id, applicant, resource_type, specification, purpose,
                          duration_days, status, created_at
                """,
                (status, request_id),
            )
            updated = cursor.fetchone()

    if updated is None:
        return jsonify({"message": "Request not found"}), 404
    return jsonify(updated)


@app.delete("/api/requests/<int:request_id>")
def delete_request(request_id):
    with get_connection() as conn:
        with conn.cursor() as cursor:
            cursor.execute("DELETE FROM resource_requests WHERE id = %s", (request_id,))
            deleted_count = cursor.rowcount

    if deleted_count == 0:
        return jsonify({"message": "Request not found"}), 404
    return ("", 204)


if __name__ == "__main__":
    wait_for_database()
    app.run(host="0.0.0.0", port=int(os.getenv("PORT", "5000")))
