"""Run the Stockroom dashboard and its API from one local server."""
import argparse
import os
from pathlib import Path

import uvicorn
from sqlalchemy import inspect


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8010)
    parser.add_argument("--empty", action="store_true", help="Start a new database without demo records.")
    args = parser.parse_args()
    os.chdir(Path(__file__).resolve().parent)
    from app.database import engine
    from app.seed import seed

    if not args.empty and not inspect(engine).has_table("products"):
        seed()
    print(f"Open Stockroom at http://127.0.0.1:{args.port}", flush=True)
    uvicorn.run("app.main:app", host="127.0.0.1", port=args.port)


if __name__ == "__main__":
    main()
