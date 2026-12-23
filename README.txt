PSYflow 4D PRODUCT STUDIO | VERSION 1.2
======================================

WHAT IS INCLUDED
- Original light corporate dashboard, Kanban, feature catalog and asset library.
- 38 original features and 32 original parametric assets for a NEW workspace.
- Inline dropdown edits for module/category, inspiration, priority, release,
  status, owner and QA, plus progress and target date inputs. Changes save on
  selection/commit; item drawers retain detailed fields and discussions.
- Miro-inspired brainstorming canvas: sticky notes, text, mind-map nodes,
  rectangles, ellipses, diamonds, frames, pen strokes, curved connections,
  resize, color, duplicate, pan/zoom, fit, template, undo/redo and SVG export.
  Text and size changes save on Apply or leaving the input controls; object
  movement/drawing saves when the pointer is released. Undo/redo is scoped
  to the current editor session and refuses conflicting remote edits.
- Light and dark themes (personal browser preference).
- Named editor sessions and read-only guest sessions; live cursors for both.
- A server-owned JSON database with audit history and persistent backups.

QUICK START (WINDOWS HOST)
1. Extract the ZIP. Node.js 20+ is the only runtime dependency on the host.
   No Python, npm install, external JavaScript packages, or cloud database.
2. IF YOU USED V1.1 AND HAVE PROGRESS: stop its server and export/back up its
   existing data/workspace.json (or the PSYFLOW_DB path it was using). Run
   Import_Existing_Workspace.bat and enter that path. The original is untouched.
   If the V1.2 database already exists, do not import or initialize again.
3. ONLY for a genuinely new workspace: run Initialize_New_Workspace.bat once.
   It explicitly creates a new database with the original catalog and empty canvas.
4. Subsequent starts: run Start_Workspace.bat. Open http://localhost:8080
   (or the configured PORT). Keep the host process running.
5. Sign in as hkotwal or gtikekar with the owner-specified case-sensitive
   starter password. Both are administrators/editors. Continue as guest is
   view-only. The starter verifier is server-side, not in the HTML or database.
   The shared starter password is weak and intended for initial internal testing.
   Set strong individual passwords before any team deployment (see SECURITY).

A FILE OPENED DIRECTLY IS A READ-ONLY PREVIEW
Opening PSYflow_4D_Studio.html by double-clicking it still displays the full
UI without installation. To enforce roles safely and write a persistent JSON
file, editor access requires the server; file:// mode is a read-only snapshot.
It is not a shared live workspace and will not display current server data.
A static HTML page cannot silently write to a shared file on other computers.
The server is required for genuine cross-device collaboration. Only the host
needs Node.js. Team members need only the approved browser URL.

PERSISTENT DATABASE AND SAFE UPGRADES
The default active database is %USERPROFILE%\PSYflow_Data\workspace.json on
Windows, or ~/PSYflow_Data/workspace.json on Linux/macOS. It is intentionally
OUTSIDE the app/version folder. The JSON contains catalog items, statuses,
progress, comments, activity, brainstorming objects and a detailed audit of
committed changes from V1.2 onward. Older activity is preserved as recorded.
It is not a public web file; the server serves only the HTML and its API.

Recommended for a permanent shared deployment: have IT set PSYFLOW_DB to one
fixed absolute path in an approved persistent volume. Keep that same path and
server account for every release. Use a single server process per database.
The lock file prevents another process from accidentally writing the same data.
Do not put the database in a sync service, public folder or inside the app ZIP.

For every update:
  1. Download a database snapshot from Activity log > Download database backup
     while signed in as an editor. Schedule additional off-host backups with IT.
  2. Stop the existing server gracefully (Ctrl+C).
  3. Back up the entire PSYflow_Data directory to approved protected storage.
  4. Extract the updated application to a NEW folder; do not copy seed.json over
     workspace.json. Set PSYFLOW_DB to the SAME database path as before, if used.
  5. Run Start_Workspace.bat (or node server.cjs). Do NOT run --init again.
  6. Check the dashboard counts, a known completed item, comments and canvas.

V1.2 refuses a normal startup when the database is missing. It refuses --init
or --import when a database already exists. Older supported schemas are migrated
without deleting catalog items, comments or activity. A backup is made before
in-place migration. A corrupt or newer unsupported schema causes startup to
stop rather than reseed. All committed writes use an atomic file replacement,
with a rolling previous revision and startup/checkpoint backups in backups/.
The audit records before/after values for catalog and board mutations. Backups
and audit history are not automatically deleted; manage retention with IT.
This is not a guarantee against disk failure, deleting files, or unsaved/offline
changes. Use off-host backups and a tested recovery plan. Never edit the JSON
manually while the server is running.

