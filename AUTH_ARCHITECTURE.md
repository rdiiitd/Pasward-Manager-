# 🔐 Sign-In & Sign-Up Architecture Logic

This document explains the **Zero-Knowledge Architecture** used in the LPH Password Manager. The key concept is that **Supabase never sees your Master Password**. It only sees a hash of it for authentication, while the request uses the real password locally to encrypt/decrypt keys.

---

## 🏗️ Architecture Overview

The system uses a **Split-Key** approach:
1.  **Login Password (Hash)**: Used to authenticate with Supabase.
2.  **Master Password (Raw)**: Used locally to derive the encryption key for your vault.

### 🛡️ Role of Supabase
Supabase acts as the **Sync & Storage Layer**, but it is "blind" to the actual data.
*   **Supabase Auth**: Verifies identity using the *Login Password*.
*   **Supabase Database**: Stores **Encrypted Blobs**. It holds your Vault Key (encrypted) and your passwords (encrypted). It cannot read them.

---

## 1. 📝 Sign Up Workflow

This process initializes your cryptographic identity.

### **Phase 1: Local Generation** (Function: `initiateSignup`)
1.  **Generate Mnemonic**: A random 12-word phrase is created (`generateMnemonic`). This is the **Root of Trust**.
2.  **Derive Vault Key**: The mnemonic is converted to a Seed, then to an AES-GCM Key (`kVault`). **This key encrypts your actual passwords.**
3.  **Derive Master Key**: The user's input password + a random Salt are turned into the Master Key (`kMP`) using PBKDF2 (`deriveMasterPasswordKey`).
4.  **Encrypt the Vault Key**: We encrypt `kVault` *using* `kMP`. The result is the `encryptedKVault`.
    *   *Result*: We now have a way to store the Vault Key safely. Only someone with the Master Password can unlock it.

### **Phase 2: Registration** (Function: `completeSignup`)
1.  **Prepare Login Hash**: The app computes `SHA256(email + password)`. This becomes the password sent to Supabase.
2.  **Supabase Auth**: Calls `supabase.auth.signUp` with the *Hashed Password*.
3.  **Profile Storage**: Stores the cryptographic metadata in the `profiles` table:
    *   `salt`: The random salt used for the Master Key.
    *   `encrypted_kvault`: The Vault Key encrypted with the Master Key.
    *   `verifier`: A small encrypted string ("ok") used to test if the password is correct later.
4.  **Initialize Vault**: Creates an empty row in the `vaults` table.

---

## 2. 🔓 Sign In Workflow

This process retrieves your keys and unlocks them in memory (`RAM`).

### **Phase 1: Authentication** (Function: `signIn`)
1.  **Hash Password**: Computes `SHA256(email + password)` again.
2.  **Supabase Login**: Calls `supabase.auth.signInWithPassword`.
    *   *Supabase checks*: "Is this the correct hash?" -> **YES**.
    *   *Supabase returns*: User Session (JWT).

### **Phase 2: Decryption (The "Zero Knowledge" Part)**
3.  **Fetch Profile**: App downloads the user's row from the `profiles` table.
    *   *We get*: `salt`, `encrypted_kvault`, `verifier`.
4.  **Re-derive Master Key**:
    *   App takes the **Raw Input Password** (which was *never* sent to Supabase).
    *   Combines it with the downloaded `salt`.
    *   Runs PBKDF2 -> Recreates **Master Key (`kMP`)**.
5.  **Verify Password**:
    *   App attempts to decrypt the `verifier` string using `kMP`.
    *   *If it fails*: The user typed the wrong password (even if Supabase login worked, though usually they are tied).
    *   *If it works*: Password is correct.
6.  **Unlock Vault Key**:
    *   App decrypts `encrypted_kvault` using `kMP`.
    *   *Result*: We now have the raw **Vault Key (`kVault`)** in memory.
7.  **Session Ready**: The app sets `session.unlocked = true` and can now encrypt/decrypt user data.

---

## 🧩 Key Functions in `background.js`

| Function Name | Purpose |
| :--- | :--- |
| **`prepareLoginPassword(email, pass)`** | Creates the SHA-256 hash sent to Supabase. Ensures the server never sees the raw password. |
| **`deriveMasterPasswordKey(pass, salt)`** | Uses PBKDF2 (slow hashing) to turn your password into a strong encryption key. |
| **`initiateSignup(email, pass)`** | Generates the crypto keys and temporarily saves them until the user verifies their mnemonic. |
| **`completeSignup(mnemonic)`** | Finalizes the account creation, saving the encrypted keys to Supabase. |
| **`signIn(email, pass)`** | Orchestrates the entire flow: Auth -> Fetch Profile -> Local Decryption -> Unlock. |
| **`loadVault()`** | Downloads the encrypted vault blob from Supabase and decrypts it using the unlocked `kVault`. |

---
