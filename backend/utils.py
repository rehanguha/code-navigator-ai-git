# Imports
import logging
import threading
import xml.etree.ElementTree as ET
from xml.dom import minidom

# LOGGING CONFIGURATION
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    handlers=[
        logging.FileHandler("repo-process-logging.log", mode="a", encoding="utf-8"),
        logging.StreamHandler(),
    ],
)
logger = logging.getLogger(__name__)

# SESSION TRACKING
session_stats = {"prompt_tokens": 0, "candidate_tokens": 0, "total_tokens": 0}
stats_lock = threading.Lock()

# --- BACKEND CHAT STORAGE ---
# Structure: { "session_abc": [messages...], "session_xyz": [messages...] }
chat_histories = {}
history_lock = threading.Lock()

def update_stats(usage):
    """Thread-safe update of session token statistics with None handling."""
    if usage:
        with stats_lock:
            session_stats["prompt_tokens"] += getattr(usage, "prompt_token_count", 0) or 0
            session_stats["candidate_tokens"] += getattr(usage, "candidates_token_count", 0) or 0
            session_stats["total_tokens"] += getattr(usage, "total_token_count", 0) or 0

def reset_session_stats():
    with stats_lock:
        for key in session_stats:
            session_stats[key] = 0

def log_session_final(repo_name, task_label):
    """Unified session summary logger for end-of-process reporting."""
    with stats_lock:
        stats = session_stats.copy()
    
    summary = (
        f"\n{'='*50}\n"
        f"{task_label.upper()} COMPLETED: {repo_name}\n"
        f"Total Prompt Tokens:    {stats['prompt_tokens']}\n"
        f"Total Candidate Tokens: {stats['candidate_tokens']}\n"
        f"Total Session Tokens:   {stats['total_tokens']}\n"
        f"{'='*50}"
    )
    logger.info(summary)

def save_as_xml(data_list, root_name, item_name, file_path):
    """Helper to convert a list of dictionaries to a pretty-printed XML file."""
    root = ET.Element(root_name)
    for item_dict in data_list:
        item_el = ET.SubElement(root, item_name)
        for key, val in item_dict.items():
            child = ET.SubElement(item_el, key)
            child.text = str(val)

    xml_str = ET.tostring(root, encoding="utf-8")
    pretty_xml = minidom.parseString(xml_str).toprettyxml(indent="    ")

    with open(file_path, "w", encoding="utf-8") as f:
        f.write(pretty_xml)
