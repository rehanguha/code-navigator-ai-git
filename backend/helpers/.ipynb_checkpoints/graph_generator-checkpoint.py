# Imports
import ast
import json
import hashlib
import datetime
import re
from dataclasses import dataclass, asdict
from pathlib import Path
from typing import Optional

import networkx as nx
from pyvis.network import Network

try:
    import community as community_louvain
    HAS_LOUVAIN = True
except ImportError:
    HAS_LOUVAIN = False
    print("⚠ python-louvain not installed — community detection skipped")

import os
from config import OUTPUT_BASE_DIR, GRAPH_DIR_NAME, GRAPH_HTML_FILENAME
from utils import logger

# WORKING_DIR = "processed-outputs"  
GRAPH_OUTPUT_DIR = None
GRAPH_VERSION = "1.0"

CODE_EXTENSIONS = {".py"}

BUILTIN_IGNORES = {
    ".git", "__pycache__", ".ipynb_checkpoints",
    "node_modules", "dist", "build", "coverage",
    ".graph", ".venv", "venv", "env"
}

INCLUDE_NON_CODE_FILES = True
NON_CODE_EXTENSIONS    = {".md", ".txt", ".json", ".yaml", ".yml", ".toml", ".cfg", ".ini", ".csv"}
NON_CODE_IGNORES       = {"package-lock.json", "poetry.lock", "yarn.lock", "*.min.js"}





@dataclass
class Node:
    id: str
    type: str
    file: str
    line: int
    line_end: int
    language: str
    summary: str
    community: int = -1


@dataclass
class Edge:
    source: str
    target: str
    type: str
    label: str = ""


print("Models defined ✓")


def load_graphignore(root: Path) -> list:
    ignore_path = root / ".graphignore"
    patterns = []
    if ignore_path.exists():
        for line in ignore_path.read_text().splitlines():
            line = line.strip()
            if line and not line.startswith("#"):
                escaped = re.escape(line).replace(r"\*\*", ".*").replace(r"\*", "[^/]*")
                try:
                    patterns.append(re.compile(escaped))
                except re.error:
                    pass
    return patterns


def should_ignore(path: Path, extra_patterns: list) -> bool:
    if any(part in BUILTIN_IGNORES for part in path.parts):
        return True
    path_str = str(path)
    for p in extra_patterns:
        if p.search(path_str):
            return True
    return False


def is_non_code_ignored(path: Path) -> bool:
    """Checks filename against NON_CODE_IGNORES patterns."""
    name = path.name
    for pattern in NON_CODE_IGNORES:
        if pattern.startswith("*"):
            if name.endswith(pattern[1:]):
                return True
        elif name == pattern:
            return True
    return False


def walk_workspace(root_dir: str):
    root          = Path(root_dir).resolve()
    extra_patterns = load_graphignore(root)
    code_files    = []
    asset_files   = []

    for path in sorted(root.rglob("*")):
        if not path.is_file():
            continue
        if should_ignore(path, extra_patterns):
            continue

        if path.suffix in CODE_EXTENSIONS:
            code_files.append(path)
        elif INCLUDE_NON_CODE_FILES and path.suffix in NON_CODE_EXTENSIONS:
            if not is_non_code_ignored(path):
                asset_files.append(path)

    print(f"Walker found: {len(code_files)} code files, {len(asset_files)} asset files")
    return root, code_files, asset_files


def rel(path: Path, root: Path) -> str:
    return str(path.relative_to(root)).replace("\\", "/")


print("Walker defined ✓")


def make_node_id(rel_file: str, *parts: str) -> str:
    return "::".join([rel_file, *parts])


def callable_name(call: ast.Call) -> Optional[str]:
    if isinstance(call.func, ast.Name):
        return call.func.id
    if isinstance(call.func, ast.Attribute):
        return call.func.attr
    return None


def content_hash(node_ids: list) -> str:
    return hashlib.sha256(",".join(sorted(node_ids)).encode()).hexdigest()[:16]


def node_summary(node_attrs: dict) -> str:
    return node_attrs.get("summary") or ""


def clean_summary(text: str) -> str:
    """Removes empty lines, preserves line structure. Used everywhere except table cells."""
    return "\n".join(
        line for line in text.splitlines()
        if line.strip()
    )


def first_line(text: str) -> str:
    """Returns first non-empty line only. Used for markdown table cells."""
    for line in text.splitlines():
        line = line.strip()
        if line:
            return line
    return text.strip()


print("Helpers defined ✓")



def extract_above_comment(source_lines: list, lineno: int) -> str:
    """
    Collects consecutive # comments immediately above lineno.
    For decorated functions, pass the topmost decorator's lineno
    so comments above the decorator are captured too.
    Skips blank lines between comment block and the target line.
    """
    comments = []
    idx = lineno - 2  # lineno is 1-indexed, list is 0-indexed
    while idx >= 0:
        stripped = source_lines[idx].strip()
        if stripped.startswith("#"):
            comments.insert(0, stripped.lstrip("#").strip())
            idx -= 1
        elif stripped == "":
            idx -= 1
        else:
            break
    return " ".join(comments)


def extract_inline_comment(source_lines: list, lineno: int, end_lineno: int) -> str:
    """
    Collects ALL # comments anywhere inside the function body.
    No early stop — small functions without docstrings rely entirely
    on their comments, so every comment line counts.
    Inline trailing comments (e.g. x = 1 # note) are excluded.
    """
    body_lines = source_lines[lineno:end_lineno]
    comments   = []
    for line in body_lines:
        stripped = line.strip()
        if stripped.startswith("#"):
            comments.append(stripped.lstrip("#").strip())
    return " ".join(comments)


