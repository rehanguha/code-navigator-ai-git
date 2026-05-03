# Imports
import os
from google.genai import types
from google import genai
from config import OUTPUT_BASE_DIR, MODEL_NAME, PROJECT_ID, LOCATION, MAX_CONTEXT
from utils import logger, update_stats, log_session_final, chat_histories, history_lock

# Initialize Client
client = genai.Client(vertexai=True, project=PROJECT_ID, location=LOCATION)

def get_chat_context(repo_name):
    repo_path = os.path.join(OUTPUT_BASE_DIR, repo_name)
    md_file = os.path.join(repo_path, GRAPH_DIR_NAME, "GRAPH_OUTPUT.md")
    json_file = os.path.join(repo_path, "unified_full_data.json")
    try:
        with open(md_file, "r", encoding="utf-8") as f: graph_ctx = f.read()
        with open(json_file, "r", encoding="utf-8") as f: code_ctx = f.read()
        return f"{graph_ctx}\n\nCodebase Details:\n{code_ctx}"
    except Exception as e:
        logger.error(f"Context load failed: {e}")
        return None

async def stream_chat(repo_name, session_id, query, mode="medium"):

    context = get_chat_context(repo_name)
    if not context:
        yield "Error: Codebase context not found."
        return

    # 1. Fetch History for this specific session
    with history_lock:
        history = chat_histories.get(session_id, [])
        # logger.info(f"\n\nChat History: {history}\n\n")


    system_instruction = f"You are an expert engineer. Use this codebase map:\n{context}"
    levels = {"minimal": "MINIMAL", "low": "LOW", "medium": "MEDIUM", "high": "HIGH"}

    config = types.GenerateContentConfig(
        system_instruction=system_instruction,
        thinking_config=types.ThinkingConfig(thinking_level=levels.get(mode, "MEDIUM")),
    )

    chat = client.chats.create(model=MODEL_NAME, config=config, history=history)
    full_response = ""

    try:
        response_stream = chat.send_message_stream(query)
        for chunk in response_stream:
            if chunk.text:
                full_response += chunk.text
                yield chunk.text
            if chunk.usage_metadata:
                update_stats(chunk.usage_metadata)

        # 2. Update Backend History for this session (Sliding window)
        with history_lock:
            history.append({"role": "user", "parts": [{"text": query}]})
            history.append({"role": "model", "parts": [{"text": full_response}]})
            chat_histories[session_id] = history[-20:] # Keep last 10 turns

        log_session_final(repo_name, f"Chat Session: {session_id}")
        
    except Exception as e:
        logger.error(f"Stream Error: {e}")
        yield f"Error: {str(e)}"
