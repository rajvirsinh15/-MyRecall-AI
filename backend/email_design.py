"""HTML email with plain text alternatives. No external assets or tracking."""
from datetime import datetime
from email.message import EmailMessage
from html import escape
from . import runtime


def compose(sender, address, subject, preview, label, heading, content, footer, plain):
    msg = EmailMessage()
    msg["From"] = f"MyRecall AI <{sender}>"
    msg["To"] = address
    msg["Subject"] = subject
    msg.set_content(plain)
    html = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{escape(subject)}</title>
<style>@media only screen and (max-width:480px) {{
.outer{{padding:14px 8px!important}} .pad{{padding:24px 20px!important}}
h1{{font-size:25px!important;line-height:32px!important}} .digits{{font-size:27px!important;letter-spacing:3px!important}}
}}</style></head>
<body style="margin:0;padding:0;background:#eff4f2;color:#142f30;font-family:Arial,Helvetica,sans-serif">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">{escape(preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#eff4f2"><tr>
<td align="center" class="outer" style="padding:32px 12px">
<table role="presentation" cellpadding="0" cellspacing="0" width="100%" bgcolor="#ffffff" style="max-width:560px;border:1px solid #dce7e2;border-radius:20px;border-spacing:0;table-layout:fixed">
<tr><td bgcolor="#103e3a" style="border-radius:19px 19px 0 0;padding:20px 26px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td style="font:bold 21px Arial;color:#ffffff;letter-spacing:-.6px">MyRecall <span style="color:#96e7c8">AI</span></td>
<td align="right" style="font:bold 10px Arial;color:#b3efdd;letter-spacing:1.3px">{escape(label)}</td>
</tr></table></td></tr>
<tr><td class="pad" style="padding:32px;word-wrap:break-word;overflow-wrap:anywhere">
<h1 dir="auto" style="font:bold 30px/38px Arial,sans-serif;letter-spacing:-.7px;margin:0 0 20px;color:#122f30;word-break:break-word">{escape(heading)}</h1>
{content}
</td></tr>
<tr><td style="padding:18px 24px;border-top:1px solid #e1ebe7;font:13px/20px Arial;color:#536963">{escape(footer)}</td></tr>
</table></td></tr></table></body></html>"""
    msg.add_alternative(html, subtype="html", charset="utf-8")
    return msg


def paragraph(value):
    return '<p style="font:16px/25px Arial;color:#405b56;margin:0 0 18px">'+escape(value)+'</p>'


def task_email(sender, address, task=None):
    if not task:
        title = "Your email alerts are ready"
        body = "This test reached your inbox. To try a real reminder, create a task in MyRecall and select Email reminder before saving."
        return compose(sender,address,"MyRecall AI · Test email",body,"TEST EMAIL",title,
                       paragraph(body), "No reminder was scheduled by this test.",title+"\n\n"+body)
    title = " ".join(task["text"].split())[:120]
    due = datetime.strptime(task["due"]+" "+task["clock"],"%Y-%m-%d %H:%M")
    date = due.strftime("%a, %d %b %Y")
    clock = due.strftime("%I:%M %p").lstrip("0")
    zone = task.get("zone") or "Scheduled local time"
    repeat = {"daily":"Daily","weekly":"Weekly","monthly":"Monthly"}.get(task.get("repeat"),"Once")
    preview = f"Due {date} at {clock} · {zone} · {repeat}"
    body = f"""<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#e6f7ef" style="border-radius:14px;table-layout:fixed">
<tr><td style="padding:19px 20px;border-left:4px solid #198360;border-radius:12px">
<div style="font:bold 11px Arial;color:#176b50;letter-spacing:1.5px">DUE AT</div>
<div style="font:bold 28px/38px Arial;color:#124d40;margin:4px 0">{clock}</div>
<div style="font:15px/23px Arial;color:#244e44">{date} &middot; {repeat}</div>
<div style="font:13px/22px Arial;color:#456c60">{escape(zone)}</div>
</td></tr></table>"""
    plain = title+"\n\n"+preview
    if runtime.secure:
        url = runtime.origin+"/#tasks"
        body += f'<div style="margin-top:24px"><a href="{escape(url)}" style="display:inline-block;padding:14px 22px;background:#116851;border-radius:10px;color:white;text-decoration:none;font:bold 15px Arial">Open my tasks &rarr;</a></div>'
        plain += "\nOpen my tasks: "+url
    else:
        body += '<p style="font:15px/23px Arial;color:#405b56;margin:22px 0 0">Open <b>Tasks</b> in MyRecall on your computer to mark this done or change the time.</p>'
        plain += "\nOpen Tasks in MyRecall on your computer."
    footer = "To stop these emails, open the task, clear Email reminder and save."
    return compose(sender,address,f"{title} · {clock} | MyRecall",preview,"REMINDER",title,body,footer,plain+"\n\n"+footer)


def code_email(sender, address, purpose, code):
    title, action = {
        "registration":("Verify your email","finish creating your account"),
        "reset":("Reset your password","reset your password"),
        "link":("Confirm your email","link this email to your account"),
    }[purpose.split("-")[0]]
    intro = f"Enter this code in MyRecall to {action}."
    caution = "Never share this code. If you didn’t request it, you can ignore this email."
    body = paragraph(intro)+f"""<div style="text-align:center;border-radius:14px;background:#e6f7ef;padding:22px 4px">
<div class="digits" dir="ltr" style="font:bold 34px/44px 'Courier New',monospace;letter-spacing:6px;color:#124d40">{escape(code)}</div>
<div style="font:14px/22px Arial;color:#315d50;margin-top:7px">Expires in 10 minutes</div></div>"""
    return compose(sender,address,"MyRecall AI · "+title,"Your verification code expires in 10 minutes.",
                   "SECURITY",title,body,caution,f"{intro}\n\n{code}\n\nExpires in 10 minutes.\n{caution}")