def get_summary(node: ast.AST, source_lines: list, lineno: int,
                node_type: str, rel_file: str, end_lineno: int) -> str:
    """
    Summary priority chain:
      1. Docstring — full text
      2. Comments  — above decorator/def + all body comments
      3. Computed  — "type in file, lines X–Y" (last resort)
    """
    docstring = ast.get_docstring(node)
    if docstring:
        return docstring

    # [Fix 1] use topmost decorator line if decorators exist
    start_line = (
        node.decorator_list[0].lineno
        if getattr(node, "decorator_list", None)
        else lineno
    )
    above    = extract_above_comment(source_lines, start_line)
    body     = extract_inline_comment(source_lines, lineno, end_lineno)
    combined = " ".join(filter(None, [above, body])).strip()
    if combined:
        return combined

    return f"{node_type} in {rel_file}, lines {lineno}–{end_lineno}"


def build_asset_summary(path: Path) -> str:
    """
    Builds a one-line summary for a non-code asset file.
    Strategy per file type:
      .json        — top-level keys (up to 6)
      .yaml/.yml   — top-level keys (up to 6)
      .toml/.cfg   — section headers (up to 6)
      .md/.txt     — first non-empty line
      everything   — fallback: "ext file: filename"
    """
    suffix = path.suffix.lower()
    try:
        text = path.read_text(encoding="utf-8", errors="ignore")
        if suffix == ".json":
            import json as _json
            keys = list(_json.loads(text).keys())[:6]
            return f"JSON keys: {', '.join(str(k) for k in keys)}"
        if suffix in (".yaml", ".yml"):
            keys = [
                l.split(":")[0].strip()
                for l in text.splitlines()
                if l and not l.startswith(" ") and ":" in l
            ][:6]
            return f"YAML keys: {', '.join(keys)}" if keys else path.name
        if suffix in (".toml", ".cfg", ".ini"):
            sections = [
                l.strip() for l in text.splitlines()
                if l.strip().startswith("[")
            ][:6]
            return f"Sections: {', '.join(sections)}" if sections else path.name
        # .md, .txt — first non-empty meaningful line
        for line in text.splitlines():
            line = line.strip().lstrip("#").strip()
            if line:
                return line[:120]
    except Exception:
        pass
    return f"{suffix.lstrip('.')} file: {path.name}"


def extract_asset_node(path: Path, root: Path) -> Node:
    """
    Creates a single asset node for a non-code file.
    No AST — summary only via build_asset_summary().
    type = "asset" so all analysis passes can skip it easily.
    """
    rel_f = rel(path, root)
    return Node(
        id       = rel_f,
        type     = "asset",
        file     = rel_f,
        line     = 0,
        line_end = 0,
        language = path.suffix.lstrip("."),
        summary  = build_asset_summary(path),
    )


def extract_nodes_from_class(cls_node: ast.ClassDef, source_lines: list,
                              rel_file: str, parent_id: str) -> list:
    """Extracts method nodes from a class body."""
    nodes = []
    for child in cls_node.body:
        if isinstance(child, (ast.FunctionDef, ast.AsyncFunctionDef)):
            cend      = getattr(child, "end_lineno", child.lineno)
            method_id = make_node_id(rel_file, cls_node.name, child.name)
            nodes.append(Node(
                id       = method_id,
                type     = "method",
                file     = rel_file,
                line     = child.lineno,
                line_end = cend,
                language = "python",
                summary  = get_summary(child, source_lines, child.lineno,
                                       "method", rel_file, cend),
            ))
            # nested functions inside this method
            nodes.extend(
                extract_nested_functions(child, source_lines, rel_file, method_id)
            )
    return nodes


def extract_nested_functions(parent_node: ast.AST, source_lines: list,
                              rel_file: str, parent_id: str) -> list:
    """
    [Fix 2] Extracts functions defined inside another function/method.
    type = "function" — depth encoded in :: chain of the id.
    Recurses to handle arbitrarily deep nesting.
    """
    nodes = []
    for child in ast.iter_child_nodes(parent_node):
        if isinstance(child, (ast.FunctionDef, ast.AsyncFunctionDef)):
            cend      = getattr(child, "end_lineno", child.lineno)
            nested_id = f"{parent_id}::{child.name}"
            nodes.append(Node(
                id       = nested_id,
                type     = "function",
                file     = rel_file,
                line     = child.lineno,
                line_end = cend,
                language = "python",
                summary  = get_summary(child, source_lines, child.lineno,
                                       "function", rel_file, cend),
            ))
            nodes.extend(
                extract_nested_functions(child, source_lines, rel_file, nested_id)
            )
    return nodes


