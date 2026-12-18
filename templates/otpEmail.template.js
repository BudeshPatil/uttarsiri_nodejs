import { emailLayout, getSiteUrl } from '../utils/emailLayout.util.js';

export function buildOtpEmailHtml({ name, otp, expiresMinutes = 10 }) {
  const greeting = name ? `Hi ${name.split(' ')[0]},` : 'Hello,';
  const siteUrl = getSiteUrl();

  const bodyHtml = `
    <p style="margin:0 0 8px;font-size:13px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#e8a317;">
      Verify your email
    </p>
    <h1 style="margin:0 0 14px;font-size:24px;line-height:1.25;font-weight:700;color:#14261a;">
      Your Uttar Siri OTP
    </h1>
    <p style="margin:0 0 22px;font-size:15px;line-height:1.6;color:#33453a;">
      ${greeting} use this one-time code to finish creating your account on
      <a href="${siteUrl}" style="color:#0e782c;text-decoration:none;font-weight:600;">uttarsiri.com</a>.
    </p>
    <div style="margin:0 0 22px;padding:18px 16px;border-radius:16px;background:#f7faf7;border:1px solid #d7e8dc;text-align:center;">
      <p style="margin:0 0 8px;font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#6b7c71;font-weight:700;">
        One-time password
      </p>
      <p style="margin:0;font-size:34px;letter-spacing:0.28em;font-weight:700;color:#0e782c;font-family:Consolas,Monaco,monospace;">
        ${otp}
      </p>
    </div>
    <p style="margin:0 0 8px;font-size:14px;line-height:1.55;color:#33453a;">
      This code expires in <strong>${expiresMinutes} minutes</strong>. Do not share it with anyone.
    </p>
    <p style="margin:0;font-size:13px;line-height:1.55;color:#6b7c71;">
      If you did not request this, you can safely ignore this email.
    </p>
  `;

  return emailLayout({
    title: 'Your Uttar Siri verification code',
    preheader: `Your OTP is ${otp}. Valid for ${expiresMinutes} minutes.`,
    bodyHtml,
  });
}

export function buildOtpEmailText({ name, otp, expiresMinutes = 10 }) {
  const greeting = name ? `Hi ${name.split(' ')[0]},` : 'Hello,';
  return `${greeting}

Your Uttar Siri verification code is: ${otp}

It expires in ${expiresMinutes} minutes. Do not share this code.

Visit ${getSiteUrl()}

If you did not request this, ignore this email.`;
}
