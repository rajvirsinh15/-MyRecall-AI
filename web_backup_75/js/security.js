import { api, account } from "./workspace.js";
const $ = (s) => document.querySelector(s);
export async function securityPanel(modal) {
  try {
    const info = await api("security");
    if (info.owner !== account.owner) return location.reload();
    modal(
      "Account & security",
      '<p id="identity"></p><h3>Active sessions</h3><div id="sessions"></div><label>Action<select id="action"><option value="recovery">Generate recovery code</option><option value="password">Change password</option><option value="revoke">Sign out other sessions</option><option value="delete">Delete account</option></select></label><p id="hint"></p><label>Current password<input id="current" type="password" autocomplete="current-password" required minlength="12"></label><label id="next-label">New password<input id="next-password" type="password" autocomplete="new-password" minlength="12" maxlength="256"></label><button class="primary" id="apply">Continue</button><p role="status" id="security-result"></p><hr><h3>Feedback</h3><small>Visible to the administrator. Leave out passwords, keys and personal information. Feedback stays after account deletion.</small><textarea maxlength="1000" id="feedback-text"></textarea><button type="button" id="submit-feedback">Send feedback</button>',
    );
    $("#identity").textContent =
      account.username +
      " · " +
      (info.size / 1024).toFixed(1) +
      " KB of stored entries" +
      (info.email ? " · " + info.email : "");
    for (const session of info.sessions) {
      const p = document.createElement("p");
      p.textContent =
        (session.current ? "This session" : "Other session") +
        " · Expires " +
        new Date(session.expires).toLocaleString();
      $("#sessions").append(p);
    }
    const action = $("#action"),
      result = $("#security-result");
    action.onchange = () => {
      $("#next-label").hidden = action.value !== "password";
      $("#next-password").disabled = action.value !== "password";
      $("#next-password").required = action.value === "password";
      $("#hint").textContent = {
        password:
          "Use at least 12 characters. Changing your password signs out all sessions and invalidates your recovery code.",
        recovery:
          "Save this one-time code in a password manager. A new code replaces the previous one.",
        revoke: "Keep only this browser signed in.",
        delete:
          "Permanently delete your account, memories, chats, files and tasks. Separate browser copies and backups remain.",
      }[action.value];
      result.textContent = "";
    };
    action.onchange();
    $("#editor").onsubmit = async (e) => {
      e.preventDefault();
      const data = { action: action.value, password: $("#current").value };
      if (data.action === "password")
        data.new_password = $("#next-password").value;
      if (
        data.action === "delete" &&
        prompt("Type your username to permanently delete your account.") !==
          account.username
      )
        return;
      const apply = $("#apply");
      apply.disabled = true;
      try {
        const r = await api("security", data);
        if (r.code) {
          modal(
            "Save your recovery code",
            '<p>Copy this code to a password manager now. It will not be displayed again.</p><input id="recovery" readonly>',
          );
          $("#recovery").value = r.code;
          $("#recovery").select();
          return;
        }
        if (data.action === "revoke") return securityPanel(modal);
        if (data.action === "delete")
          localStorage.removeItem("myrecall.appearance." + account.owner);
        new BroadcastChannel("myrecall-auth").postMessage("signed-out");
        location.replace("/login");
      } catch (err) {
        result.textContent = err.message;
      } finally {
        apply.disabled = false;
      }
    };
    $("#submit-feedback").onclick = async () => {
      const message = $("#feedback-text").value.trim();
      if (!message || /gsk_/i.test(message))
        return alert("Enter feedback without API keys.");
      try {
        await api("feedback", { message });
        $("#feedback-text").value = "";
        $("#submit-feedback").textContent = "Feedback sent";
      } catch (err) {
        alert(err.message);
      }
    };
  } catch (err) {
    alert(err.message);
  }
}