def extract_nodes(path: Path, root: Path) -> list:
    rel_file = rel(path, root)
    source   = path.read_text(encoding="utf-8", errors="ignore")
    lines    = source.splitlines()
    nodes    = []

    try:
        tree = ast.parse(source)
    except SyntaxError as e:
        print(f"  ⚠ SyntaxError in {rel_file}: {e}")
        return nodes

    # File node
    nodes.append(Node(
        id       = rel_file,
        type     = "file",
        file     = rel_file,
        line     = 1,
        line_end = len(lines),
        language = "python",
        summary  = ast.get_docstring(tree) or f"Source file: {rel_file}",
    ))

    for item in ast.iter_child_nodes(tree):

        if isinstance(item, (ast.FunctionDef, ast.AsyncFunctionDef)):
            end     = getattr(item, "end_lineno", item.lineno)
            node_id = make_node_id(rel_file, item.name)
            nodes.append(Node(
                id       = node_id,
                type     = "function",
                file     = rel_file,
                line     = item.lineno,
                line_end = end,
                language = "python",
                summary  = get_summary(item, lines, item.lineno, "function", rel_file, end),
            ))
            nodes.extend(extract_nested_functions(item, lines, rel_file, node_id))

        elif isinstance(item, ast.ClassDef):
            end    = getattr(item, "end_lineno", item.lineno)
            cls_id = make_node_id(rel_file, item.name)
            nodes.append(Node(
                id       = cls_id,
                type     = "class",
                file     = rel_file,
                line     = item.lineno,
                line_end = end,
                language = "python",
                summary  = get_summary(item, lines, item.lineno, "class", rel_file, end),
            ))
            nodes.extend(extract_nodes_from_class(item, lines, rel_file, cls_id))

    return nodes


print("Phase A defined ✓  |  types: file | class | method | function | asset")



def extract_edges(path: Path, root: Path, all_node_ids: set, all_file_nodes: set) -> list:
    rel_file = rel(path, root)
    source   = path.read_text(encoding="utf-8", errors="ignore")
    edges    = []

    try:
        tree = ast.parse(source)
    except SyntaxError:
        return edges

    # name → [node_ids] for cross-file call resolution
    name_to_ids: dict = {}
    for nid in all_node_ids:
        local_name = nid.split("::")[-1]
        name_to_ids.setdefault(local_name, []).append(nid)

    # same-file symbols always take priority
    file_name_to_id = {
        nid.split("::")[-1]: nid
        for nid in all_node_ids
        if nid.startswith(rel_file + "::")
    }

    def resolve_call(name: str) -> Optional[str]:
        if name in file_name_to_id:
            return file_name_to_id[name]
        candidates = name_to_ids.get(name, [])
        return candidates[0] if len(candidates) == 1 else None

    for item in tree.body:

        # Import edges
        if isinstance(item, ast.Import):
            for alias in item.names:
                candidate = alias.name.replace(".", "/") + ".py"
                if candidate in all_file_nodes:
                    edges.append(Edge(rel_file, candidate, "imports", "imports"))

        elif isinstance(item, ast.ImportFrom):
            if item.module:
                candidate = item.module.replace(".", "/") + ".py"
                if candidate in all_file_nodes:
                    edges.append(Edge(rel_file, candidate, "imports", "imports"))

        # Function call edges
        elif isinstance(item, (ast.FunctionDef, ast.AsyncFunctionDef)):
            func_id = make_node_id(rel_file, item.name)
            for sub in ast.walk(item):
                if isinstance(sub, ast.Call):
                    name = callable_name(sub)
                    if name:
                        target = resolve_call(name)
                        if target and target != func_id:
                            edges.append(Edge(func_id, target, "calls", "calls"))

        # Class edges — inherits + method call edges
        elif isinstance(item, ast.ClassDef):
            class_id = make_node_id(rel_file, item.name)

            for base in item.bases:
                if isinstance(base, ast.Name):
                    candidates = name_to_ids.get(base.id, [])
                    if len(candidates) == 1:
                        edges.append(Edge(class_id, candidates[0], "inherits", "inherits"))

            for child in item.body:
                if isinstance(child, (ast.FunctionDef, ast.AsyncFunctionDef)):
                    method_id = make_node_id(rel_file, item.name, child.name)
                    for sub in ast.walk(child):
                        if isinstance(sub, ast.Call):
                            name = callable_name(sub)
                            if name:
                                target = resolve_call(name)
                                if target and target != method_id:
                                    edges.append(Edge(method_id, target, "calls", "calls"))

    return edges


print("Phase B defined ✓")



def run_community_detection(G: nx.DiGraph) -> dict:
    if not HAS_LOUVAIN:
        return {}
    try:
        return community_louvain.best_partition(G.to_undirected())
    except Exception as e:
        print(f"  ⚠ Community detection failed: {e}")
        return {}


def compute_god_nodes(G: nx.DiGraph, top_n: int = 5) -> list:
    return sorted(G.nodes, key=lambda n: G.degree(n), reverse=True)[:top_n]


def compute_blast_radius(G: nx.DiGraph, nid: str, depth: int = 3) -> list:
    visited, queue = set(), [nid]
    G_rev = G.reverse()
    for _ in range(depth):
        next_q = []
        for n in queue:
            for nb in G_rev.neighbors(n):
                if nb not in visited and nb != nid:
                    visited.add(nb)
                    next_q.append(nb)
        queue = next_q
    return list(visited)


def find_cross_community_edges(G: nx.DiGraph) -> list:
    return [
        (u, v, d.get("type", ""))
        for u, v, d in G.edges(data=True)
        if G.nodes[u].get("community", -1) != G.nodes[v].get("community", -1)
        and G.nodes[u].get("community", -1) != -1
    ]


