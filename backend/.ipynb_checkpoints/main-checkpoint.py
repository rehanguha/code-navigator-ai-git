# Imports
import os
from pydantic import BaseModel
from concurrent.futures import ThreadPoolExecutor
from fastapi import FastAPI, HTTPException
from fastapi.responses import StreamingResponse
from config import PORT, PROJECT_ROOT, INPUT_BASE_DIR, OUTPUT_BASE_DIR
from utils import logger, reset_session_stats, session_stats, log_session_final, history_lock, chat_histories
from helpers.inline_comments import (
    process_directory_recursive,
    create_unified_exports,
    )
from helpers.build_lld import build_lld_func
from helpers.tech_debt import analyze_tech_debt
from helpers.codesearch import stream_chat
from helpers.graph_generator import run_graph_workflow
from helpers.extractor import extract_repo_by_name


app = FastAPI(title="AI Code Navigator")


@app.get("/status")
async def get_status():
    return {"status": "success"}

# ENDPOINT 1: Inline comment document processing
class RepoPathRequest(BaseModel):
    input_repo: str

@app.post("/inlineComment")
async def document_repository(request: RepoPathRequest):

    repo_name = request.input_repo
    input_path = extract_repo_by_name(repo_name)
    #input_path = os.path.join(INPUT_BASE_DIR, repo_name)
    
    if not os.path.isdir(input_path):
        logger.error(f"Directory check failed. Looked in: {input_path}")
        raise HTTPException(status_code=404, detail=f"Path not found: {input_path}")

    reset_session_stats()
    
    repo_name = os.path.basename(input_path)
    output_path = os.path.join(OUTPUT_BASE_DIR, repo_name)      

    with ThreadPoolExecutor(max_workers=10) as executor:
        process_directory_recursive(input_path, output_path, input_path, executor)

    create_unified_exports(output_path)

    # logger.info(f"SESSION SUMMARY: {session_stats['total_tokens']} tokens")
    log_session_final(repo_name, "Inline comment and Repo process")
    
    try:
        logger.info("Starting sequential graph generation...")

        final_html_path = run_graph_workflow(output_path)
        
        log_session_final(repo_name, "Documentation & Graph")
        
        return {
            "status": "success",
            "repo_name": repo_name,
            "output_directory": output_path,
            "graph_report": final_html_path,
            "session_usage": session_stats.copy()
        }
    except Exception as e:
        logger.error(f"Graph step failed: {e}")
        raise HTTPException(status_code=500, detail="Documentation succeeded, but graph failed.")



# ENDPOINT 2: LLD Generation
@app.post("/buildLLD")
async def build_lld(request: RepoPathRequest):
    
    return build_lld_func(request.input_repo)



# ENDPOINT 3: TECH DEBT ANALYSIS
@app.post("/techdebtAnalyzer")
async def tech_debt_endpoint(request: RepoPathRequest):

    repo_name = request.input_repo
    logger.info(f"STARTING TECH DEBT ANALYSIS: {repo_name}")

    analysis_result = analyze_tech_debt(repo_name)
    
    if "error" in analysis_result:
        raise HTTPException(status_code=400, detail=analysis_result["error"])

    log_session_final(repo_name, "Tech Debt Analysis")
    return {
        "status": "success",
        "repo_name": repo_name,
        "analysis": analysis_result,
        "session_usage": session_stats.copy()
    }

# Endpoint 4 : Chat and codesearch
class ChatRequest(BaseModel):
    repo_name: str
    session_id: str # Required from frontend
    query: str
    mode: str = "medium"


@app.post("/chat/codesearch")
async def codesearch_endpoint(request: ChatRequest):
    
    logger.info(f"Chat request for {request.repo_name} | Mode: {request.mode}")

    return StreamingResponse(
        stream_chat(request.repo_name, request.session_id, request.query, request.mode),
        media_type="text/plain"
    )


@app.post("/chat/reset")
async def reset_chat_session(request_body: dict):
    # Payload: {"session_id": "abc"}
    sid = request_body.get("session_id")
    with history_lock:
        chat_histories[sid] = []
    return {"status": "success", "message": f"Session {sid} reset."}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=PORT)

