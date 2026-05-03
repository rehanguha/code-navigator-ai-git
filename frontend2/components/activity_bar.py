import streamlit as st

def render_activity_bar():
    # Apply custom CSS for activity bar
    st.markdown("""
    <style>
    .activity-bar {
        padding: 15px 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 20px;
    }
    .activity-icon {
        width: 40px;
        height: 40px;
        border-radius: 8px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: all 0.2s ease;
        background: transparent;
        border: none;
    }
    .activity-icon:hover {
        background: rgba(99, 102, 241, 0.1);
    }
    .activity-divider {
        width: 80%;
        height: 1px;
        background: #e5e7eb;
        margin: 5px 0;
    }
    .spacer {
        flex: 1;
    }
    </style>
    """, unsafe_allow_html=True)

    with st.sidebar:
        st.markdown('<div class="activity-bar">', unsafe_allow_html=True)
        
        # Top section - icons in order: doc, jira, gitlab, github, then rest
        st.button("📖", key="ab_docs", help="Documentation")
        st.button("🟦", key="ab_jira", help="Jira")
        st.button("🦊", key="ab_gitlab", help="GitLab")
        st.button("🐙", key="ab_github", help="GitHub")
        
        st.markdown('<hr class="activity-divider">', unsafe_allow_html=True)
        
        st.button("📁", key="ab_explorer", help="Explorer")
        st.button("🔀", key="ab_pr", help="Pull Requests")
        st.button("❗", key="ab_issues", help="Issues")
        st.button("🌿", key="ab_branches", help="Branches")
        
        st.markdown('<div class="spacer"></div>', unsafe_allow_html=True)
        
        # Theme toggle
        theme = st.session_state.get("theme", "dark")
        theme_label = "☀️" if theme == "dark" else "🌙"
        if st.button(theme_label, key="ab_theme", help="Toggle Theme"):
            st.session_state.theme = "light" if theme == "dark" else "dark"
            st.rerun()
        
        st.button("⚙️", key="ab_settings", help="Settings")
        
        st.markdown('</div>', unsafe_allow_html=True)