def run_structural_analysis(G: nx.DiGraph) -> dict:
    god_nodes    = compute_god_nodes(G)
    blast_scores = {n: len(compute_blast_radius(G, n)) for n in god_nodes}
    cross_edges  = find_cross_community_edges(G)
    communities: dict = {}
    for nid, attrs in G.nodes(data=True):
        c = attrs.get("community", -1)
        if c != -1:
            communities.setdefault(c, []).append(nid)
    return {
        "god_nodes":    god_nodes,
        "blast_scores": blast_scores,
        "cross_edges":  cross_edges,
        "communities":  communities,
    }


print("Phase C defined ✓")



class GraphStore:
    CURRENT_VERSION = GRAPH_VERSION

    def __init__(self):
        self.G               = nx.DiGraph()
        self.metadata        = {}
        self.file_node_index = {}

    def add_node(self, node: Node):
        self.G.add_node(node.id, **asdict(node))
        self.file_node_index.setdefault(node.file, []).append(node.id)

    def add_edge(self, edge: Edge):
        if (
            self.G.has_node(edge.source)
            and self.G.has_node(edge.target)
            and not self.G.has_edge(edge.source, edge.target)
        ):
            self.G.add_edge(edge.source, edge.target, **asdict(edge))

    def drop_nodes_for_file(self, file: str):
        for nid in self.file_node_index.get(file, []):
            if self.G.has_node(nid):
                self.G.remove_node(nid)
        self.file_node_index.pop(file, None)

    def get_all_node_ids(self) -> set:
        return set(self.G.nodes)

    def get_all_file_nodes(self) -> set:
        return {nid for nid, d in self.G.nodes(data=True) if d.get("type") == "file"}

    def flush(self):
        out = Path(GRAPH_OUTPUT_DIR)
        out.mkdir(exist_ok=True)
        data = nx.node_link_data(self.G, edges="edges")   # ← fix: forward-compatible kwarg
        data["graph"] = self.metadata
        (out / "graph.json").write_text(json.dumps(data, indent=2), encoding="utf-8")
        print(f"✓ graph.json → {out / 'graph.json'}")

    @classmethod
    def load(cls) -> "GraphStore":
        store = cls()
        path  = Path(GRAPH_OUTPUT_DIR) / "graph.json"
        if not path.exists():
            print("No saved graph — run build_graph() first")
            return store
        data = json.loads(path.read_text(encoding="utf-8"))
        if data.get("graph", {}).get("version") != cls.CURRENT_VERSION:
            print("Schema mismatch — rebuild the graph")
            return store
        store.G        = nx.node_link_graph(data, edges="edges")   # ← fix: must match flush
        store.metadata = data.get("graph", {})
        for nid, attrs in store.G.nodes(data=True):
            f = attrs.get("file", "")
            if f:
                store.file_node_index.setdefault(f, []).append(nid)
        return store


store = GraphStore()
print("GraphStore ready ✓  |  Fix: edges='edges' for NetworkX 3.6 compatibility")


def build_directory_tree(store: GraphStore) -> str:
    G = store.G

    file_to_nodes: dict = {}
    for nid, attrs in G.nodes(data=True):
        node_type = attrs.get("type")
        if node_type in ("file", "asset"):
            file_to_nodes.setdefault(nid, [])   # no children
        else:
            f = attrs.get("file", "")
            if f:
                file_to_nodes.setdefault(f, []).append((nid, attrs))

    dir_to_files: dict = {}
    for file_path in sorted(file_to_nodes.keys()):
        parent = str(Path(file_path).parent)
        dir_to_files.setdefault(parent, []).append(file_path)

    def render_nodes(nodes: list, prefix: str) -> list:
        """
        Renders class/function symbols for one file inside the tree fence.
        prefix  — inherited from the file's position (spaces or │)
        Classes use └── / ├── based on position among all top-level items.
        Methods/nested functions follow the same last-item rule.
        Nested functions (type="function" with depth > 1 in id) shown under
        their parent method/function.
        """
        result  = []
        classes = [(nid, a) for nid, a in nodes if a.get("type") == "class"]
        # Top-level functions only (depth = file::name, one :: total)
        funcs   = [
            (nid, a) for nid, a in nodes
            if a.get("type") == "function"
            and nid.count("::") == 1
        ]
        all_top = classes + funcs

        for ti, (top_nid, top_attrs) in enumerate(all_top):
            is_last_top = ti == len(all_top) - 1
            top_conn    = "└──" if is_last_top else "├──"
            ntype       = top_attrs.get("type", "")
            label       = top_nid.split("::")[-1]
            child_pfx   = f"{prefix}    " if is_last_top else f"{prefix}│   "

            if ntype == "class":
                result.append(f"{prefix}{top_conn} [class]    {label}")
                methods = [
                    (nid, a) for nid, a in nodes
                    if a.get("type") == "method"
                    and nid.startswith(top_nid + "::")
                    and nid[len(top_nid)+2:].count("::") == 0
                ]
                for mi, (m_nid, _) in enumerate(methods):
                    is_last_m = mi == len(methods) - 1
                    m_conn    = "└──" if is_last_m else "├──"
                    m_label   = m_nid.split("::")[-1]
                    m_pfx     = f"{child_pfx}    " if is_last_m else f"{child_pfx}│   "
                    result.append(f"{child_pfx}{m_conn} [method]   {m_label}")

                    # Direct nested functions under this method
                    nested = [
                        (nid, a) for nid, a in nodes
                        if a.get("type") == "function"
                        and nid.startswith(m_nid + "::")
                        and nid[len(m_nid)+2:].count("::") == 0
                    ]
                    for ni, (n_nid, _) in enumerate(nested):
                        n_conn  = "└──" if ni == len(nested) - 1 else "├──"
                        n_label = n_nid.split("::")[-1]
                        result.append(f"{m_pfx}{n_conn} [function] {n_label}")

            else:  # top-level function
                result.append(f"{prefix}{top_conn} [function] {label}")
                # Direct nested functions under this top-level function
                nested = [
                    (nid, a) for nid, a in nodes
                    if a.get("type") == "function"
                    and nid.startswith(top_nid + "::")
                    and nid[len(top_nid)+2:].count("::") == 0
                ]
                for ni, (n_nid, _) in enumerate(nested):
                    n_conn  = "└──" if ni == len(nested) - 1 else "├──"
                    n_label = n_nid.split("::")[-1]
                    result.append(f"{child_pfx}{n_conn} [function] {n_label}")

        return result

    tree_lines = []
    for dir_path, files in sorted(dir_to_files.items()):
        if dir_path != ".":
            tree_lines.append(f"{dir_path}/")
        sorted_files = sorted(files)
        for fi, file_path in enumerate(sorted_files):
            is_last   = fi == len(sorted_files) - 1
            connector = "└── " if is_last else "├── "
            prefix    = "    " if is_last else "│   "
            tree_lines.append(f"{connector}{Path(file_path).name}")
            tree_lines.extend(render_nodes(file_to_nodes.get(file_path, []), prefix))
        tree_lines.append("")  # blank line between directories only

    result_lines = ["## Codebase Structure", "", "```"]
    result_lines.extend(tree_lines)
    result_lines.append("```")
    result_lines.append("")
    return "\n".join(result_lines)


