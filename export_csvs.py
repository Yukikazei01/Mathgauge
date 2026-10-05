"""Export MathGauge SQLite database tables to CSV files."""

import csv
import os
import sqlite3

from database import DEFAULT_DB_PATH, get_connection

DEFAULT_EXPORT_DIR = "/cursor/stores/bc-6cb7a733-006a-4a76-96e7-1635eaf9c2f2/docs"


def export_tables_to_csv(db_path: str = DEFAULT_DB_PATH, export_dir: str = DEFAULT_EXPORT_DIR) -> dict[str, int]:
    """Export questions, test_sessions, and student_responses to CSV files."""
    os.makedirs(export_dir, exist_ok=True)
    conn = get_connection(db_path)
    cursor = conn.cursor()

    tables = ["questions", "test_sessions", "student_responses"]
    exported_counts = {}

    for table in tables:
        cursor.execute(f"SELECT * FROM {table}")
        col_names = [desc[0] for desc in cursor.description]
        rows = cursor.fetchall()

        file_path = os.path.join(export_dir, f"{table}.csv")
        with open(file_path, mode="w", newline="", encoding="utf-8") as f:
            writer = csv.writer(f)
            writer.writerow(col_names)
            for row in rows:
                writer.writerow(list(row))

        exported_counts[table] = len(rows)
        print(f"Exported {len(rows)} rows to {file_path}")

    conn.close()
    return exported_counts


if __name__ == "__main__":
    export_tables_to_csv()