RESTORING A BACKUP
Stop the server. Preserve a copy of the damaged/current file and all backups.
Choose a known-good JSON snapshot. Restore it at the same configured PSYFLOW_DB
path while the server is stopped, then start normally. A backup may not contain
changes made after its timestamp. If a host crashes leaving a .lock file, first
verify that no server process is still using the database; only then remove
that stale lock file. Do not delete a live lock.

MIGRATION FROM V1.1 STANDALONE BROWSER MODE
V1.1 direct HTML stored edits in that browser's localStorage, NOT in a server
JSON. Its data is tied to the original browser profile/file location. If you
used only that mode, retain your original file and browser profile. You can
export the old database from the original page's DevTools Console using this
read-only extraction (or ask IT to run it):

const raw = localStorage.getItem('psyflow.studio.v1.1.database');
if (!raw) throw new Error('No V1.1 local data at this file location');
const a = document.createElement('a');
a.href = URL.createObjectURL(new Blob([raw], {type:'application/json'}));
a.download = 'workspace-v1.1.json'; a.click();

This reads the old data and downloads it; it does not modify the old workspace.
If a browser blocks file:// storage access, do not clear storage or overwrite
files. Recover using the original browser/profile with IT assistance. You can
also use the V1.2 local preview's Activity log > Export local JSON if it can
access the original storage, but verify that the export contains your ACTUAL
progress rather than the original seed. Import the exported JSON only into a
new, absent server database. This build does not contain your live historical
progress; the ZIP includes the seed only for explicit new-workspace creation.

SECURITY AND TEAM DEPLOYMENT
The supplied two editor usernames are enforced by the server. Guests cannot
mutate items, archive/restore, comment, alter the canvas, or download the full
JSON backup (guest CSV/SVG exports of visible data remain available). Guests
CAN see the shared catalog, board, activity, comments, and live cursors as
requested. There are no additional verified individual identities for guests.
All write endpoints require an authenticated administrator session. The server
checks the per-item/per-object revision to prevent stale writes. Session tokens
expire after 12 hours or server restart. Invalid credential attempts are limited.
The initial credential verifier is bundled; a determined party with source
access could guess a weak password offline. This is not Microsoft SSO, MFA,
or production enterprise authorization. Use strong unique passwords.

IT should run the single Node process as a persistent service on an approved
internal host behind approved HTTPS and access/network controls. Prefer binding
to 127.0.0.1 and using an approved reverse proxy. Never expose this prototype
to the public internet. HTTPS is important because passwords and tokens would
otherwise travel in cleartext. Set strong editor passwords in protected host
configuration (not in the HTML, JSON, or Git):
  PSYFLOW_PASSWORD_HKOTWAL   (individual password)
  PSYFLOW_PASSWORD_GTIKEKAR  (individual password)
  PSYFLOW_ADMIN_PASSWORD    (optional common override if individual not set)
  PSYFLOW_DB                (fixed database file)
  PSYFLOW_HOST              (127.0.0.1 by default)
  PORT                      (8080 by default)
If binding directly to a non-loopback IP, PSYFLOW_APPROVED_NETWORK=1 is required;
this is an explicit host-operator acknowledgment, not a security mechanism.
Start_Team_Workspace.bat is an internal-network convenience, not HTTPS hosting.
Have IT approve the setup and secrets before team rollout. Share the approved URL,
not the HTML file or JSON database, with collaborators. Guest login is passwordless
within that approved access boundary. Use an upstream access control if even
viewing should be restricted. The shared server must stay running for other
users to access it.

FEATURE SCOPE
The brainstorming interface is based on public Miro whiteboarding and diagramming
patterns. It is not a full Miro clone. Advanced Miro services (rich media/file
uploads, automated clustering, large-team voting, video/chat integrations,
multiple boards, lasso/group operations, enterprise permissions) are not included.
Frames are visual organizing containers; they do not automatically group children.
Cursors refresh approximately every 200 ms; state refreshes approximately every
1 second. Browser/network delays may vary. Local preview does not have shared
cursor synchronization. The canvas is large and pannable, with bounded coordinates.
The JSON-file backend is intended for a small development team and one host process.
No hours or time logs have been added.

MIRO REFERENCES (design and interaction research)
https://miro.com/online-whiteboard/
https://help.miro.com/hc/en-us/articles/4404066687122-Miro-for-ideation-brainstorming/
https://miro.com/diagramming/online/

VERIFY BEFORE DEPLOYMENT
Run `node verify.cjs` to execute a safe API and persistence test in a temporary
folder. It does not use or modify your actual database. See QA.txt for checks
performed during development and limitations.