def get_callers(G: nx.DiGraph, nid: str) -> list:
    """Nodes that call this node (incoming calls edges only)."""
    return [
        u.split("::")[-1]
        for u in G.predecessors(nid)
        if G.edges[u, nid].get("type") == "calls"
    ]


def get_callees(G: nx.DiGraph, nid: str) -> list:
    """Nodes this node calls (outgoing calls edges only)."""
    return [
        v.split("::")[-1]
        for v in G.successors(nid)
        if G.edges[nid, v].get("type") == "calls"
    ]


def render_fenced_content(lines: list, summary: str, callers: list,
                           callees: list, indent: str = "") -> None:
    """
    Appends a fenced block — summary + callers/callees.
    Node name is written BEFORE this call, outside the fence.
    Only called when there is at least summary or callers or callees.
    """
    block = []
    if summary:
        block.append(indent + summary.replace("\n", f"\n{indent}"))
    if callers or callees:
        if block:
            block.append("")
        if callers:
            block.append(f"{indent}← called by: {', '.join(callers)}")
        if callees:
            block.append(f"{indent}→ calls: {', '.join(callees)}")

    if block:
        lines.append("```")
        lines.extend(block)
        lines.append("```")
    lines.append("")


def graph_to_context(store: GraphStore) -> str:
    G = store.G
    m = store.metadata
    lines = []

    # ── Header ─────────────────────────────────────
    lines += [
        "# Codebase Graph",
        f"Generated : {m.get('generated_at', '')}",
        f"Nodes     : {G.number_of_nodes()} | Edges: {G.number_of_edges()}",
        "",
    ]

    # ── Directory tree ──────────────────────────────
    lines.append(build_directory_tree(store))

    # ── Entry Points ────────────────────────────────
    entry_points = [
        (nid, attrs)
        for nid, attrs in G.nodes(data=True)
        if attrs.get("type") in ("function", "method", "class")
        and all(
            G.edges[u, nid].get("type") != "calls"
            for u in G.predecessors(nid)
        )
    ]
    if entry_points:
        lines += ["## Entry Points", ""]
        lines += ["Symbols with no incoming calls — execution flow starts here.", ""]
        for nid, attrs in entry_points:
            label   = nid.split("::")[-1]
            ntype   = attrs.get("type", "")
            summary = first_line(node_summary(attrs))[:80]
            lines.append(
                f"- `{label}` ({ntype}, {attrs.get('file', '')}:"
                f"{attrs.get('line', '')}) — {summary}"
            )
        lines.append("")

    # ── God Nodes ───────────────────────────────────
    lines += ["## God Nodes", ""]
    for nid in m.get("god_nodes", []):
        attrs   = G.nodes.get(nid, {})
        score   = m.get("blast_scores", {}).get(nid, 0)
        label   = nid.split("::")[-1]
        callers = get_callers(G, nid)
        callees = get_callees(G, nid)
        summary = clean_summary(node_summary(attrs))

        # Heading outside fence
        lines.append(
            f"### `{label}` — {attrs.get('type', '')} | "
            f"{attrs.get('file', '')} | "
            f"lines {attrs.get('line', '')}–{attrs.get('line_end', '')} | "
            f"blast radius: {score}"
        )
        # Content inside fence — no label line
        render_fenced_content(lines, summary, callers, callees)

    # ── Communities ─────────────────────────────────
    lines += ["## Communities", ""]
    for comm_id, node_ids in m.get("communities", {}).items():
        files_in_comm = sorted(set(
            G.nodes[n].get("file", "")
            for n in node_ids if G.has_node(n)
        ))
        file_label = ", ".join(Path(f).stem for f in files_in_comm[:3])
        if len(files_in_comm) > 3:
            file_label += f" +{len(files_in_comm) - 3} more"
        lines.append(f"### Community {comm_id} — {file_label} ({len(node_ids)} nodes)")
        symbols = [
            n for n in node_ids
            if G.has_node(n) and G.nodes[n].get("type") != "file"
        ]
        for nid in symbols:
            attrs   = G.nodes.get(nid, {})
            label   = nid.split("::")[-1]
            ntype   = attrs.get("type", "")
            summary = first_line(node_summary(attrs))[:80]
            lines.append(f"- `{label}` ({ntype}) — {summary}")
        lines.append("")

    # ── Cross-community edges ────────────────────────
    cross = m.get("cross_edges", [])
    if cross:
        lines += ["## Cross-Community Connections", ""]
        lines += ["| From | To | Type |"]
        lines += ["|------|----|------|"]
        for conn in cross[:20]:
            src = conn["from"].split("::")[-1]
            tgt = conn["to"].split("::")[-1]
            lines.append(f"| `{src}` | `{tgt}` | {conn['type']} |")
        lines.append("")

    # ── All Nodes — grouped by file ──────────────────
    lines += ["## All Nodes", ""]

    file_to_nodes: dict = {}
    for nid, attrs in G.nodes(data=True):
        f = attrs.get("file", "")
        if f:
            file_to_nodes.setdefault(f, []).append((nid, attrs))

    for file_path in sorted(file_to_nodes.keys()):
        file_attrs = G.nodes.get(file_path, {})
        if file_attrs.get("type") == "asset":   # ← guard first
            continue

        lines.append(f"### {file_path}")        # ← only reached for code files


        file_summary = clean_summary(node_summary(file_attrs))
        if file_summary and not file_summary.startswith("Source file:"):
            lines.append("```")
            lines.append(file_summary)
            lines.append("```")
        lines.append("")

        nodes_in_file = file_to_nodes[file_path]
        classes = [(nid, a) for nid, a in nodes_in_file if a.get("type") == "class"]
        # Top-level functions only (file::name — one :: deep)
        funcs   = [
            (nid, a) for nid, a in nodes_in_file
            if a.get("type") == "function"
            and nid.count("::") == 1
        ]

        def render_node_block(nid: str, attrs: dict, indent: str = "") -> None:
            """
            Writes:
              {indent}name (type, lines X–Y)   ← outside fence
              ```                               ← fence open
              {indent}summary
              {indent}← called by / → calls
              ```                               ← fence close

            Then recurses into direct nested functions of this node.
            """
            label   = nid.split("::")[-1]
            ntype   = attrs.get("type", "")
            callers = get_callers(G, nid)
            callees = get_callees(G, nid)
            summary = clean_summary(node_summary(attrs))

            # Node heading — outside fence
            lines.append(
                f"{indent}{label} ({ntype}, "
                f"lines {attrs.get('line', '')}–{attrs.get('line_end', '')})"
            )
            # Content — inside fence
            render_fenced_content(lines, summary, callers, callees, indent=indent)

            # Direct nested functions under this node
            nested = [
                (nnid, a) for nnid, a in nodes_in_file
                if a.get("type") == "function"
                and nnid.startswith(nid + "::")
                and nnid[len(nid)+2:].count("::") == 0
            ]
            for nnid, nattrs in nested:
                render_node_block(nnid, nattrs, indent=indent + "  ")

        # Classes → methods → nested functions under each method
        for class_nid, class_attrs in classes:
            render_node_block(class_nid, class_attrs, indent="")
            methods = [
                (nid, a) for nid, a in nodes_in_file
                if a.get("type") == "method"
                and nid.startswith(class_nid + "::")
                and nid[len(class_nid)+2:].count("::") == 0
            ]
            for m_nid, m_attrs in methods:
                render_node_block(m_nid, m_attrs, indent="  ")

        # Top-level functions → nested functions recursively
        for func_nid, func_attrs in funcs:
            render_node_block(func_nid, func_attrs, indent="")

    # ── Relationships — imports + inherits only ──────
    lines += ["## Relationships", ""]
    lines += ["| From | To | Type |"]
    lines += ["|------|----|------|"]
    for u, v, attrs in G.edges(data=True):
        edge_type = attrs.get("type", "")
        if edge_type in ("contains", "calls"):
            continue
        src = u.split("::")[-1]
        tgt = v.split("::")[-1]
        lines.append(f"| `{src}` | `{tgt}` | {edge_type} |")

    return "\n".join(lines)


