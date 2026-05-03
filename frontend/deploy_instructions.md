# Deploying to Vertex AI Workbench

This guide explains how to deploy and access the CodeNavigator AI application on a Google Cloud Vertex AI Workbench (Jupyter) instance.

## Option A: Using Docker (Recommended)

Docker is the most reliable way to run the app in a standardized environment.

1.  **Prepare the Project Bag**:
    Zip the project folder *excluding* `node_modules` and `dist`.
    ```bash
    zip -r code_navigator_ai.zip . -x "node_modules/*" "dist/*" ".git/*"
    ```

2.  **Upload to Workbench**:
    Use the JupyterLab "Upload Files" button to upload `code_navigator_ai.zip`.

3.  **Extract and Build**:
    Open a Terminal in JupyterLab:
    ```bash
    unzip code_navigator_ai.zip -d code_navigator_ai
    cd code_navigator_ai
    docker build -t code-navigator-ai .
    ```

4.  **Run**:
    ```bash
    docker run -d -p 8080:80 --name code-navigator code-navigator-ai
    ```

---

## Option B: Direct Execution (Quick Start)

If you prefer not to use Docker, you can run the dev server directly.

1.  **Extract and Install**:
    ```bash
    unzip code_navigator_ai.zip -d code_navigator_ai
    cd code_navigator_ai
    npm install
    ```

2.  **Run Dev Server**:
    ```bash
    npm run dev -- --host
    ```
    *Note: The `--host` flag is necessary for the server to be accessible outside the container.*

---

## Accessing the Application

Vertex AI Workbench instances are usually behind a firewall. To view the app in your local browser, use **SSH Port Forwarding**.

**On your local machine**, run:
```bash
gcloud compute ssh [INSTANCE_NAME] \
    --project [PROJECT_ID] \
    --zone [ZONE] \
    -- -L 8080:localhost:8080
```

Now, open [http://localhost:8080](http://localhost:8080) in your browser.

> [!TIP]
> If using **Option B (Vite Dev Server)**, the default port is `5173`. Adjust your SSH command to `-L 5173:localhost:5173`.
