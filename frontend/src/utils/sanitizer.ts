/**
 * Sanitizer: strips out common noise artifacts from codebases before ingestion.
 * Covers node-based, Python, Java, Rust, Go, mobile, and OS-level junk.
 */

/** Directory names that should always be excluded */
const EXCLUDED_DIRS = new Set([
  // Package managers / deps
  'node_modules', 'vendor', '.pnp', '.yarn',
  // VCS
  '.git', '.svn', '.hg',
  // Python
  '__pycache__', '.venv', 'venv', 'env', '.mypy_cache', '.pytest_cache', '.ruff_cache',
  // Build outputs
  'dist', 'build', 'out', '.next', '.nuxt', '.output', 'target', 'bin', 'obj',
  // IDEs
  '.idea', '.vscode', '.eclipse', '.project',
  // macOS
  '__MACOSX', '.Spotlight-V100', '.fseventsd', '.TemporaryItems', '.Trashes',
  // Coverage/test output
  'coverage', '.coverage', '.nyc_output',
  // Misc
  '.cache', '.turbo', '.parcel-cache', 'tmp', '.tmp', 'temp',
]);

/** Exact filenames that should always be excluded */
const EXCLUDED_FILES = new Set([
  '.DS_Store', 'Thumbs.db', 'desktop.ini', '.gitignore', '.gitattributes',
  '.npmignore', '.eslintcache', '.stylelintcache',
  'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'Pipfile.lock',
  'Gemfile.lock', 'Cargo.lock', 'composer.lock', 'poetry.lock',
  '.env', '.env.local', '.env.production', '.env.development',
]);

/** File extensions that should be excluded (binaries, media, etc.) */
const EXCLUDED_EXTENSIONS = new Set([
  // Compiled binaries
  '.exe', '.dll', '.so', '.dylib', '.a', '.lib', '.bin', '.o', '.class', '.pyc', '.pyd',
  // Archives
  '.zip', '.tar', '.gz', '.bz2', '.rar', '.7z', '.xz',
  // Images (large assets aren't helpful for code review)
  '.png', '.jpg', '.jpeg', '.gif', '.ico', '.svg', '.webp', '.bmp', '.tiff',
  // Audio / video
  '.mp3', '.mp4', '.wav', '.ogg', '.avi', '.mov', '.mkv', '.webm',
  // Fonts
  '.ttf', '.woff', '.woff2', '.eot', '.otf',
  // Database / credentials
  '.db', '.sqlite', '.sqlite3', '.key', '.pem', '.crt', '.p12',
  // Documents
  '.pdf', '.docx', '.xlsx', '.pptx',
  // Lock/log
  '.log',
]);

/** Returns true if the given path segment is a "junk" directory */
export const isBannedDir = (name: string): boolean => {
  return EXCLUDED_DIRS.has(name) || name.startsWith('.');
};

/** Returns true if the given filename or path should be excluded */
export const isBannedFile = (name: string): boolean => {
  if (EXCLUDED_FILES.has(name)) return true;
  if (name.startsWith('.')) return true;
  const ext = '.' + name.split('.').pop()?.toLowerCase();
  return EXCLUDED_EXTENSIONS.has(ext);
};

/** Returns true if any segment of the path is a banned dir */
export const isBannedPath = (relativePath: string): boolean => {
  const parts = relativePath.split('/');
  for (let i = 0; i < parts.length - 1; i++) {
    if (isBannedDir(parts[i])) return true;
  }
  const filename = parts[parts.length - 1];
  return isBannedFile(filename);
};
