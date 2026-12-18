import appConfig from '../config/appConfig.js';

/** Public logo URL — replace/upload at this path or set EMAIL_LOGO_URL */
export const getEmailLogoUrl = () =>
  process.env.EMAIL_LOGO_URL ||
  `${appConfig.frontendUrl.replace(/\/$/, '')}/logo/wordmark/horizontal/uttar-siri-horizontal-transparent.png`;

export const getSiteUrl = () =>
  (process.env.PUBLIC_SITE_URL || appConfig.frontendUrl || 'https://uttarsiri.com').replace(/\/$/, '');

/**
 * Shared branded HTML shell for Uttar Siri transactional emails.
 */
export function emailLayout({ title, preheader = '', bodyHtml }) {
  const siteUrl = getSiteUrl();
  const logoUrl = getEmailLogoUrl();
  const year = new Date().getFullYear();

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title}</title>
  <!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
</head>
<body style="margin:0;padding:0;background:#f3f7f4;font-family:Georgia,'Times New Roman',serif;-webkit-text-size-adjust:100%;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${preheader}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f7f4;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #e2ebe4;">
          <tr>
            <td style="background:linear-gradient(90deg,#0c6a27,#0e782c,#12943a);padding:22px 28px;text-align:center;">
              <a href="${siteUrl}" style="text-decoration:none;">
                <img src="${logoUrl}" alt="Uttar Siri" width="168" style="display:inline-block;max-width:168px;height:auto;border:0;" />
              </a>
            </td>
          </tr>
          <tr>
            <td style="padding:32px 28px 12px;font-family:Arial,Helvetica,sans-serif;color:#14261a;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:8px 28px 28px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#6b7c71;text-align:center;">
              Freshness Delivered to Your Doorstep<br />
              <a href="${siteUrl}" style="color:#0e782c;text-decoration:none;font-weight:600;">uttarsiri.com</a>
              &nbsp;·&nbsp;
              <a href="mailto:uttarsiri@gmail.com" style="color:#0e782c;text-decoration:none;">uttarsiri@gmail.com</a>
              <br /><br />
              © ${year} Uttar Siri. Authentic North Karnataka staples.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
