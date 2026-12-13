import { BOT_CACHE_FOLDER, BOT_FOLDERS } from '@miolo/agents';

export const ARCHIVE_EXTENSION = '.miolo';

export const ARCHIVE_MANIFEST = 'manifest.json';

export const ARCHIVE_DATA = 'data';

export const ARCHIVE_IMPORTS = 'imports';

export const ARCHIVE_IMPORT_PREFIX = '.import-';

export const ARCHIVE_SQLITE_HEADER = 'SQLite format 3\0';

export const ARCHIVE_LEFT_OUT_ENDINGS = ['-wal', '-shm', '-journal'];

export const ARCHIVE_BOT_LEFT_OUT = ['secret-proxy', BOT_FOLDERS.drafts];

export const ARCHIVE_SECRET_NAME = /passw|secret|credential|token|keyring|^\.env|^\.netrc$|^id_(?:rsa|ed25519|ecdsa)|\.(?:pem|key|p12|pfx)$/iu;

export const ARCHIVE_REBUILT_FOLDERS = ['node_modules', '.git', '.next', '.turbo', '.cache', '.venv', '__pycache__'];

export const ARCHIVE_TOO_BIG = 'This space is larger than 1 GB, so it is not exported: another Miolo would refuse the file. The largest folders:';

export const ARCHIVE_OFF_CHATS = 'Turn the space on to leave its chats out.';

export const ARCHIVE_COPY_KIND = 'miolo';

export const ARCHIVE_COPY_PARTIAL = '.partial';

export const ARCHIVE_COPIES = 'copies.json';

export const ARCHIVE_COPY_LEFT_OUT = [ARCHIVE_COPIES, 'runtimes', BOT_CACHE_FOLDER, 'module-builds', 'module-deps', ARCHIVE_IMPORTS, 'trash', 'service.json', 'service.starting', 'window.json', 'providers.json', 'accounts.json', 'trash-pending.json', 'restore.json', 'restore-providers.json'];

export const ARCHIVE_COPY_LEFT_OUT_PREFIX = 'web-backup-';

export const ARCHIVE_COPY_UNREACHABLE = 'The copies folder cannot be reached. Is its disk or cloud folder connected?';

export const ARCHIVE_RESTORE_REQUEST = 'restore.json';

export const ARCHIVE_RESTORE_PROVIDERS = 'restore-providers.json';

export const ARCHIVE_RESTORED = ['logs', 'restored.json'] as const;

export const ARCHIVE_RESTORE_STAGING = '.restoring';

export const ARCHIVE_RESTORE_BEFORE = '-before-restore-';

export const ARCHIVE_RESTORE_KEEP_LOCAL = [ARCHIVE_COPIES, 'providers.json', 'accounts.json', 'window.json', 'runtimes', BOT_CACHE_FOLDER, 'module-builds', 'module-deps', 'service.starting'];

export const ARCHIVE_KEYS = 'keys.locked';

export const ARCHIVE_RESTORE_UNDO = '_restore-undo';

export const ARCHIVE_COPY_NOT_A_COPY = 'This folder is not a Miolo copy, or it was made by a newer Miolo.';

export const ARCHIVE_KEYS_LENGTH = 32;

export const ARCHIVE_KEYS_SALT = 16;

export const ARCHIVE_KEYS_IV = 12;

export const ARCHIVE_KEYS_WRONG = 'That phrase does not open the keys in this copy.';

export const ARCHIVE_RESTORED_SHOWN_MS = 7 * 24 * 60 * 60 * 1000;

export const ARCHIVE_RENAME_TRIES = 25;

export const ARCHIVE_RENAME_WAIT_MS = 200;

export const ARCHIVE_COPY_REBUILT = ARCHIVE_REBUILT_FOLDERS.filter((folder) => folder !== '.git');

export const ARCHIVE_CHECK_BATCH = 64;

export const ARCHIVE_KEYS_COST = 2 ** 17;

export const ARCHIVE_KEYS_MAXMEM = 256 * 1024 * 1024;

export const ARCHIVE_KEYS_TAG = 16;

export const ARCHIVE_COPY_INSIDE = 'Choose a folder outside Miolo\'s own data folder.';

export const ARCHIVE_COPY_BUSY = 'A copy is being made or opened. Try again when it ends.';

export const ARCHIVE_COPY_NO_FOLDER = 'Choose the folder for the daily copies first.';

export const ARCHIVE_COPY_RETRY_MS = 60 * 60 * 1000;
