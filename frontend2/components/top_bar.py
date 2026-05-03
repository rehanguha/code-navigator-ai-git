import streamlit as st
from datetime import datetime

def render_top_bar():
    # Apply custom CSS for top bar
    st.markdown("""
    <style>
    .top-bar {
        padding: 10px 20px;
        background: linear-gradient(90deg, #f8f9fb 0%, #ffffff 100%);
        border-bottom: 1px solid #e5e7eb;
        margin-bottom: 15px;
        border-radius: 0;
    }
    .logo-text {
        font-size: 20px;
        font-weight: 700;
        color: #111827;
        letter-spacing: -0.5px;
    }
    .status-online { color: #10b981; font-size: 13px; }
    .status-offline { color: #ef4444; font-size: 13px; }
    .status-checking { color: #f59e0b; font-size: 13px; }
    .repo-name {
        font-size: 11px;
        color: #6b7280;
        margin-top: 2px;
    }
    .search-box {
        background-color: #f8f9fb;
        border: 1px solid #e5e7eb;
        border-radius: 8px;
        padding: 8px 12px;
    }
    .action-btn {
        background: white;
        border: 1px solid #e5e7eb;
        border-radius: 8px;
        padding: 8px 16px;
        font-size: 13px;
        color: #374151;
        transition: all 0.2s ease;
    }
    .action-btn:hover {
        background: #f3f4f6;
        border-color: #6366f1;
        color: #6366f1;
    }
    </style>
    """, unsafe_allow_html=True)

    col_logo, col_status, col_search, col_actions = st.columns([2, 1, 3, 3])
    
    with col_logo:
        st.markdown('<div class="logo-text">💻 CodeNavigator</div>', unsafe_allow_html=True)
    
    with col_status:
        status = st.session_state.get("status", "disconnected")
        if status == "connected":
            st.markdown('<span class="status-online">● Online</span>', unsafe_allow_html=True)
        elif status == "disconnected":
            st.markdown('<span class="status-offline">● Offline</span>', unsafe_allow_html=True)
        else:
            st.markdown('<span class="status-checking">● Checking</span>', unsafe_allow_html=True)
        
        repo_name = st.session_state.get("repo_name")
        if repo_name:
            st.markdown(f'<div class="repo-name">📦 {repo_name}</div>', unsafe_allow_html=True)
    
    with col_search:
        search_query = st.text_input(
            "Search",
            placeholder="Search codebase...",
            label_visibility="collapsed",
            key="search_input"
        )
    
    with col_actions:
        col_a, col_b, col_c, col_d = st.columns(4)
        with col_a:
            if st.button("🔍 Search", key="action_search", help="Semantic Code Search"):
                if st.session_state.get("repo_name"):
                    st.session_state.messages.append({
                        "role": "user",
                        "content": "Conduct Semantic Code Search",
                        "timestamp": int(datetime.now().timestamp() * 1000)
                    })
        with col_b:
            if st.button("📐 LLD", key="action_lld", help="Build Low-Level Design"):
                if st.session_state.get("repo_name"):
                    st.session_state.messages.append({
                        "role": "user",
                        "content": "Build LLD",
                        "timestamp": int(datetime.now().timestamp() * 1000)
                    })
        with col_c:
            if st.button("💬 Comment", key="action_comment", help="Add Inline Comments"):
                if st.session_state.get("repo_name"):
                    st.session_state.messages.append({
                        "role": "user",
                        "content": "Add Comments",
                        "timestamp": int(datetime.now().timestamp() * 1000)
                    })
        with col_d:
            if st.button("🚨 Debt", key="action_debt", help="Analyze Tech Debt"):
                if st.session_state.get("repo_name"):
                    st.session_state.messages.append({
                        "role": "user",
                        "content": "Analyze Tech Debt",
                        "timestamp": int(datetime.now().timestamp() * 1000)
                    })
