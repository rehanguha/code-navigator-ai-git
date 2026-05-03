# helpers/build_lld.py
import os
import re
import json
import tempfile
import logging
import threading
from pathlib import Path
from typing import Optional
from fastapi import HTTPException
from concurrent.futures import ThreadPoolExecutor
from google.genai import types
from google import genai

from config import MODEL_NAME, OUTPUT_BASE_DIR, MAX_WORKERS, PROJECT_ID, LOCATION
from utils import logger, update_stats, log_session_final, session_stats, stats_lock


# Initialize Client
client = genai.Client(vertexai=True, project=PROJECT_ID, location=LOCATION)

# --- PDF UTILITIES ---

MERMAID_FENCE_RE = re.compile(r"^```mermaid\s*\n(.*?)\n```", re.MULTILINE | re.DOTALL)

DOWNGRADE_PROMPT_TEMPLATE = """You are rewriting a Mermaid diagram so it renders in the old Mermaid version
                                bundled with the Python `mmdc` / `phasma` package (circa Mermaid 8). Preserve
                                every node and every edge; preserve node labels and edge labels verbatim where possible.
                                
                                STRICT RULES:
                                - Start the diagram with `graph TD` or `graph LR` only.
                                - Do NOT use `subgraph ... end` blocks.
                                - Node shapes allowed: `id[Rectangle]`, `id(Rounded)`, `id((Circle))`, `id{Diamond}`.
                                - Edges: `-->`, `---`, with optional labels.
                                - Return ONLY the rewritten Mermaid source - no prose, no code fences.
                                
                                DIAGRAM TO REWRITE:
                                __MERMAID_SOURCE__
                                """

def generate_llm_content_helper(prompt: str) -> str:
    try:
        config = types.GenerateContentConfig(
            temperature=1.0,
            thinking_config=types.ThinkingConfig(thinking_level="HIGH"),
        )
        response = client.models.generate_content(model=MODEL_NAME, contents=prompt, config=config)
        update_stats(response.usage_metadata)
        return response.text.strip()
    except Exception as e:
        logger.error(f"LLM Error in PDF helper: {e}")
        return ""

def _strip_code_fences(text: str) -> str:
    text = text.strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if lines: lines = lines[1:]
        if lines and lines[-1].strip().startswith("```"): lines = lines[:-1]
        text = "\n".join(lines).strip()
    return text

def downgrade_block(src: str) -> Optional[str]:
    prompt = DOWNGRADE_PROMPT_TEMPLATE.replace("__MERMAID_SOURCE__", src)
    out = generate_llm_content_helper(prompt)
    if not out: return None
    return _strip_code_fences(out)

def rewrite_markdown(md: str) -> tuple[str, int, int]:
    matches = list(MERMAID_FENCE_RE.finditer(md))
    if not matches: return md, 0, 0

    with ThreadPoolExecutor(max_workers=MAX_WORKERS) as executor:
        futures = {i: executor.submit(downgrade_block, m.group(1)) for i, m in enumerate(matches)}
        results = {i: fut.result() for i, fut in futures.items()}

    ok, fail, pieces, cursor = 0, 0, [], 0
    for i, m in enumerate(matches):
        pieces.append(md[cursor:m.start()])
        rewritten_src = results.get(i)
        if rewritten_src:
            pieces.append(f"```mermaid\n{rewritten_src}\n```")
            ok += 1
        else:
            pieces.append(m.group(0))
            fail += 1
        cursor = m.end()
    pieces.append(md[cursor:])
    return "".join(pieces), ok, fail

def remove_links_keep_text(markdown: str) -> str:
    markdown = re.sub(r'\[(.*?)\]\((.*?)\)', r'\1', markdown)
    markdown = re.sub(r'\[(.*?)\]\[[^\]]*\]', r'\1', markdown)
    markdown = re.sub(r'^\[[^\]]+\]:\s+.*$', '', markdown, flags=re.MULTILINE)
    markdown = re.sub(r'<https?:\/\/[^>]+>', '', markdown)
    markdown = re.sub(r'<a\s+[^>]*href="[^"]*"[^>]*>(.*?)</a>', r'\1', markdown, flags=re.IGNORECASE)
    return markdown

def _render_mermaid_to_png(markdown_text: str, image_dir: Path) -> tuple[str, int, int]:
    from mmdc import MermaidConverter
    converter = MermaidConverter()
    state = {"i": 0, "ok": 0, "fail": 0}

    def replace(match: re.Match) -> str:
        state["i"] += 1
        img_path = image_dir / f"mermaid_{state['i']}.png"
        try:
            converter.to_png(input=match.group(1), output_file=img_path)
            state["ok"] += 1
            return f"![mermaid diagram {state['i']}]({img_path.name})"
        except Exception:
            state["fail"] += 1
            return match.group(0)

    rewritten = MERMAID_FENCE_RE.sub(replace, markdown_text)
    return rewritten, state["ok"], state["fail"]

