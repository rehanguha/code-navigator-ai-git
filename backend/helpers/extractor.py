import os
import zipfile
import shutil
from config import ZIP_LANDING_DIR, INPUT_BASE_DIR
from utils import logger

def extract_repo_by_name(repo_name: str):
    """
    Locates repo_name.zip, extracts it, and flattens nested folders 
    to ensure the structure is repo_name/files.
    """
    zip_path = os.path.join(ZIP_LANDING_DIR, f"{repo_name}.zip")
    extract_to = os.path.join(INPUT_BASE_DIR, repo_name)

    if not os.path.exists(zip_path):
        raise FileNotFoundError(f"Zip file not found at: {zip_path}")

    # 1. Clean and Create fresh extraction folder
    if os.path.exists(extract_to):
        shutil.rmtree(extract_to)
    os.makedirs(extract_to, exist_ok=True)

    # 2. Extract
    logger.info(f"Unzipping {repo_name}.zip...")
    with zipfile.ZipFile(zip_path, 'r') as zip_ref:
        zip_ref.extractall(extract_to)

    # 3. FLATTENING LOGIC:
    # Check if there is only one item in the extracted folder and it is a directory
    items = [i for i in os.listdir(extract_to) if not i.startswith('.')]
    
    if len(items) == 1:
        nested_path = os.path.join(extract_to, items[0])
        if os.path.isdir(nested_path):
            logger.info(f"Flattening nested directory: {items[0]}")
            
            # Move all contents from abc/abc/* to abc/*
            for sub_item in os.listdir(nested_path):
                s = os.path.join(nested_path, sub_item)
                d = os.path.join(extract_to, sub_item)
                shutil.move(s, d)
            
            # Remove the now-empty nested directory
            os.rmdir(nested_path)
    
    return extract_to
