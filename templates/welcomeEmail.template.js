import { emailLayout, getSiteUrl } from '../utils/emailLayout.util.js';

export function buildWelcomeEmailHtml({ name }) {
  const firstName = name?.split(' ')[0] || 'there';
  const siteUrl = getSiteUrl();
  const shopUrl = `${siteUrl}/en/shop`;
  const categoriesUrl = `${siteUrl}/en/categories`;

  const bodyHtml = `
    <p style="margin:0 0 8px;font-size:13px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#e8a317;">
      Welcome aboard
    </p>
    <h1 style="margin:0 0 14px;font-size:26px;line-height:1.25;font-weight:700;color:#14261a;">
      Welcome to Uttar Siri, ${firstName}!
    </h1>
    <p style="margin:0 0 16px;font-size:15px;line-height:1.65;color:#33453a;">
      Thank you for joining our family. We bring authentic North Karnataka grains, millets,
      pulses, flours, spices and regional specialities — fresh to your doorstep.
    </p>
    <p style="margin:0 0 22px;font-size:15px;line-height:1.65;color:#33453a;">
      Your account is ready. Start exploring staples sourced with care, clear packaging and honest pricing.
    </p>
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 22px;">
      <tr>
        <td style="border-radius:999px;background:#0e782c;">
          <a href="${shopUrl}" style="display:inline-block;padding:14px 22px;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;">
            Start shopping
          </a>
        </td>
        <td width="12"></td>
        <td style="border-radius:999px;border:1px solid #0e782c;">
          <a href="${categoriesUrl}" style="display:inline-block;padding:13px 20px;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:700;color:#0e782c;text-decoration:none;">
            Browse categories
          </a>
        </td>
      </tr>
    </table>
    <div style="padding:16px 18px;border-radius:14px;background:#f7faf7;border:1px solid #d7e8dc;">
      <p style="margin:0 0 8px;font-size:13px;font-weight:700;color:#0e782c;">What you can do next</p>
      <ul style="margin:0;padding-left:18px;font-size:14px;line-height:1.7;color:#33453a;">
        <li>Explore millets, dals, flours and chutney powders</li>
        <li>Save favourites to your wishlist</li>
        <li>Add a delivery address for faster checkout</li>
      </ul>
    </div>
    <p style="margin:22px 0 0;font-size:13px;line-height:1.55;color:#6b7c71;">
      Need help? Reply to this email or write to
      <a href="mailto:uttarsiri@gmail.com" style="color:#0e782c;text-decoration:none;">uttarsiri@gmail.com</a>.
    </p>
  `;

  return emailLayout({
    title: 'Welcome to Uttar Siri',
    preheader: `${firstName}, your Uttar Siri account is ready. Discover authentic North Karnataka staples.`,
    bodyHtml,
  });
}

export function buildWelcomeEmailText({ name }) {
  const firstName = name?.split(' ')[0] || 'there';
  const siteUrl = getSiteUrl();
  return `Welcome to Uttar Siri, ${firstName}!

Thank you for joining us. Your account is ready — explore authentic North Karnataka grains, millets, pulses, flours and regional specialities.

Shop now: ${siteUrl}/en/shop
Browse categories: ${siteUrl}/en/categories

Need help? uttarsiri@gmail.com

Freshness Delivered to Your Doorstep
${siteUrl}`;
}
