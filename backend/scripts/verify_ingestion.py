import os
import sys
from dotenv import load_dotenv
from supabase import create_client

# Ensure imports work when run from backend directory
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

load_dotenv()
supabase_url = os.environ.get("SUPABASE_URL")
supabase_key = os.environ.get("SUPABASE_KEY")

if not supabase_url or not supabase_key:
    print("Error: Supabase credentials missing.")
    sys.exit(1)

client = create_client(supabase_url, supabase_key)

def verify():
    print("Fetching chunks from Supabase...")
    # Fetch in batches if necessary, but we can just query aggregates or fetch all
    # To avoid payload too large, let's fetch in pages
    all_docs = []
    limit = 1000
    offset = 0
    while True:
        res = client.table("documents").select("content, metadata").range(offset, offset + limit - 1).execute()
        if not res.data:
            break
        all_docs.extend(res.data)
        offset += limit

    total_chunks = len(all_docs)
    print(f"Total chunks found: {total_chunks}")
    
    if total_chunks == 0:
        print("Verification Failed: No chunks found in database.")
        sys.exit(1)

    # Verification 1: Average chunk size
    total_length = sum(len(doc["content"]) for doc in all_docs)
    avg_size = total_length / total_chunks
    print(f"Average chunk size: {avg_size:.2f} characters")
    
    # Verification 2: Metadata presence
    missing_metadata = 0
    for doc in all_docs:
        meta = doc.get("metadata", {})
        if not all(k in meta for k in ["episode", "speaker", "timestamp", "source"]):
            missing_metadata += 1

    print(f"Chunks missing metadata: {missing_metadata}")

    # Verification 3: Duplicates
    contents = set()
    duplicates = 0
    for doc in all_docs:
        c = doc["content"].strip()
        if c in contents:
            duplicates += 1
        else:
            contents.add(c)
            
    print(f"Duplicate chunks found: {duplicates}")

    if 400 <= avg_size <= 600 and missing_metadata == 0 and duplicates == 0:
        print("\nSUCCESS: Verification passed!")
        print("- Average chunk size is approx ~500 characters")
        print("- Metadata (episode, speaker, timestamp, source) is present on 100% of chunks")
        print("- Deduplication confirmed (0 duplicates found)")
    else:
        print("\nFAILURE: Verification failed.")
        
if __name__ == "__main__":
    verify()
