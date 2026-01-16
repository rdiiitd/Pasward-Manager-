// ======================================================
// 🔐 LPH Password Manager - Content Script (FULLY AUTOMATED)
// ======================================================

// 1. ROBUST LOGIN FINDER
function findLoginForm() {
  const passwordInputs = Array.from(document.querySelectorAll('input[type="password"]'));

  // Find first VISIBLE password field
  const passwordField = passwordInputs.find(input => {
    return input.offsetWidth > 0 && input.offsetHeight > 0 &&
      window.getComputedStyle(input).visibility !== 'hidden';
  });

  if (!passwordField) return null;

  const form = passwordField.closest('form') || document.body;
  const inputs = Array.from(form.querySelectorAll('input:not([type="password"]):not([type="hidden"]):not([type="submit"])'));
  const visibleInputs = inputs.filter(i => i.offsetWidth > 0 && i.offsetHeight > 0 && window.getComputedStyle(i).visibility !== 'hidden');

  let usernameField = null;
  for (let i = visibleInputs.length - 1; i >= 0; i--) {
    const input = visibleInputs[i];
    if (input.compareDocumentPosition(passwordField) & Node.DOCUMENT_POSITION_FOLLOWING) {
      usernameField = input;
      break;
    }
  }

  return { form, usernameField, passwordField };
}

// 2. TOAST NOTIFICATION
function showToast(message, duration = 2500) {
  const toastId = 'lph-toast-notification';
  let toast = document.getElementById(toastId);
  if (!toast) {
    toast = document.createElement('div');
    toast.id = toastId;
    toast.style.cssText = `position: fixed; bottom: 20px; right: 20px; background: #1f2937; color: #fff; padding: 12px 20px; border-radius: 8px; z-index: 2147483647; font-family: sans-serif; opacity: 0; transition: opacity 0.3s; pointer-events: none;`;
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.style.opacity = '1';
  setTimeout(() => { toast.style.opacity = '0'; }, duration);
}

// 3. AUTOFILL WORKER
async function autofill(username, password) {
  const loginForm = findLoginForm();
  if (!loginForm) return false;

  const { usernameField, passwordField } = loginForm;

  if (usernameField && username) {
    usernameField.value = username;
    usernameField.dispatchEvent(new Event('input', { bubbles: true }));
    usernameField.dispatchEvent(new Event('change', { bubbles: true }));
  }
  if (passwordField && password) {
    passwordField.value = password;
    passwordField.dispatchEvent(new Event('input', { bubbles: true }));
    passwordField.dispatchEvent(new Event('change', { bubbles: true }));
  }

  showToast('✓ LPH Auto-filled');
  return true;
}

// 4. DROPDOWN UI (For multiple accounts)
function displayCredentialsOverlay(field, credentials) {
  const existing = document.getElementById('lph-dropdown');
  if (existing) existing.remove();

  const dropdown = document.createElement('div');
  dropdown.id = 'lph-dropdown';
  dropdown.style.cssText = `position: absolute; background: white; border: 1px solid #ccc; border-radius: 6px; box-shadow: 0 4px 12px rgba(0,0,0,0.15); z-index: 999999; min-width: 200px; font-family: sans-serif; font-size: 14px;`;

  const rect = field.getBoundingClientRect();
  dropdown.style.top = `${rect.bottom + window.scrollY + 5}px`;
  dropdown.style.left = `${rect.left + window.scrollX}px`;

  credentials.forEach(cred => {
    const item = document.createElement('div');
    item.textContent = cred.username;
    item.style.cssText = `padding: 10px 14px; cursor: pointer; color: #333; border-bottom: 1px solid #eee;`;
    item.onmouseenter = () => item.style.backgroundColor = '#f3f4f6';
    item.onmouseleave = () => item.style.backgroundColor = 'white';

    item.onclick = (e) => {
      e.stopPropagation();
      autofill(cred.username, cred.password);
      dropdown.remove();
    };
    dropdown.appendChild(item);
  });

  document.body.appendChild(dropdown);

  setTimeout(() => {
    document.addEventListener('click', function close(e) {
      if (!dropdown.contains(e.target)) {
        dropdown.remove();
        document.removeEventListener('click', close);
      }
    }, { once: true });
  }, 100);
}

// 5. AUTOMATION LOGIC (The Brain)
function attemptAutoFill(isInteraction = false) {
  const loginForm = findLoginForm();
  if (!loginForm) return;

  // Ask background for credentials
  chrome.runtime.sendMessage({ type: 'PM_GET_CREDENTIALS', url: window.location.href }, (response) => {
    if (response && response.ok && response.credentials.length > 0) {
      const creds = response.credentials;

      if (creds.length === 1) {
        // SCENARIO 1: Single Account -> AUTOFILL IMMEDIATELY
        // We only do this once per page load to avoid fighting the user
        if (!document.body.dataset.lphAutofilled) {
          autofill(creds[0].username, creds[0].password);
          document.body.dataset.lphAutofilled = 'true'; // Mark as done
        }
      } else if (isInteraction) {
        // SCENARIO 2: Multiple Accounts -> Show Dropdown only if user clicked
        // We use the username field as the anchor for the dropdown
        displayCredentialsOverlay(loginForm.usernameField || loginForm.passwordField, creds);
      }
    }
  });
}

// 6. LISTENERS
function setupListeners() {
  const loginForm = findLoginForm();

  // A. Save Listener (When you submit the form)
  if (loginForm && loginForm.form && !loginForm.form.dataset.lphBound) {
    loginForm.form.dataset.lphBound = true;
    loginForm.form.addEventListener('submit', () => {
      const u = loginForm.usernameField?.value;
      const p = loginForm.passwordField?.value;
      if (u && p) {
        chrome.runtime.sendMessage({ type: 'PM_SAVE_CREDENTIALS', url: window.location.href, username: u, password: p });
      }
    });
  }

  // B. Interaction Listeners (For multiple accounts dropdown)
  if (loginForm) {
    [loginForm.usernameField, loginForm.passwordField].forEach(field => {
      if (!field) return;
      field.removeEventListener('focus', handleInteraction);
      field.removeEventListener('click', handleInteraction);
      field.addEventListener('focus', handleInteraction);
      field.addEventListener('click', handleInteraction);
    });
  }
}

function handleInteraction(e) {
  attemptAutoFill(true); // Pass true to indicate this is a user interaction
}

// 7. INITIALIZE
function init() {
  // Try to autofill immediately on load
  attemptAutoFill(false);
  setupListeners();

  // Watch for changes (SPA support)
  const observer = new MutationObserver(() => {
    setupListeners();
    // If we haven't autofilled yet, try again (useful for slow loading forms)
    if (!document.body.dataset.lphAutofilled) {
      attemptAutoFill(false);
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });
}

// Popup Message Listener
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'PM_AUTOFILL') {
    autofill(message.username, message.password).then(ok => sendResponse({ ok }));
    return true;
  }
});

init();