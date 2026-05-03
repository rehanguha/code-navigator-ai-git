import httpx
from typing import Dict, Any, Generator
import os

BACKEND_URL = os.environ.get("BACKEND_URL", "http://api:8086")

def health_check():
    try:
        with httpx.Client(base_url=BACKEND_URL, timeout=5.0) as client:
            response = client.get("/status")
            response.raise_for_status()
            return response.json()
    except Exception as e:
        return {"status": "disconnected", "error": str(e)}

def upload_codebase(file_path, filename):
    with httpx.Client(base_url=BACKEND_URL, timeout=60.0) as client:
        with open(file_path, "rb") as f:
            files = {"file": (filename, f, "application/zip")}
            response = client.post("/upload", files=files)
            response.raise_for_status()
            return response.json()

def inline_comment(repo_name):
    with httpx.Client(base_url=BACKEND_URL, timeout=300.0) as client:
        response = client.post("/inlineComment", json={"input_repo": repo_name})
        response.raise_for_status()
        return response.json()

def build_lld(repo_name):
    with httpx.Client(base_url=BACKEND_URL, timeout=300.0) as client:
        response = client.post("/buildLLD", json={"input_repo": repo_name})
        response.raise_for_status()
        return response.json()

def tech_debt_analyzer(repo_name):
    with httpx.Client(base_url=BACKEND_URL, timeout=300.0) as client:
        response = client.post("/techdebtAnalyzer", json={"input_repo": repo_name})
        response.raise_for_status()
        return response.json()

def stream_chat(repo_name, session_id, query, mode="medium"):
    with httpx.Client(base_url=BACKEND_URL, timeout=None) as client:
        payload = {
            "repo_name": repo_name,
            "session_id": session_id,
            "query": query,
            "mode": mode
        }
        with client.stream("POST", "/chat/codesearch", json=payload) as response:
            response.raise_for_status()
            for chunk in response.iter_text():
                yield chunk

def reset_chat_session(session_id):
    with httpx.Client(base_url=BACKEND_URL, timeout=10.0) as client:
        response = client.post("/chat/reset", json={"session_id": session_id})
        response.raise_for_status()
        return response.json()