def export_graph_report(store: GraphStore):
    report = graph_to_context(store)
    out    = Path(GRAPH_OUTPUT_DIR) / "GRAPH_OUTPUT.md"
    out.write_text(report, encoding="utf-8")
    print(f"✓ GRAPH_REPORT.md → {out}")


print("graph_to_context defined ✓")


def _parent_id(node: Node) -> str:
    """
    Returns the logical parent node ID for contains edge.

    file    → no parent (skip)
    class   → file
    method  → file::ClassName  (one level up)
    function → file if top-level (file::func, len==2)
               immediate owner if nested (file::outer::inner)
    asset   → no parent (skip — asset nodes have no children
               and don't participate in contains edges)
    """
    if node.type in ("file", "asset"):
        return None

    parts = node.id.split("::")

    if node.type == "class":
        return parts[0]

    if node.type == "function":
        if len(parts) == 2:
            return parts[0]               # top-level → file
        return "::".join(parts[:-1])      # nested → immediate parent

    if node.type == "method":
        return "::".join(parts[:2])       # file::ClassName

    return parts[0]                       # safe fallback


def build_graph(working_dir):
    root, code_files, asset_files = walk_workspace(working_dir)

    # ── Phase A — code node extraction ────────────────
    print("Phase A: extracting nodes...")
    all_nodes = []
    for path in code_files:
        nodes = extract_nodes(path, root)
        for node in nodes:
            store.add_node(node)
            all_nodes.append(node)

    # Asset nodes — no AST, no edges, no contains
    if INCLUDE_NON_CODE_FILES:
        for path in asset_files:
            node = extract_asset_node(path, root)
            store.add_node(node)
            # intentionally not appended to all_nodes —
            # they are excluded from the contains pass below

    all_node_ids   = store.get_all_node_ids()
    all_file_nodes = store.get_all_file_nodes()
    print(f"  {len(all_node_ids)} nodes extracted  "
          f"({len(all_nodes)} code + {len(all_node_ids) - len(all_nodes)} asset)")

    # ── Phase B — edge extraction ──────────────────────
    print("Phase B: extracting edges...")
    for path in code_files:
        for edge in extract_edges(path, root, all_node_ids, all_file_nodes):
            store.add_edge(edge)
    print(f"  {store.G.number_of_edges()} edges extracted")

    # ── contains edges — deferred after Phase B ────────
    print("Adding contains edges...")
    contains_added   = 0
    contains_skipped = 0
    for node in all_nodes:        # code nodes only — asset excluded
        parent = _parent_id(node)
        if parent is None:
            continue
        if not store.G.has_node(parent):
            continue
        if store.G.has_edge(parent, node.id):
            contains_skipped += 1
            continue
        store.add_edge(Edge(parent, node.id, "contains", ""))
        contains_added += 1
    print(f"  {contains_added} contains edges added, "
          f"{contains_skipped} skipped (calls wins)")

    # ── Phase C — structural analysis ─────────────────
    # Pass only code nodes — asset nodes must not influence
    # god nodes, blast radius, or community detection.
    print("Phase C: structural analysis...")
    code_only = store.G.subgraph([
        nid for nid, attrs in store.G.nodes(data=True)
        if attrs.get("type") != "asset"
    ])
    partition = run_community_detection(code_only)
    for nid, comm in partition.items():
        if store.G.has_node(nid):
            store.G.nodes[nid]["community"] = comm
    structural = run_structural_analysis(code_only)

    store.metadata = {
        "version"      : GRAPH_VERSION,
        "generated_at" : datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "god_nodes"    : structural["god_nodes"],
        "blast_scores" : structural["blast_scores"],
        "communities"  : {str(k): v for k, v in structural["communities"].items()},
        "cross_edges"  : [
            {"from": u, "to": v, "type": t}
            for u, v, t in structural["cross_edges"]
        ],
    }

    store.flush()
    export_graph_report(store)

    print(f"\n✓ Graph ready")
    print(f"  Nodes       : {store.G.number_of_nodes()}")
    print(f"  Edges       : {store.G.number_of_edges()}")
    print(f"  God nodes   : {store.metadata['god_nodes']}")
    print(f"  Communities : {len(structural['communities'])}")