def build_pdf(md_path: Path, pdf_path: Path, title: str) -> Optional[Path]:
    try:
        from mmdc import MermaidConverter
        from markdown_pdf import MarkdownPdf, Section
    except ImportError:
        logger.error("Run: pip install mmdc markdown-pdf")
        return None

    md = md_path.read_text(encoding="utf-8")
    with tempfile.TemporaryDirectory(prefix="mmdc_") as tmp:
        tmp_dir = Path(tmp)
        rewritten, ok, fail = _render_mermaid_to_png(md, tmp_dir)
        try:
            pdf = MarkdownPdf(toc_level=2, optimize=True)
            pdf.add_section(Section(rewritten, root=str(tmp_dir)))
            pdf.meta["title"] = title
            pdf.save(str(pdf_path))
            return pdf_path
        except Exception as e:
            logger.error(f"markdown-pdf failed: {e}")
            return None

# --- PDF WORKFLOW WRAPPER ---

def run_pdf_export_workflow(input_md_path: Path, output_pdf_path: Optional[Path] = None, title: Optional[str] = None):
    if not input_md_path.is_file():
        logger.error(f"Input file not found: {input_md_path}")
        return None

    rewritten_md_path = input_md_path.with_suffix(".mmdc.md")
    final_pdf_path = output_pdf_path or input_md_path.with_suffix(".pdf")
    document_title = title or input_md_path.stem

    try:
        md_text = input_md_path.read_text(encoding="utf-8")
        cleaned_md = remove_links_keep_text(md_text)
        rewritten_md_content, ok, fail = rewrite_markdown(cleaned_md)
        
        rewritten_md_path.write_text(rewritten_md_content, encoding="utf-8")
        produced = build_pdf(rewritten_md_path, final_pdf_path, document_title)
        
        if rewritten_md_path.exists():
            os.remove(rewritten_md_path)
        return produced
    except Exception as e:
        logger.error(f"PDF Workflow Error: {e}")
        return None

# --- FINAL INTEGRATED LLD FUNCTION ---

def build_lld_func(repo_name: str):
    repo_path = os.path.join(OUTPUT_BASE_DIR, repo_name)
    json_file = os.path.join(repo_path, "unified_full_data.json")

    if not os.path.exists(json_file):
        raise HTTPException(status_code=404, detail="Run /inlineComment first.")

    with open(json_file, "r", encoding="utf-8") as f:
        unified_code = f.read()

    lld_prompt = f"""
                    SYSTEM INSTRUCTIONS:
                    You are an expert Software Architect. Generate a comprehensive Low-Level Design (LLD)
                    document based strictly on the provided codebase. Use Mermaid.js for diagrams.
                    Output Format: Markdown. A4 size compatible.
                
                    LLD REQUIREMENTS:
                    1. Class Descriptions and methods.
                    2. Detailed Algorithm Logic.
                    3. Sequence Diagrams (Mermaid.js).
                    4. API endpoints & schemas.
                    5. Data Schemas.
                    6. Error-handling strategies.
                
                    Unified code data:
                    {unified_code}
                    """

    logger.info(f"Starting LLD stream generation for {repo_name}...")
    full_lld_content = ""

    try:
        # 1. Generate LLD Markdown via Stream
        config = types.GenerateContentConfig(temperature=0.0)
        response_stream = client.models.generate_content_stream(model=MODEL_NAME, contents=lld_prompt, config=config)

        for chunk in response_stream:
            if chunk.text: full_lld_content += chunk.text
            if hasattr(chunk, "usage_metadata") and chunk.usage_metadata:
                update_stats(chunk.usage_metadata)

        # Save the master Markdown
        md_file_path = Path(os.path.join(repo_path, "README_LLD.md"))
        md_file_path.write_text(full_lld_content, encoding="utf-8")

        # 2. Trigger PDF Workflow
        logger.info(f"Starting PDF conversion for {repo_name}...")
        pdf_file_path = md_file_path.with_suffix(".pdf")
        produced_pdf = run_pdf_export_workflow(
            input_md_path=md_file_path,
            output_pdf_path=pdf_file_path,
            title=f"LLD - {repo_name}"
        )

        with stats_lock:
            current_usage = session_stats.copy()

        log_session_final(repo_name, "Build LLD + PDF")

        return {
            "status": "success",
            "repo_name": repo_name,
            "markdown": str(md_file_path),
            "pdf": str(produced_pdf) if produced_pdf else "Failed",
            "session_usage": current_usage,
        }

    except Exception as e:
        logger.error(f"Failed LLD process for {repo_name}: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))
