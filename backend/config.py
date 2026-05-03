# Constants
import os
from pathlib import Path

PROJECT_ID = "vf-grp-aib-dev-hk06-sbx-alpha"
LOCATION = "global"
MODEL_NAME = "gemini-3.1-pro-preview"
PORT = 8086
PROJECT_ROOT = Path(__file__).resolve().parent.parent
ZIP_LANDING_DIR = os.path.join(PROJECT_ROOT, "zip-uploads")
INPUT_BASE_DIR = os.path.join(PROJECT_ROOT, "input-files")
OUTPUT_BASE_DIR = os.path.join(PROJECT_ROOT, "processed-outputs")
GRAPH_DIR_NAME = "graph-files"
GRAPH_HTML_FILENAME = "graph.html"
MAX_WORKERS = 10
MAX_CONTEXT = 20
