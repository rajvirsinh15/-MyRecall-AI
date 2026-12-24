import { api, account } from "./workspace.js";
const $ = (s) => document.querySelector(s);

export async function notifications(modal) {
  let info;
  try {
    info = await api("reminders/status");
  } catch (e) {
    alert(e.message);
    return;
  }
  if (!document.querySelector("dialog").open || info.owner !== account.owner)
    return;
  modal(
    "Notifications",
    (info.managed?"<p>Email reminders run on the server. Keep a tab open for browser alerts.</p><h3>Email reminders</h3>":"<p>Keep your laptop awake and the account server running. Chrome can be closed.</p><h3>Email reminders</h3>") +
      (!info.mail
        ? "<p>Stop the server and start it with <code>python accounts.py --gmail</code> to enable email.</p>"
        : info.email
          ? '<p id="linked"></p><button type="button" id="test-email">Send test email</button>'
          : '<p>Verify your own email for reminders and password recovery. This address will be linked to this account.</p><label>Email<input type="email" id="address" autocomplete="email" required></label><label>Current MyRecall password<input type="password" id="confirm-password" autocomplete="current-password" minlength="12" maxlength="256" required></label><label id="code-row" hidden>8-digit code<input id="verify-code" inputmode="numeric" autocomplete="one-time-code" maxlength="8"></label><button class="primary" id="verify">Send code</button>') +
      "<h3>Windows laptop</h3>" +
      (info.laptop
        ? '<button id="test-laptop" type="button">Test laptop alert</button>'
        : "<p>Available when running accounts.py on Windows.</p>") +
      '<p role="status" id="delivery-result"></p><h3>Reminder activity</h3><small>Times are shown in your local time zone. Sent means the provider accepted the request.</small><div id="delivery-list"></div>',
  );
  if ($("#linked")) $("#linked").textContent = info.email;
  const result = $("#delivery-result");
  if ($("#verify")) {
    $("#editor").onsubmit = async (e) => {
      e.preventDefault();
      const btn = $("#verify");
      btn.disabled = true;
      result.textContent = "Checking…";
      try {
        const r = await api("reminders/link", {
          email: $("#address").value,
          password: $("#confirm-password").value,
          code: $("#verify-code").value.trim(),
        });
        if (r.linked) return notifications(modal);
        $("#code-row").hidden = false;
        $("#verify-code").required = true;
        $("#verify-code").focus();
        btn.textContent = "Verify email";
        result.textContent =
          "Check your inbox. The code expires in 10 minutes.";
      } catch (err) {
        result.textContent = err.message;
      } finally {
        btn.disabled = false;
      }
    };
  }
  for (const channel of ["email", "laptop"]) {
    const b = $("#test-" + channel);
    if (!b) continue;
    b.onclick = async () => {
      b.disabled = true;
      result.textContent = "Sending test…";
      try {
        await api("reminders/test/" + channel, {});
        result.textContent =
          channel === "email"
            ? "Email accepted. Check your inbox or spam folder."
            : "Alert requested. If nothing appeared, check Windows notification settings and Do not disturb.";
      } catch (e) {
        result.textContent = e.message;
      } finally {
        b.disabled = false;
      }
    };
  }
  const list = $("#delivery-list");
  if (!info.history.length) list.textContent = "No scheduled reminders yet.";
  for (const job of info.history) {
    const line = document.createElement("p");
    const date = new Date(job.fire_at),
      status = job.sent_at
        ? "Sent"
        : job.attempts >= 4
          ? "Failed"
          : Date.now() - date.getTime() > 86400000
            ? "Expired"
            : job.attempts
              ? "Retrying"
              : "Pending";
    line.textContent = [date.toLocaleString(), job.channel, status].join(" · ");
    list.append(line);
  }
}
