import streamlit as st
import time
import uuid
from datetime import datetime

# Import components
from components.top_bar import render_top_bar
from components.activity_bar import render_activity_bar
from components.explorer_panel import render_explorer_panel
from components.editor_panel import render_editor_panel
from components.chat_panel import render_chat_panel

# Import API client
from utils.api_client import health_check

# Page config
st.set_page_config(
    page_title="CodeNavigator AI",
    page_icon="💻",
    layout="wide",
    initial_sidebar_state="expanded",
)

# Load custom CSS
def load_css():
    st.markdown("""
    <style>
    .stApp {
        background-color: #ffffff;
    }
    #MainMenu {visibility: hidden;}
    header {visibility: hidden;}
    footer {visibility: hidden;}
    
    [data-testid="stSidebar"] {
        min-width: 60px !important;
        max-width: 60px !important;
        background-color: #f8f9fb !important;
        border-right: 1px solid #e5e7eb !important;
    }
    [data-testid="stSidebar"] > div:first-child {
        padding: 0 !important;
    }
    [data-testid="stSidebar"] section {
        padding: 15px 0 !important;
    }
    [data-testid="stSidebar"] .stButton > button {
        background: none !important;
        border: none !important;
        color: #9ca3af !important;
        padding: 8px 0 !important;
        width: 100% !important;
        font-size: 16px !important;
        transition: all 0.2s ease !important;
    }
    [data-testid="stSidebar"] .stButton > button:hover {
        color: #111827 !important;
        background: rgba(99, 102, 241, 0.08) !important;
    }
    
    .stButton > button {
        background-color: transparent;
        border: 1px solid #e5e7eb;
        color: #111827;
        border-radius: 8px;
        transition: all 0.2s ease;
    }
    .stButton > button:hover {
        background-color: rgba(99, 102, 241, 0.08);
        border-color: #6366f1;
        color: #6366f1;
    }
    
    .stTextInput > div > div > input {
        background-color: #f8f9fb;
        color: #111827;
        border: 1px solid #e5e7eb;
        border-radius: 8px;
    }
    .stTextInput > div > div > input:focus {
        border-color: #6366f1;
    }
    
    .main-panel {
        padding: 20px;
        background: #ffffff;
    }
    
    .panel-header {
        font-size: 16px;
        font-weight: 600;
        color: #111827;
        margin-bottom: 15px;
        padding-bottom: 10px;
        border-bottom: 1px solid #e5e7eb;
    }
    </style>
    """, unsafe_allow_html=True)

load_css()

# Initialize session state
def init_session_state():
    defaults = {
        "repo_name": None,
        "is_uploaded": False,
        "status": "checking",
        "messages": [],
        "session_id": f"session-{int(time.time())}-{uuid.uuid4().hex[:8]}",
        "ai_mode": "Explain",
        "file_tree": None,
        "open_files": [],
        "active_file": None,
        "theme": "light",
        "explorer_visible": True,
        "chat_visible": True,
    }
    for key, value in defaults.items():
        if key not in st.session_state:
            st.session_state[key] = value

init_session_state()

# Check backend status
def check_status():
    try:
        result = health_check()
        st.session_state.status = "connected" if result.get("status") == "success" else "disconnected"
    except Exception:
        st.session_state.status = "disconnected"

if st.session_state.status == "checking":
    check_status()

# Render ActivityBar (sidebar)
render_activity_bar()

# Main content area
if not st.session_state.repo_name:
    # Initial screen - upload codebase
    st.markdown("## 💻 CodeNavigator AI")
    st.markdown("Upload a zip file of your codebase to get started.")
    
    uploaded_file = st.file_uploader("Upload Codebase (ZIP)", type=["zip"])
    if uploaded_file:
        with st.spinner("Uploading and extracting codebase..."):
            try:
                from utils.api_client import upload_codebase
                import tempfile
                import os
                
                # Save uploaded file to temp location
                temp_dir = "/tmp"
                temp_path = os.path.join(temp_dir, uploaded_file.name)
                with open(temp_path, "wb") as f:
                    f.write(uploaded_file.getbuffer())
                
                # Call backend API
                result = upload_codebase(temp_path, uploaded_file.name)
                st.session_state.repo_name = result.get("repo_name")
                st.session_state.is_uploaded = True
                st.success(f"Successfully uploaded: {st.session_state.repo_name}")
                
                # Clean up temp file
                try:
                    os.unlink(temp_path)
                except:
                    pass
                
                st.rerun()
            except Exception as e:
                import traceback
                st.error(f"Upload failed: {str(e)}")
                with st.expander("Detailed error"):
                    st.code(traceback.format_exc())
else:
    # Top bar
    render_top_bar()
    
    # Main layout with three panels (Explorer, Editor, Chat)
    if st.session_state.explorer_visible and st.session_state.chat_visible:
        col_explorer, col_editor, col_chat = st.columns([1, 2, 1])
    elif st.session_state.explorer_visible and not st.session_state.chat_visible:
        col_explorer, col_editor = st.columns([1, 3])
        col_chat = None
    elif not st.session_state.explorer_visible and st.session_state.chat_visible:
        col_editor, col_chat = st.columns([2, 1])
        col_explorer = None
    else:
        col_editor = st.columns([1])[0]
        col_explorer, col_chat = None, None
    
    # Render panels
    if col_explorer:
        with col_explorer:
            render_explorer_panel()
    
    with col_editor:
        render_editor_panel()
    
    if col_chat:
        with col_chat:
            render_chat_panel()

# Auto-refresh status
if st.session_state.status != "checking":
    time.sleep(0.1)
    check_status()
