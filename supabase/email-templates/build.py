import json, html
LOGO = "https://waslacard.com/assets/icon-192.png"
def page(pre, en, ar, action):
    href = "https://waslacard.com/app" if action=="notice" else "{{ .ConfirmationURL }}"
    btn_en = f'''<a href="{href}" style="display:inline-block;background:#16171b;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:14px 28px;border-radius:999px">{en["btn"]}</a>''' if action in ("link","notice") else ""
    btn_ar = f'''<a href="{href}" style="display:inline-block;background:#16171b;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:14px 28px;border-radius:999px">{ar["btn"]}</a>''' if action in ("link","notice") else ""
    code = '''<div style="display:inline-block;font-family:'SFMono-Regular',Menlo,Consolas,monospace;font-size:30px;letter-spacing:8px;font-weight:600;color:#16171b;background:#f1f2f5;border-radius:14px;padding:14px 22px">{{ .Token }}</div>''' if action=="code" else ""
    fallback = '''<p style="margin:22px 0 0;font-size:12.5px;line-height:1.6;color:#6b6e78">Button not working? Copy this link into your browser:<br><a href="{{ .ConfirmationURL }}" style="color:#2f4fd6;word-break:break-all">{{ .ConfirmationURL }}</a></p>''' if action=="link" else ""
    return f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>{en["title"]}</title></head>
