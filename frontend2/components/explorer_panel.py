import streamlit as st
import os
import httpx

def get_file_tree_from_backend(repo_name):
    """Fetch file tree from backend"""
    try:
        # Use the backend API to list files
        backend_url = st.session_state.get("BACKEND_URL", "http://api:8086")
        # For now, return a simple structure
        # In production, you'd call a backend endpoint to list files
        return [
            {"name": "main.py", "path": f"{repo_name}/main.py", "type": "file"},
            {"name": "config.py", "path": f"{repo_name}/config.py", "type": "file"},
            {"name": "helpers/", "path": f"{repo_name}/helpers", "type": "folder", "children": [
                {"name": "extractor.py", "path": f"{repo_name}/helpers/extractor.py", "type": "file"},
                {"name": "build_lld.py", "path": f"{repo_name}/helpers/build_lld.py", "type": "file"},
                {"name": "graph_generator.py", "path": f"{repo_name}/helpers/graph_generator.py", "type": "file"},
            ]},
        ]
    except Exception as e:
        st.error(f"Error fetching file tree: {e}")
        return []

def render_file_tree(tree, depth=0):
    """Recursively render file tree"""
    for item in tree:
        indent = "&nbsp;" * (depth * 4)
        if item["type"] == "folder":
            if st.button(f"{indent}📁 {item['name']}", 
                         key=f"folder_{item['path']}", 
                         use_container_width=True):
                st.session_state[f"folder_expanded_{item['path']}"] = \
                    not st.session_state.get(f"folder_expanded_{item['path']}", False)
            
            if st.session_state.get(f"folder_expanded_{item['path']}", depth == 0):
                render_file_tree(item.get("children", []), depth + 1)
        else:
            if st.button(f"{indent}&nbsp;&nbsp;📄 {item['name']}", 
                         key=f"file_{item['path']}", 
                         use_container_width=True):
                try:
                    # Read file content from backend
                    backend_url = st.session_state.get("BACKEND_URL", "http://api:8086")
                    # For now, use placeholder content
                    content = f"# Content of {item['name']}\n\nThis is a placeholder.\n"
                    st.session_state.active_file = {
                        "name": item["name"],
                        "path": item["path"],
                        "type": "file",
                        "content": content,
                    }
                except Exception as e:
                    st.error(f"Error reading file: {e}")

def render_explorer_panel():
    st.markdown("### 📁 Explorer")
    
    repo_name = st.session_state.get("repo_name")
    if not repo_name:
        st.info("No codebase loaded. Upload a zip file to get started.")
        return
    
    st.markdown(f"**{repo_name}**")
    
    if st.button("🔄 Reset", key="explorer_reset"):
        st.session_state.repo_name = None
        st.session_state.file_tree = None
        st.session_state.open_files = []
        st.session_state.active_file = None
        st.rerun()
    
    st.markdown("---")
    
    # Build file tree if not cached
    if st.session_state.get("file_tree") is None:
        with st.spinner("Loading file tree..."):
            tree = get_file_tree_from_backend(repo_name)
            st.session_state.file_tree = tree
    
    # Render file tree
    if st.session_state.get("file_tree"):
        render_file_tree(st.session_state.file_tree)
    else:
        st.markdown("**Files:**")
        # Fallback to static list
        if st.button("main.py", key="file_main", use_container_width=True):
            st.session_state.active_file = {
                "name": "main.py",
                "path": f"{repo_name}/main.py",
                "type": "file",
                "content": "# Sample Python file\ndef hello():\n    print('Hello, World!')\n"
            }
        
        if st.button("config.py", key="file_config", use_container_width=True):
            st.session_state.active_file = {
                "name": "config.py", 
                "path": f"{repo_name}/config.py",
                "type": "file",
                "content": "# Configuration file\nPORT = 8086\nMODEL_NAME = 'gemini-3.1-pro-preview'\n"
            }
