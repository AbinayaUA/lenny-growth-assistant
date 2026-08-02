import argparse
import logging
import os
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from langchain_text_splitters import RecursiveCharacterTextSplitter
from sentence_transformers import SentenceTransformer
from supabase import Client, create_client

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(levelname)s - %(message)s",
    handlers=[logging.StreamHandler(sys.stdout)],
)
logger = logging.getLogger(__name__)


def get_supabase_client() -> Client:
    """Initialize and return the Supabase client."""
    # Ensure .env is loaded (assuming the script is run from the backend directory)
    load_dotenv()
    
    supabase_url = os.environ.get("SUPABASE_URL")
    supabase_key = os.environ.get("SUPABASE_KEY")
    
    if not supabase_url or not supabase_key:
        logger.error("SUPABASE_URL and SUPABASE_KEY must be set in environment or .env file.")
        sys.exit(1)
        
    return create_client(supabase_url, supabase_key)


def get_embedding_model(model_name: str = "all-MiniLM-L6-v2") -> SentenceTransformer:
    """Initialize and return the sentence-transformers model."""
    logger.info(f"Loading embedding model: {model_name}...")
    return SentenceTransformer(model_name)


def load_markdown_files(directory: str | Path) -> list[tuple[str, str]]:
    """
    Read all markdown files from the specified directory.
    Returns a list of tuples containing (filename, content).
    """
    dir_path = Path(directory)
    if not dir_path.exists() or not dir_path.is_dir():
        logger.error(f"Directory not found or is not a directory: {dir_path}")
        sys.exit(1)

    md_files = list(dir_path.glob("**/*.md"))
    logger.info(f"Found {len(md_files)} markdown files in {dir_path}")
    
    documents = []
    for file_path in md_files:
        try:
            with open(file_path, "r", encoding="utf-8") as f:
                content = f.read()
            if content.strip():
                # Store the relative filename as source or just the basename
                documents.append((file_path.name, content))
        except Exception as e:
            logger.warning(f"Failed to read {file_path}: {e}")
            
    return documents


def chunk_text(
    content: str, 
    chunk_size: int = 1000, 
    chunk_overlap: int = 150
) -> list[str]:
    """Split text into manageable chunks using LangChain's text splitter."""
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=chunk_size,
        chunk_overlap=chunk_overlap,
        length_function=len,
    )
    return splitter.split_text(content)


def batch_insert_to_supabase(
    client: Client,
    records: list[dict[str, Any]],
    batch_size: int = 100
) -> int:
    """Insert records into Supabase in batches to avoid payload limits."""
    total_inserted = 0
    
    for i in range(0, len(records), batch_size):
        batch = records[i : i + batch_size]
        try:
            # Using Supabase python client's insert mechanism
            response = client.table("documents").insert(batch).execute()
            if response.data:
                total_inserted += len(response.data)
                logger.info(f"Inserted batch {i // batch_size + 1} ({len(response.data)} chunks)")
        except Exception as e:
            logger.error(f"Error inserting batch {i // batch_size + 1}: {e}")
            
    return total_inserted


def main():
    parser = argparse.ArgumentParser(description="Ingest markdown files into Supabase pgvector.")
    parser.add_argument(
        "--dir", 
        type=str, 
        default="data/knowledge_base", 
        help="Directory containing markdown files (default: data/knowledge_base)"
    )
    parser.add_argument(
        "--repo",
        type=str,
        default=None,
        help="GitHub repository URL to clone and ingest markdown files from."
    )
    parser.add_argument(
        "--batch-size", 
        type=int, 
        default=100, 
        help="Batch size for Supabase insertion (default: 100)"
    )
    parser.add_argument(
        "--chunk-size", 
        type=int, 
        default=1000, 
        help="Target size of each text chunk (default: 1000)"
    )
    parser.add_argument(
        "--chunk-overlap", 
        type=int, 
        default=150, 
        help="Overlap size between text chunks (default: 150)"
    )
    
    args = parser.parse_args()
    
    logger.info("Starting ingestion process...")
    
    # 1. Initialize dependencies
    supabase_client = get_supabase_client()
    embedding_model = get_embedding_model()
    
    # 2. Load documents
    if args.repo:
        logger.info(f"Cloning repository {args.repo}...")
        with tempfile.TemporaryDirectory() as temp_dir:
            try:
                subprocess.run(["git", "clone", args.repo, temp_dir], check=True, capture_output=True, text=True)
                documents = load_markdown_files(temp_dir)
            except subprocess.CalledProcessError as e:
                logger.error(f"Failed to clone repository: {e.stderr}")
                sys.exit(1)
    else:
        documents = load_markdown_files(args.dir)

    if not documents:
        logger.warning("No documents found or processed. Exiting.")
        sys.exit(0)
        
    # 3. Chunk and embed
    logger.info(f"Chunking texts (size={args.chunk_size}, overlap={args.chunk_overlap})...")
    all_records = []
    
    for filename, content in documents:
        chunks = chunk_text(content, chunk_size=args.chunk_size, chunk_overlap=args.chunk_overlap)
        
        if not chunks:
            continue
            
        # Generate embeddings for all chunks of this file
        embeddings = embedding_model.encode(chunks, normalize_embeddings=True).tolist()
        
        # Prepare records for insertion
        for i, (chunk_text_data, embedding) in enumerate(zip(chunks, embeddings)):
            record = {
                "content": chunk_text_data,
                "embedding": embedding,
                "metadata": {
                    "source": filename,
                    "chunk_index": i,
                    "total_chunks": len(chunks)
                }
            }
            all_records.append(record)
            
    logger.info(f"Generated a total of {len(all_records)} chunks across all documents.")
    
    if not all_records:
        logger.warning("No chunks generated. Exiting.")
        sys.exit(0)
        
    # 4. Batch insert to Supabase
    logger.info(f"Inserting into Supabase (batch size = {args.batch_size})...")
    inserted_count = batch_insert_to_supabase(
        client=supabase_client,
        records=all_records,
        batch_size=args.batch_size
    )
    
    logger.info(f"Ingestion complete! Successfully inserted {inserted_count} out of {len(all_records)} chunks.")


if __name__ == "__main__":
    main()
