"""CLI script to ingest a text or markdown file into the vector store.

Usage:
    python scripts/ingest.py path/to/document.md
    python scripts/ingest.py path/to/document.md --source "Lenny Newsletter"
"""

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from services.rag import ingest_document


def main() -> None:
    parser = argparse.ArgumentParser(description="Ingest a document into Supabase")
    parser.add_argument("file_path", type=Path, help="Path to a .txt or .md file")
    parser.add_argument("--source", default=None, help="Source label stored in metadata")
    args = parser.parse_args()

    if not args.file_path.exists():
        print(f"Error: file not found: {args.file_path}", file=sys.stderr)
        sys.exit(1)

    content = args.file_path.read_text(encoding="utf-8")
    metadata = {
        "source": args.source or args.file_path.name,
        "filename": args.file_path.name,
    }

    result = ingest_document(content, metadata)
    print(result.message)


if __name__ == "__main__":
    main()
