
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    const targetTab = tab.dataset.tab;

    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');

    document.getElementById('signinForm').style.display =
      targetTab === 'signin' ? 'block' : 'none';
    document.getElementById('signupForm').style.display =
      targetTab === 'signup' ? 'block' : 'none';

    clearMessages();
  });
});

function showMessage(formId, text, type = 'error') {
  const msgEl = document.getElementById(`${formId}-message`);
  if (!msgEl) return;
  msgEl.textContent = text;
  msgEl.className = `message ${type}`;
  msgEl.style.display = 'block';
}

function clearMessages() {
  document.querySelectorAll('.message').forEach(el => {
    el.style.display = 'none';
    el.textContent = '';
  });
}

function calculate_strength(password) {
  let strength = 0;
  if (password.length >= 8) strength++;
  // contains a lower case letter
  if (password.match(/[a-z]/)) strength++;
  // contains an upper case letter
  if (password.match(/[A-Z]/)) strength++;
  // contains a number
  if (password.match(/[0-9]/)) strength++;
  // contains a special character
  if (password.match(/[^a-zA-Z0-9]/)) strength++

  return strength;
}


function update_strength_meter(){
  const passwordInput = document.getElementById('signup-password');
  const meter = document.getElementById('strength-meter');
  const text = document.getElementById('strength-text');
  if(!meter || !text) return;

  const score = calculate_strength(passwordInput.value);
  switch (score) {
    case 0:
    case 1:
      meter.style.width = '25%';
      meter.style.backgroundColor = '#ff4d4d'; // Red
      text.textContent = 'Weak';
      text.style.color = '#ff4d4d';
      break;
    case 2:
    case 3:
      meter.style.width = '50%';
      meter.style.backgroundColor = '#ffd700'; // Yellow
      text.textContent = 'Medium';
      text.style.color = '#ffd700';
      break;
    case 4:
    case 5:
      meter.style.width = '100%';
      meter.style.backgroundColor = '#00cc66'; // Green
      text.textContent = 'Strong';
      text.style.color = '#00cc66';
      break;

}

}


document.getElementById('signinForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  clearMessages();

  const email = document.getElementById('signin-email').value.trim();
  const password = document.getElementById('signin-password').value;
  const btn = e.target.querySelector('button[type="submit"]');

  if (!email || !password) {
    showMessage('signin', 'Please fill in all fields');
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Signing in...';

  try {
    const response = await chrome.runtime.sendMessage({
      type: 'PM_SIGNIN',
      email,
      password,
    });

    if (response.ok) {
      showMessage('signin', '✅ Signed in successfully!', 'success');
      setTimeout(() => {
        window.location.href = chrome.runtime.getURL('popup.html');
      }, 1000);
    } else {
      throw new Error(response.error || 'Sign in failed');
    }
  } catch (error) {
    console.error('Sign-in error:', error);
    showMessage('signin', error.message || 'Failed to sign in');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Sign In';
  }
});

const passwordInput = document.getElementById('signup-password');

if (passwordInput) {
  passwordInput.addEventListener('input', update_strength_meter);
}

document.getElementById('signupForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  clearMessages();

  const email = document.getElementById('signup-email').value.trim();
  const password = document.getElementById('signup-password').value;
  const confirm = document.getElementById('signup-confirm').value;
  const btn = e.target.querySelector('button[type="submit"]');

  if (!email || !password || !confirm) {
    showMessage('signup', 'Please fill in all fields');
    return;
  }

  if (password !== confirm) {
    showMessage('signup', 'Passwords do not match');
    return;
  }

  if(calculate_strength(password) < 4){
    showMessage('signup', 'Password is too weak');
    return;
  }


  btn.disabled = true;
  btn.textContent = 'Checking email...';

  // Check if email already exists
  try {
    const checkResponse = await chrome.runtime.sendMessage({
      type: 'PM_CHECK_EMAIL',
      email
    });

    if (checkResponse.ok && checkResponse.exists) {
      showMessage('signup', 'This email is already registered. Please sign in or use a different email.');
      btn.disabled = false;
      btn.textContent = 'Create Account';
      return;
    }
  } catch (emailCheckError) {
    console.warn('Email check failed:', emailCheckError);
    // Continue with signup if check fails (network issue, etc.)
  }

  btn.textContent = 'Creating account...';

  try {
    const response = await chrome.runtime.sendMessage({
      type: 'PM_GENERATE_MNEMONIC',
      email,
      password,
    });

    if (response.ok && response.mnemonic) {
      window.location.href = chrome.runtime.getURL('mnemonic-display.html');
    } else {
      throw new Error(response.error || 'Sign up failed');
    }
  } catch (error) {
    console.error('Signup error:', error);
    showMessage('signup', error.message || 'Unexpected error during sign-up');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Create Account';
  }
});

(async () => {
  try {
    const status = await chrome.runtime.sendMessage({ type: 'PM_STATUS' });
    if (status && status.user) {
      showMessage('signin', `Already signed in as ${status.user.email}`, 'success');
      setTimeout(() => {
        window.location.href = chrome.runtime.getURL('popup.html');
      }, 1500);
    }
  } catch (e) {
  }
})();
