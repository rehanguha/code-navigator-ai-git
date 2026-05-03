# Imports
import os
import json
from google.genai import types
from google import genai
from config import OUTPUT_BASE_DIR, MODEL_NAME, PROJECT_ID, LOCATION
from utils import logger, update_stats


# Initialize Client
client = genai.Client(vertexai=True, project=PROJECT_ID, location=LOCATION)

def analyze_tech_debt(repo_name):
    """Performs static analysis and generates a Technical Debt JSON report."""
    
    # 1. Locate the unified data in the parent processed-outputs directory
    repo_path = os.path.join(OUTPUT_BASE_DIR, repo_name)
    json_file = os.path.join(repo_path, "unified_full_data.json")

    if not os.path.exists(json_file):
        logger.error(f"Analysis failed: Unified data missing at {json_file}")
        return {"error": f"Unified data for '{repo_name}' not found. Run /inlineComment first."}

    with open(json_file, 'r', encoding='utf-8') as f:
        code_data = f.read()

    # 2. Tech Debt Prompt
    prompt = f"""
                System Instruction: Act as a Senior Software Architect. Perform a static analysis of the provided code 
                and output a strict JSON object containing a Technical Debt Assessment.
                
                JSON Schema Requirements:
                - overall_score: Integer (0-100), where 100 is no debt.
                - language_info: {{ "primary_language": str, "frameworks_detected": list }}
                - sub_scores: {{ "maintainability": int, "security": int, "reliability": int, "complexity": int }}
                - analysis_summary: A brief executive overview.
                - improvements: [{{ "issue": str, "priority": 1-4, "category": str, "remediation_steps": str }}]
                - roadmap: A list of the top 3 most impactful files or modules to refactor first.

                Input Code:
                {code_data}
                
                Return ONLY the raw JSON object. Do not include markdown formatting or backticks.
                """

    try:
        logger.info(f"Analyzing technical debt for: {repo_name}")
        
        config = types.GenerateContentConfig(
            temperature=0.0,
            thinking_config=types.ThinkingConfig(thinking_level="HIGH"),
            response_mime_type="application/json"  # Forces model to return valid JSON
        )
        
        response = client.models.generate_content(
            model=MODEL_NAME, 
            contents=prompt, 
            config=config
        )
        
        # Update session stats via shared utils
        update_stats(response.usage_metadata)
        
        # Parse the response text as JSON
        analysis_result = json.loads(response.text.strip())
        
        # 3. Save the result as a new JSON file in the processed repo directory
        output_file = os.path.join(repo_path, "tech_debt_analysis.json")
        with open(output_file, 'w', encoding='utf-8') as f:
            json.dump(analysis_result, f, indent=4, ensure_ascii=False)
            
        logger.info(f"Tech debt analysis saved to: {output_file}")
        return analysis_result

    except Exception as e:
        logger.error(f"Exception during tech debt analysis for {repo_name}: {e}")
        return {"error": str(e)}
