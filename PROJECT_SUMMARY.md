# LPH Password Manager - Project Summary & Workflow

## 1. Project Overview
**LPH Password Manager** is a Secure, End-to-End Encrypted Chrome Extension password manager backed by Supabase.
- **Security Model**: Client-side encryption. The server (Supabase) only stores encrypted blobs. The decryption key (Vault Key) manages the data, and that key is itself encrypted by the user's Master Password.
- **Backend**: Supabase (PostgreSQL + Auth + Edge Functions).

## 2. Core Workflows

### 🔐 Authentication & Encryption
The security relies on two main keys:
1.  **Vault Key (AES-GCM)**: Randomly generated from a BIP39 Mnemonic (Seed). This encrypts user data.
2.  **Master Key (PBKDF2)**: Derived from the User's Password + Salt. This encrypts the Vault Key.

**Sign Up Flow:**
1.  User inputs Email & Password.
2.  App generates a 12-word Mnemonic (Recovery Phrase).
3.  Derives `Vault Key` from Mnemonic and `Master Key` from Password.
4.  Encrypts `Vault Key` using `Master Key` -> `Encrypted Vault Key`.
5.  Stores User Profile in Supabase (`profiles` table) with the `Encrypted Vault Key` and Salt.

**Sign In Flow:**
1.  User inputs Email & Password.
2.  App authenticates via Supabase Auth.
3.  Fetches `Encrypted Vault Key` & `Salt` from `profiles`.
4.  Derives `Master Key` locally using the input Password.
5.  Decrypts the `Vault Key`.
6.  **Success**: Session is unlocked, and `Vault Key` is held in memory (`background.js`).

### 🔄 Vault Sync
- **Storage**: Passwords are stored in a `vaults` table in Supabase.
- **Sync**: The entire vault is a JSON object encrypted with the `Vault Key`.
- On any change (Add/Edit/Delete), the extension:
    1.   decrypts the current blob, 
    2.  updates the JSON, 
    3.  re-encrypts it, 
    4.  pushes the new blob to Supabase.

### 📝 Content Script & Autofill
- **Capture**: `contentScript.js` listens for `submit` events on forms. It captures the username/password and sends them to `background.js` to save.
- **Autofill**: 
    - When a page loads, the script checks if the user has credentials for the domain.
    - If found, it can autofill or show a toast notification relative to the field (On-demand autofill logic is present in `contentScript.js`).

## 3. File Breakdown

### Core Logic (The Brain)
- **`background.js`**: Service Worker.
    - Maintains state (`session`, `unlocked`, `kVault`).
    - Handles all Crypto operations (it never exposes keys to the frontend UI directly, usually).
    - Manages Supabase interactions (Auth, Database).
    - Listen for messages (`PM_SIGNIN`, `PM_SAVE_CREDENTIALS`, etc.).
- **`supabase-client.js`**: Bundled Supabase JS library.
- **`config.js`**: Stores Supabase Project URL and Anon Key.

### UI (Popup & Views)
- **`popup.html` / `popup.js`**: The main interface.
    - Shows list of passwords.
    - Search functionality.
    - Security Check (HaveIBeenPwned integration).
    - Interaction with `background.js` for data.
- **`auth.html` / `auth.js`**: Login and Sign-up screens. Handles the initial handshake with `background.js` to start sessions.
- **`mnemonic-*.html`**: Dedicated screens for showing the Recovery Phrase during signup (`display`) and verifying it (`verify`) to ensure the user backed it up.
- **`add.html` / `add.js`**: Manual form to add a new password entry.
- **`contentScript.js`**: Injected into web pages. Handles DOM manipulation for finding forms and autofilling.

### Configuration
- **`manifest.json`**: MV3 Configuration.
    - Permissions: `storage`, `activeTab`, `scripting`.
    - Host Permissions: `<all_urls>` (Essential for a password manager).
