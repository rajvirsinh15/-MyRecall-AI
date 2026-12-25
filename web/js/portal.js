let publicSignup = false;
const $ = (s) => document.querySelector(s),
  root = $("#portal"),
  admin = location.pathname.startsWith("/admin");
const logo = '<div class="logo"><img alt="" src="/192.png">MyRecall</div>';
async function api(route, data) {
  const response = await fetch(
    "/api/" + route,
    data === undefined
      ? { cache: "no-store" }
      : {
          method: "POST",
          headers: { "X-Recall": "1", "Content-Type": "application/json" },
          body: JSON.stringify(data),
        },
  );
  const value = await response.json();
  if (!response.ok) {
    if (response.status === 401 && location.pathname === "/admin")
      location.replace("/admin/login");
    throw Error(value.error || value.detail || "Request failed");
  }
  return value;
}
function login(mode, mail, address = "", ticket = "") {
  const signup = ["register", "verify", "profile"].includes(mode);
  const reset = ["reset", "recover", "oldRecovery"].includes(mode);
  const old = mode === "legacy" || mode === "oldRecovery";
  const title = admin
    ? "Admin sign in"
    : {
        login: "Welcome back",
        legacy: "Existing account",
        register: "Create account",
        verify: "Check your inbox",
        profile: "Set up your profile",
        reset: "Reset password",
        recover: "Use recovery code",
        oldRecovery: "Recover account",
      }[mode];
  const help = admin
    ? "Use the separate administrator password."
    : {
        login: "Sign in with your email and MyRecall password.",
        legacy:
          "For older accounts without a verified email. After signing in, link your email under Settings & backup → Notifications.",
        register:
          publicSignup ? "Anyone can join this beta with a verified email. Use test data only. The server operator can read saved content. Cloud chat shares selected context with Groq." : "Enter your email to receive a verification code. Private sites require an invitation.",
        verify:
          "Enter the 8-digit code sent to your email. It expires in 10 minutes.",
        profile:
          "Email verified. Choose a username and a new password for MyRecall.",
        reset:
          "Request an email code, then enter it with a new MyRecall password.",
        recover: "Enter the recovery code you saved in Account & security.",
        oldRecovery: "Use the saved recovery code for your original username.",
      }[mode];
  const step = signup ? ["register", "verify", "profile"].indexOf(mode) + 1 : 0;
  const blocked = !mail && (mode === "register" || mode === "reset");
  const user =
    '<label for="username">Username</label><input id="username" name="username" required minlength="3" maxlength="40" autocomplete="username" pattern="[a-zA-Z0-9_.\\-]{3,40}">';
  const email =
    '<label for="email">Email address</label><input type="email" id="email" name="email" maxlength="254" required autocomplete="' +
    (mode === "login" ? "username" : "email") +
    '">';
  const fresh = reset || mode === "profile";
  const password =
    '<label for="password">' +
    (admin
      ? "Admin password"
      : fresh
        ? "New MyRecall password"
        : "MyRecall password") +
    '</label><input type="password" id="password" name="password" minlength="12" maxlength="256" autocomplete="' +
    (fresh ? "new-password" : "current-password") +
    '" required>' +
    (fresh
      ? '<small>Use 12 or more characters and a unique password.</small><label for="confirm">Confirm password</label><input type="password" id="confirm" required autocomplete="new-password">'
      : "");
  const otp =
    '<label for="code">Verification code</label><input type="text" id="code" name="code" required inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{8}" maxlength="8" placeholder="8 digits">';
  const fields = admin
    ? password
    : blocked
      ? '<p class="notice">Email is off. Restart the account server with <code>python accounts.py --gmail</code> to send codes.</p>'
      : mode === "register"
        ? email
        : mode === "verify"
          ? otp
          : mode === "profile"
            ? user +
              "<small>3–40 letters, numbers, dots, dashes or underscores</small>" +
              password
            : (old ? user : email) +
              (mode === "reset"
                ? '<button type="button" id="send">Send code</button>' + otp
                : reset
                  ? '<label for="code">Recovery code</label><input required name="code" id="code" autocomplete="off">'
                  : "") +
              password +
              (reset
                ? ""
                : '<label><input name="remember" type="checkbox"> Stay signed in for 7 days</label>');
  const action = admin
    ? "Sign in"
    : reset
      ? "Save new password"
      : {
          register: "Send verification code",
          verify: "Verify email",
          profile: "Create account",
        }[mode] || "Sign in";
  const signingIn = mode === "login" || mode === "legacy";
  // Keep untouched credentials out of automatic fill on page entry.
  const controls = signingIn
    ? fields.replaceAll('autocomplete="username"', 'readonly autocomplete="off"')
            .replace('autocomplete="current-password"', 'readonly autocomplete="off"')
    : fields;
  root.innerHTML =
    '<section class="split"><div class="scene">' +
    logo +
    "<h1>" +
    (admin ? "Workspace<br>administration" : "Remember<br>what matters.") +
    "</h1><p>" +
    (admin
      ? "Manage accounts, check service health and review feedback."
      : "Keep your notes, files and plans together in your personal workspace.") +
    '</p></div><div class="entry"><div class="eyebrow">' +
    (admin
      ? "ADMIN CONSOLE"
      : signup
        ? "CREATE ACCOUNT · " + step + " OF 3"
        : "PERSONAL WORKSPACE") +
    "</div><h1>" +
    title +
    '</h1><p class="muted">' +
    help +
    '</p><strong id="recipient"></strong><form id="access" autocomplete="off">' +
    controls +
    '<p role="status" id="message"></p>' +
    (blocked ? "" : '<button class="primary">' + action + "</button>") +
    '</form><div class="nav"></div>' +
    (admin
      ? '<a href="/login">← User sign in</a>'
      : '<a href="/admin/login">Administrator sign in →</a>') +
    "</div></section>";
  if (signingIn) {
    const form = $("#access");
    form.reset();
    for (const field of form.querySelectorAll("input[readonly]")) {
      field.value = "";
      field.addEventListener("focus", () => {
        field.value = "";
        field.readOnly = false;
      }, { once: true });
    }
  } else if ($("#email")) $("#email").value = address;
  if (step > 1) $("#recipient").textContent = address;
  const message = $("#message");
  function nav(id, label, handler) {
    const b = document.createElement("button");
    b.id = id;
    b.textContent = label;
    b.onclick = handler || (() => login(id, mail));
    $(".nav").append(b);
    return b;
  }
  if (!admin) {
    if (mode === "login") {
      nav("register", "Create account");
      nav("reset", "Forgot password?");
      nav("legacy", "Older account without email?");
    } else {
      if (step > 1)
        nav("register", "Change email", () => login("register", mail, address));
      if (mode === "legacy") nav("oldRecovery", "Use recovery code");
      if (mode === "reset") nav("recover", "Use saved recovery code");
      nav("login", "← Back to sign in");
    }
  }
  async function send(target, purpose) {
    await api("code", { email: target, purpose });
  }
  if (mode === "verify" || $("#send")) {
    const b = $("#send") || nav("resend", "Resend code");
    b.onclick = async () => {
      if ($("#email") && !$("#email").reportValidity()) return;
      b.disabled = true;
      try {
        await send(
          $("#email")?.value || address,
          reset ? "reset" : "registration",
        );
        message.textContent =
          "Check your email. Allow one minute between code requests.";
      } catch (err) {
        message.textContent = err.message;
      } finally {
        b.disabled = false;
      }
    };
  }
  $("#access").onsubmit = async (e) => {
    e.preventDefault();
    if (blocked) return;
    // Read-only fields are skipped by native required-field validation.
    const untouched = e.target.querySelector("input[readonly]");
    if (untouched) {
      untouched.focus();
      untouched.reportValidity();
      return;
    }
    const form = e.target,
      data = Object.fromEntries(new FormData(form));
    if (fresh && $("#confirm").value !== data.password) {
      message.textContent = "Passwords do not match.";
      return;
    }
    form.inert = true;
    message.textContent = "Please wait…";
    try {
      if (mode === "register") {
        await send(data.email, "registration");
        return login("verify", mail, data.email);
      }
      if (mode === "verify") {
        const r = await api("verify-registration", {
          email: address,
          code: data.code,
        });
        return login("profile", mail, address, r.ticket);
      }
      if (mode === "profile") {
        await api("register", { ...data, email: address, ticket });
        login("login", mail);
        $("#message").textContent =
          "Account created. Sign in with your new password.";
        return;
      }
      if (reset) {
        await api("reset", { ...data, recovery: mode !== "reset" });
        login(old ? "legacy" : "login", mail);
        $("#message").textContent = "Password updated. Sign in again.";
        return;
      }
      if (!admin) data.remember = !!data.remember;
      await api(admin ? "admin/login" : "login", data);
      if (!admin) new BroadcastChannel("myrecall-auth").postMessage("changed");
      location.replace(admin ? "/admin" : "/");
    } catch (err) {
      message.textContent = err.message;
    } finally {
      form.inert = false;
    }
  };
}
window.addEventListener("pagehide", () => {
  const form = $("#access");
  if (!form) return;
  form.reset();
  for (const field of form.querySelectorAll("input:not([type=checkbox])"))
    field.value = "";
});
window.onpageshow = (e) => {
  if (e.persisted) location.reload();
};
try {
  const config = await fetch("/config", { cache: "no-store" }).then((r) =>
    r.json(),
  );
  publicSignup = config.publicSignup === true;
  if (!config.accounts)
    root.textContent = "Start python accounts.py to sign in.";
  else login("login", config.mail);
} catch (err) {
  root.textContent = err.message;
}
