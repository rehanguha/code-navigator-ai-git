# Imports
import os
import json
import shutil
from concurrent.futures import ThreadPoolExecutor, as_completed
from google import genai
from google.genai import types
from config import PROJECT_ID, LOCATION, MODEL_NAME
from utils import logger, update_stats, save_as_xml

# Initialize Client
client = genai.Client(vertexai=True, project=PROJECT_ID, location=LOCATION)


def generate_llm_content(prompt: str, task_name: str = "Task"):
    try:
        config = types.GenerateContentConfig(
            temperature=0.0,
            thinking_config=types.ThinkingConfig(thinking_level="HIGH"),
        )
        response = client.models.generate_content(
            model=MODEL_NAME, contents=prompt, config=config
        )
        update_stats(response.usage_metadata)
        usage = response.usage_metadata
        logger.info(
            f"[{task_name}] Tokens: P={usage.prompt_token_count}, C={usage.candidates_token_count}"
        )
        return response.text.strip()
    except Exception as e:
        logger.error(f"LLM Error during {task_name}: {e}")
        return "Process failed."


def process_file_task(in_path, out_path):
    try:
        with open(in_path, "r", encoding="utf-8") as f:
            code = f.read()
        filename = os.path.basename(in_path)
        _, ext = os.path.splitext(in_path)
        prompt = f"Add detailed docstrings and inline comments to this {ext} code. Return ONLY code.\n\nCODE:\n{code}"
        commented_code = generate_llm_content(
            prompt, task_name=f"Documenting {filename}"
        )
        if commented_code.startswith("```"):
            commented_code = "\n".join(
                commented_code.splitlines()[1:-1]
            ).strip()
        os.makedirs(os.path.dirname(out_path), exist_ok=True)
        with open(out_path, "w", encoding="utf-8") as f:
            f.write(commented_code)
        return {"filename": filename, "code_context": commented_code[:1000]}
    except Exception as e:
        logger.error(f"Error documenting {in_path}: {e}")
        return None


def process_directory_recursive(
    current_in_dir, current_out_dir, root_in_dir, executor
):
    items = os.listdir(current_in_dir)
    file_tasks, subdir_tasks, all_files_in_dir, local_code_contexts = (
        [],
        [],
        [],
        [],
    )

    for item in items:
        in_item_path = os.path.join(current_in_dir, item)
        out_item_path = os.path.join(current_out_dir, item)
        if os.path.isdir(in_item_path):
            if not item.startswith("."):
                subdir_tasks.append(
                    executor.submit(
                        process_directory_recursive,
                        in_item_path,
                        out_item_path,
                        root_in_dir,
                        executor,
                    )
                )
        else:
            all_files_in_dir.append(item)
            if item.endswith((".py", ".sql")):
                file_tasks.append(
                    executor.submit(
                        process_file_task, in_item_path, out_item_path
                    )
                )
            else:
                os.makedirs(current_out_dir, exist_ok=True)
                shutil.copy2(in_item_path, out_item_path)

    for future in as_completed(file_tasks):
        res = future.result()
        if res:
            local_code_contexts.append(res)
    for future in as_completed(subdir_tasks):
        future.result()

    rel_path = os.path.relpath(current_in_dir, root_in_dir)
    if all_files_in_dir:
        prompt = f"""
                    Act as a Lead Architect. Write a professional 'summary.md' for the directory: '{rel_path}'.

                    ALL Files and subdirectories present in this directory: {all_files_in_dir}

                    Technical context from code files (.py/.sql):
                    {json.dumps(local_code_contexts)}

                    Instructions:
                    1. Describe the role of this directory.
                    2. Explain the significance of the files (code and non-code).
                    3. Mention how subdirectories fit in.
                    Return ONLY valid Markdown.
                    """
        summary_md = generate_llm_content(
            prompt, task_name=f"Summary {rel_path}"
        )
        os.makedirs(current_out_dir, exist_ok=True)
        with open(
            os.path.join(current_out_dir, "directory-readme.md"),
            "w",
            encoding="utf-8",
        ) as f:
            f.write(summary_md)


def create_unified_exports(output_dir):
    metadata_list, full_data_list, all_code_files = [], [], []

    for root, _, files in os.walk(output_dir):
        for file in files:
            if file.endswith((".py", ".sql")):
                all_code_files.append(os.path.join(root, file))

    def gen_metadata(fp):
        with open(fp, "r", encoding="utf-8") as f:
            content = f.read()
        filename = os.path.basename(fp)
        try:
            tokens = client.models.count_tokens(
                model=MODEL_NAME, contents=content
            ).total_tokens
        except:
            tokens = 0

        prompt = f"""
                    Provide a detailed technical summary of the following file: {filename}.
                    Describe its main purpose, the key functions or classes it defines,
                    and its role within the application logic.
                    Format the response as a single, well-structured paragraph.

                    CODE:
                    {content}
                    """
        summary = generate_llm_content(
            prompt, task_name=f"Detailed Summary {filename}"
        )

        return {
            "name": filename,
            "path": os.path.relpath(fp, output_dir),
            "summary": summary,
            "code": content,
            "tokens": tokens,
        }

    with ThreadPoolExecutor(max_workers=10) as executor:
        futures = [executor.submit(gen_metadata, fp) for fp in all_code_files]
        for future in as_completed(futures):
            res = future.result()
            base = {
                "file_name": res["name"],
                "file_path": res["path"],
                "language": "python" if res["name"].endswith(".py") else "sql",
                "summary": res["summary"],
                "token_count": res["tokens"],
            }
            metadata_list.append(base)
            full_data_list.append({**base, "code_content": res["code"]})

    with open(
        os.path.join(output_dir, "unified_metadata.json"), "w", encoding="utf-8"
    ) as f:
        json.dump(metadata_list, f, indent=4, ensure_ascii=False)

    with open(
        os.path.join(output_dir, "unified_full_data.json"),
        "w",
        encoding="utf-8",
    ) as f:
        json.dump(full_data_list, f, indent=4, ensure_ascii=False)

    save_as_xml(
        metadata_list,
        "RepositoryMetadata",
        "File",
        os.path.join(output_dir, "unified_metadata.xml"),
    )
    save_as_xml(
        full_data_list,
        "RepositoryFullData",
        "File",
        os.path.join(output_dir, "unified_full_data.xml"),
    )

    logger.info("Unified JSON and XML files created successfully.")