<body style="margin:0;padding:0;background:#f1f2f5">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">{pre}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f1f2f5"><tr><td align="center" style="padding:32px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background:#ffffff;border-radius:22px;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#16171b">
<tr><td style="background:#1f2bd8;background-image:linear-gradient(135deg,#1f2bd8 0%,#5868ff 55%,#a98bff 100%);padding:26px 32px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="vertical-align:middle"><img src="{LOGO}" width="40" height="40" alt="" style="display:block;border:0;border-radius:11px"></td>
<td style="vertical-align:middle;padding-left:12px;font-size:22px;font-weight:600;color:#ffffff;letter-spacing:-.01em">wasla</td>
</tr></table></td></tr>
<tr><td style="padding:34px 32px 8px">
<h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;font-weight:600;letter-spacing:-.01em">{en["title"]}</h1>
<p style="margin:0 0 24px;font-size:15.5px;line-height:1.6;color:#33353c">{en["body"]}</p>
{btn_en}{code}
{fallback}
<p style="margin:22px 0 0;font-size:13px;line-height:1.6;color:#6b6e78">{en["note"]}</p>
</td></tr>
<tr><td style="padding:22px 32px 0"><div style="border-top:1px solid #e2e3e8"></div></td></tr>
<tr><td dir="rtl" lang="ar" style="padding:24px 32px 30px;text-align:right;font-family:Tahoma,'Segoe UI',Arial,sans-serif">
<h2 style="margin:0 0 10px;font-size:20px;line-height:1.4;font-weight:600">{ar["title"]}</h2>
<p style="margin:0 0 20px;font-size:15px;line-height:1.8;color:#33353c">{ar["body"]}</p>
{btn_ar}{code if action=="code" else ""}
<p style="margin:18px 0 0;font-size:13px;line-height:1.7;color:#6b6e78">{ar["note"]}</p>
</td></tr>
<tr><td style="background:#f7f8fa;padding:20px 32px;font-size:12.5px;line-height:1.6;color:#6b6e78">
Wasla · Digital business cards that follow up for you<br>
<a href="https://waslacard.com" style="color:#2f4fd6;text-decoration:none">waslacard.com</a> · <a href="mailto:hello@waslacard.com" style="color:#2f4fd6;text-decoration:none">hello@waslacard.com</a>
</td></tr>
</table>
</td></tr></table>
</body></html>'''

IGN_EN = "Didn't ask for this? You can safely ignore this email."
IGN_AR = "لم تطلب ذلك؟ يمكنك تجاهل هذه الرسالة بأمان."
T = {
 "confirmation": dict(subject="Confirm your email for Wasla", pre="One tap to finish creating your Wasla account.", action="link",
   en=dict(title="Confirm your email", body="Welcome to Wasla. Tap the button below to confirm your email address and finish setting up your digital business card.", btn="Confirm my email", note=IGN_EN),
   ar=dict(title="أكّد بريدك الإلكتروني", body="أهلاً بك في وصلة. اضغط الزر أدناه لتأكيد بريدك الإلكتروني وإكمال إعداد بطاقة أعمالك الرقمية.", btn="تأكيد بريدي", note=IGN_AR)),
 "invite": dict(subject="You're invited to Wasla", pre="Accept your invitation and set up your digital business card.", action="link",
   en=dict(title="You're invited to Wasla", body="You've been invited to join Wasla, the digital business card that follows up for you. Tap the button below to accept and set up your card.", btn="Accept invitation", note="This invitation link works once. If you weren't expecting it, you can ignore this email."),
   ar=dict(title="أنت مدعو إلى وصلة", body="تمت دعوتك للانضمام إلى وصلة، بطاقة الأعمال الرقمية التي تتابع عنك. اضغط الزر أدناه لقبول الدعوة وإعداد بطاقتك.", btn="قبول الدعوة", note="رابط الدعوة يعمل مرة واحدة. إذا لم تكن تتوقعها، يمكنك تجاهل هذه الرسالة.")),
 "magic_link": dict(subject="Your Wasla sign-in link", pre="Sign in to Wasla with one tap. The link expires in 15 minutes.", action="link",
   en=dict(title="Sign in to Wasla", body="Tap the button below to sign in. The link expires in 15 minutes and works once.", btn="Sign in to Wasla", note=IGN_EN),
   ar=dict(title="تسجيل الدخول إلى وصلة", body="اضغط الزر أدناه لتسجيل الدخول. ينتهي الرابط خلال ١٥ دقيقة ويعمل مرة واحدة.", btn="تسجيل الدخول", note=IGN_AR)),
 "recovery": dict(subject="Reset your Wasla password", pre="Choose a new password. The link expires in 15 minutes.", action="link",
   en=dict(title="Reset your password", body="We got a request to reset the password for your Wasla account. Tap the button below to choose a new one. The link expires in 15 minutes and works once.", btn="Choose a new password", note="Didn't ask for this? Ignore this email and your password stays the same."),
   ar=dict(title="إعادة تعيين كلمة المرور", body="وصلنا طلب لإعادة تعيين كلمة مرور حسابك في وصلة. اضغط الزر أدناه لاختيار كلمة مرور جديدة. ينتهي الرابط خلال ١٥ دقيقة ويعمل مرة واحدة.", btn="اختيار كلمة مرور جديدة", note="لم تطلب ذلك؟ تجاهل هذه الرسالة وستبقى كلمة المرور كما هي.")),
 "email_change": dict(subject="Confirm your new email for Wasla", pre="Confirm the change to your Wasla sign-in email.", action="link",
   en=dict(title="Confirm your new email", body="You asked to change your Wasla sign-in email from <b>{{ .Email }}</b> to <b>{{ .NewEmail }}</b>. Tap the button below to confirm.", btn="Confirm new email", note="Didn't ask for this? Ignore this email and contact hello@waslacard.com."),
   ar=dict(title="أكّد بريدك الجديد", body="طلبت تغيير بريد تسجيل الدخول في وصلة من <b dir=\"ltr\">{{ .Email }}</b> إلى <b dir=\"ltr\">{{ .NewEmail }}</b>. اضغط الزر أدناه للتأكيد.", btn="تأكيد البريد الجديد", note="لم تطلب ذلك؟ تجاهل هذه الرسالة وتواصل معنا على <span dir=\"ltr\">hello@waslacard.com</span>.")),
 "reauthentication": dict(subject="Your Wasla security code", pre="Use this code to confirm it's you.", action="code",
   en=dict(title="Confirm it's you", body="Enter this code in Wasla to confirm the change you're making to your account.", btn="", note="Never share this code. Wasla will never ask you for it."),
   ar=dict(title="أكّد أنه أنت", body="أدخل هذا الرمز في وصلة لتأكيد التغيير الذي تجريه على حسابك.", btn="", note="لا تشارك هذا الرمز مع أحد. وصلة لن تطلبه منك أبداً.")),
}
NOT_EN = "If this wasn't you, reset your password straight away and email hello@waslacard.com."
NOT_AR = 'إذا لم تكن أنت، أعد تعيين كلمة المرور فوراً وراسلنا على <span dir="ltr">hello@waslacard.com</span>.'
T.update({
 "password_changed": dict(subject="Your Wasla password was changed", pre="Your password was just changed.", action="notice",
   en=dict(title="Your password was changed", body="The password for your Wasla account <b>{{ .Email }}</b> was just changed.", btn="Open Wasla", note=NOT_EN),
   ar=dict(title="تم تغيير كلمة المرور", body='تم تغيير كلمة مرور حسابك في وصلة <b dir="ltr">{{ .Email }}</b> للتو.', btn="فتح وصلة", note=NOT_AR)),
 "email_changed": dict(subject="Your Wasla sign-in email was changed", pre="Your sign-in email was changed.", action="notice",
   en=dict(title="Your sign-in email was changed", body="Your Wasla sign-in email was changed from <b>{{ .OldEmail }}</b> to <b>{{ .Email }}</b>.", btn="Open Wasla", note="If you didn't make this change, email hello@waslacard.com straight away."),
   ar=dict(title="تم تغيير بريد تسجيل الدخول", body='تم تغيير بريد تسجيل الدخول في وصلة من <b dir="ltr">{{ .OldEmail }}</b> إلى <b dir="ltr">{{ .Email }}</b>.', btn="فتح وصلة", note='إذا لم تقم بهذا التغيير، راسلنا فوراً على <span dir="ltr">hello@waslacard.com</span>.')),
 "phone_changed": dict(subject="Your Wasla phone number was changed", pre="The phone number on your account was changed.", action="notice",
   en=dict(title="Your phone number was changed", body="The phone number on your Wasla account was changed from <b>{{ .OldPhone }}</b> to <b>{{ .Phone }}</b>.", btn="Open Wasla", note=NOT_EN),
   ar=dict(title="تم تغيير رقم الهاتف", body='تم تغيير رقم الهاتف في حسابك في وصلة من <b dir="ltr">{{ .OldPhone }}</b> إلى <b dir="ltr">{{ .Phone }}</b>.', btn="فتح وصلة", note=NOT_AR)),
 "identity_linked": dict(subject="New sign-in method added to Wasla", pre="You can now sign in with another method.", action="notice",
   en=dict(title="New sign-in method added", body="You can now sign in to your Wasla account <b>{{ .Email }}</b> with <b style=\"text-transform:capitalize\">{{ .Provider }}</b>.", btn="Open Wasla", note=NOT_EN),
   ar=dict(title="تمت إضافة طريقة تسجيل دخول", body='يمكنك الآن تسجيل الدخول إلى حسابك في وصلة <b dir="ltr">{{ .Email }}</b> باستخدام <b dir="ltr" style="text-transform:capitalize">{{ .Provider }}</b>.', btn="فتح وصلة", note=NOT_AR)),
 "identity_unlinked": dict(subject="Sign-in method removed from Wasla", pre="A sign-in method was removed from your account.", action="notice",
   en=dict(title="Sign-in method removed", body="<b style=\"text-transform:capitalize\">{{ .Provider }}</b> can no longer be used to sign in to your Wasla account <b>{{ .Email }}</b>.", btn="Open Wasla", note=NOT_EN),
   ar=dict(title="تمت إزالة طريقة تسجيل دخول", body='لم يعد بالإمكان استخدام <b dir="ltr" style="text-transform:capitalize">{{ .Provider }}</b> لتسجيل الدخول إلى حسابك في وصلة <b dir="ltr">{{ .Email }}</b>.', btn="فتح وصلة", note=NOT_AR)),
 "mfa_added": dict(subject="Two-step sign-in turned on for Wasla", pre="Your account now has an extra layer of protection.", action="notice",
   en=dict(title="Two-step sign-in is on", body="A new two-step sign-in method (<b>{{ .FactorType }}</b>) was added to your Wasla account <b>{{ .Email }}</b>.", btn="Open Wasla", note=NOT_EN),
   ar=dict(title="تم تفعيل التحقق بخطوتين", body='تمت إضافة طريقة تحقق بخطوتين (<b dir="ltr">{{ .FactorType }}</b>) إلى حسابك في وصلة <b dir="ltr">{{ .Email }}</b>.', btn="فتح وصلة", note=NOT_AR)),
 "mfa_removed": dict(subject="Two-step sign-in method removed from Wasla", pre="A two-step sign-in method was removed.", action="notice",
   en=dict(title="Two-step sign-in method removed", body="A two-step sign-in method (<b>{{ .FactorType }}</b>) was removed from your Wasla account <b>{{ .Email }}</b>.", btn="Open Wasla", note=NOT_EN),
   ar=dict(title="تمت إزالة طريقة التحقق بخطوتين", body='تمت إزالة طريقة تحقق بخطوتين (<b dir="ltr">{{ .FactorType }}</b>) من حسابك في وصلة <b dir="ltr">{{ .Email }}</b>.', btn="فتح وصلة", note=NOT_AR)),
})
out={}
for k,v in T.items():
    h=page(v["pre"], v["en"], v["ar"], v["action"])
    out[k]={"subject":v["subject"],"html":h}
    open(f'/home/claude/emails/{k}.html','w').write(h)
    prev=h.replace('{{ .ConfirmationURL }}','https://waslacard.com/app#example').replace('{{ .Token }}','482913').replace('{{ .Email }}','old@company.ae').replace('{{ .NewEmail }}','new@company.ae').replace('{{ .OldEmail }}','old@company.ae').replace('{{ .Provider }}','google').replace('{{ .Phone }}','+971 50 123 4567').replace('{{ .OldPhone }}','+971 55 765 4321').replace('{{ .FactorType }}','totp').replace('https://waslacard.com/assets/icon-192.png','http://localhost:8765/assets/icon-192.png')
    open(f'/home/claude/emails/preview_{k}.html','w').write(prev)
json.dump(out, open('/home/claude/emails/templates.json','w'), ensure_ascii=False)
print({k:len(v['html']) for k,v in out.items()})
