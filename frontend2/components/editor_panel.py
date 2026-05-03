import streamlit as st

def render_editor_panel():
    st.markdown("### Editor")
    
    active_file = st.session_state.get("active_file")
    
    if not active_file:
        st.info("No file selected. Click a file in the explorer.")
        return
    
    st.markdown(f"**{active_file.get('name', 'Untitled')}**")
    st.caption(active_file.get('path', ''))
    st.markdown("---")
    
    file_content = active_file.get('content', '')
    
    file_name = active_file.get('name', '')
    if file_name.endswith('.py'):
        language = 'python'
    elif file_name.endswith('.js'):
        language = 'javascript'
    elif file_name.endswith('.ts'):
        language = 'typescript'
    elif file_name.endswith('.tsx') or file_name.endswith('.jsx'):
        language = 'typescript' if file_name.endswith('.tsx') else 'javascript'
    elif file_name.endswith('.json'):
        language = 'json'
    elif file_name.endswith('.md'):
        language = 'markdown'
    elif file_name.endswith('.css'):
        language = 'css'
    elif file_name.endswith('.html'):
        language = 'html'
    else:
        language = 'plaintext'
    
    try:
        import streamlit_monaco as sm
        edited_content = sm.st_monaco(
            value=file_content,
            language=language,
            height=500,
        )
        
        if st.button("Save", key="save_file", use_container_width=True):
            st.session_state.active_file['content'] = edited_content
            st.success("File saved in session")
    except Exception as e:
        st.error(f"Editor error: {e}")
        st.text_area("File Content", value=file_content, height=500, key="fallback_editor")