def render_graph(store: GraphStore, output_html):
    G         = store.G
    god_nodes = set(store.metadata.get("god_nodes", []))
    max_deg   = max((G.degree(n) for n in G.nodes), default=1)

    NODE_COLORS = {
        "file":     "#60A5FA",
        "class":    "#34D399",
        "function": "#A78BFA",
        "method":   "#F472B6",
        "asset":    "#94A3B8",
    }
    EDGE_COLORS = {
        "contains": "#1c2430",
        "imports":  "#F59E0B",
        "calls":    "#EF4444",
        "inherits": "#10B981",
    }

    net = Network(
        height        = "880px",
        width         = "100%",
        bgcolor       = "#ffffff",
        font_color    = "#1E293B",
        directed      = True,
        notebook      = True,
        cdn_resources = "in_line",
    )

    # ── Code + asset nodes ──────────────────────────────
    for nid, attrs in G.nodes(data=True):
        node_type = attrs.get("type", "file")
        degree    = G.degree(nid)
        is_god    = nid in god_nodes
        label     = nid.split("::")[-1] if "::" in nid else Path(nid).name
        size      = 12 + (degree / max(max_deg, 1)) * 20 + (8 if is_god else 0)
        color     = NODE_COLORS.get(node_type, "#64748B")

        summary  = first_line(node_summary(attrs))[:200]
        god_line = "★ God node\n" if is_god else ""
        title = (
            f"{nid}\n"
            f"{'─' * 40}\n"
            f"type  : {node_type}\n"
            f"file  : {attrs.get('file', '')}\n"
            f"lines : {attrs.get('line', '')}–{attrs.get('line_end', '')}\n"
            f"{god_line}"
            f"{'─' * 40}\n"
            f"{summary}"
        )

        net.add_node(
            nid,
            label       = ("★ " if is_god else "") + label,
            title       = title,
            color       = {
                "background": color,
                "border":     "#B45309" if is_god else color,
                "highlight":  {"background": color, "border": "#1E293B"},
                "hover":      {"background": color, "border": "#1E293B"},
            },
            size        = round(size, 1),
            font        = {"size": 11, "color": "#1E293B"},
            borderWidth = 2 if is_god else 1,
        )

    # ── Semantic edges ──────────────────────────────────
    for u, v, attrs in G.edges(data=True):
        edge_type = attrs.get("type", "")
        net.add_edge(
            u, v,
            label   = "" if edge_type == "contains" else edge_type,
            title   = edge_type,
            color   = {
                "color":   EDGE_COLORS.get(edge_type, "#94A3B8"),
                "opacity": 0.35 if edge_type == "contains" else 0.8,
            },
            width   = 0.4 if edge_type == "contains" else 1.2,
            dashes  = edge_type == "contains",
            arrows  = {"to": {"enabled": True, "scaleFactor": 0.5}},
            smooth  = {"type": "dynamic"},
            font    = {"size": 9, "color": "#64748B", "strokeWidth": 0},
        )

    # ── Folder nodes (render-time only) ─────────────────
    #
    # Full chain: for "a/b/c.py" → folders "a" and "a/b" added
    # folder → subfolder and folder → file use contains style
    # (dashed, #1c2430, arrow on) — consistent with code contains
    # Root-level files (parent == ".") get no folder node
    # ────────────────────────────────────────────────────

    folder_nodes = set()   # folders already added to net
    folder_edges = set()   # (parent, child) pairs already added

    def add_folder_edge(src: str, tgt: str):
        """Adds a contains-style edge between two folder/file nodes."""
        edge_key = (src, tgt)
        if edge_key in folder_edges:
            return
        folder_edges.add(edge_key)
        net.add_edge(
            src, tgt,
            label   = "",
            title   = "contains",
            color   = {
                "color":   EDGE_COLORS["contains"],   # #1c2430
                "opacity": 0.35,
            },
            width   = 0.4,
            dashes  = True,
            arrows  = {"to": {"enabled": True, "scaleFactor": 0.5}},
            smooth  = {"type": "dynamic"},
            font    = {"size": 0},
        )

    def ensure_folder_chain(folder_path: str):
        """
        Adds folder_path and all its ancestors to net.
        Recurses upward until reaching root (".").
        """
        if folder_path in folder_nodes:
            return
        folder_nodes.add(folder_path)

        net.add_node(
            folder_path,
            label       = Path(folder_path).name,
            title       = f"📁 {folder_path}",
            color       = {
                "background": "#F1F5F9",   # slate-100
                "border":     "#94A3B8",   # slate-400
                "highlight":  {"background": "#E2E8F0", "border": "#1E293B"},
                "hover":      {"background": "#E2E8F0", "border": "#1E293B"},
            },
            size        = 22,
            shape       = "box",
            font        = {"size": 12, "color": "#334155"},
            borderWidth = 1,
        )

        # Recurse into parent and wire parent → this folder
        parent = str(Path(folder_path).parent)
        if parent == ".":
            return
        ensure_folder_chain(parent)
        add_folder_edge(parent, folder_path)

    # Wire every file/asset to its immediate parent folder
    for nid, attrs in G.nodes(data=True):
        if attrs.get("type") not in ("file", "asset"):
            continue
        folder = str(Path(nid).parent)
        if folder == ".":
            continue
        ensure_folder_chain(folder)
        add_folder_edge(folder, nid)

    # ── Physics ─────────────────────────────────────────
    net.set_options("""
    {
      "physics": {
        "enabled": true,
        "solver": "forceAtlas2Based",
        "forceAtlas2Based": {
          "gravitationalConstant": -80,
          "centralGravity": 0.01,
          "springLength": 150,
          "springConstant": 0.05,
          "damping": 0.5,
          "avoidOverlap": 0.8
        },
        "stabilization": {
          "enabled": true,
          "iterations": 200,
          "updateInterval": 25,
          "fit": true
        },
        "minVelocity": 0.75
      },
      "interaction": {
        "hover": true,
        "tooltipDelay": 80,
        "hideEdgesOnDrag": true,
        "navigationButtons": false,
        "keyboard": { "enabled": true },
        "zoomView": true,
        "dragView": true,
        "dragNodes": true
      },
      "edges": {
        "scaling": { "min": 0.5, "max": 3 }
      },
      "nodes": {
        "scaling": { "min": 8, "max": 35 }
      }
    }
    """)

    net.write_html(output_html)
    print(f"✓ Graph rendered → {output_html}")
    


# build_graph(WORKING_DIR)
# render_graph(store)

def run_graph_workflow(repo_output_path):
    global GRAPH_OUTPUT_DIR
    
    try:
        # Define absolute paths based on config
        GRAPH_OUTPUT_DIR = os.path.join(repo_output_path, GRAPH_DIR_NAME)
        output_html_path = os.path.join(GRAPH_OUTPUT_DIR, GRAPH_HTML_FILENAME)
        
        # Ensure the directory exists
        os.makedirs(GRAPH_OUTPUT_DIR, exist_ok=True)
        
        logger.info(f"Building graph model for: {repo_output_path}")
        # Pass the input directory to your builder
        build_graph(repo_output_path)
        
        logger.info(f"Rendering graph to: {output_html_path}")
        # Pass the specific HTML path to your renderer
        render_graph(store, output_html_path)
        
        return output_html_path
        
    except Exception as e:
        logger.error(f"Sequential graph generation failed: {e}")
        raise e
