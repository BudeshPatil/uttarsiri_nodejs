import { createEmailTransporter } from '../config/email.js';
import settingsRepository from '../repositories/settings.repository.js';
import { SETTING_KEYS } from '../constants/settings.constants.js';
import appConfig from '../config/appConfig.js';
import logger from '../config/logger.js';
import { buildOtpEmailHtml, buildOtpEmailText } from '../templates/otpEmail.template.js';
import { buildWelcomeEmailHtml, buildWelcomeEmailText } from '../templates/welcomeEmail.template.js';
import { emailLayout, getSiteUrl } from '../utils/emailLayout.util.js';

export const sendEmail = async ({ to, subject, html, text }) => {
  try {
    const smtpSetting = await settingsRepository.getSetting(SETTING_KEYS.SMTP_CONFIG);
    const senderSetting = await settingsRepository.getSetting(SETTING_KEYS.SENDER_EMAIL);

    const smtpConfig = smtpSetting?.value || {};
    const fromEmail = senderSetting?.value || process.env.SMTP_FROM || 'noreply@uttarsiri.com';
    const fromName = process.env.SMTP_FROM_NAME || 'Uttar Siri';

    const transporter = createEmailTransporter(smtpConfig);

    const mailOptions = {
      from: `"${fromName}" <${fromEmail}>`,
      to,
      subject,
      html,
      text,
    };

    const result = await transporter.sendMail(mailOptions);
    logger.info('Email sent successfully', { to, subject });
    return result;
  } catch (error) {
    logger.error('sendEmail failed', { error: error.message, to, subject });
    throw error;
  }
};

export const sendPasswordResetEmail = async (email, resetToken) => {
  try {
    const resetUrl = `${appConfig.frontendUrl}/en/reset-password?token=${resetToken}`;
    const bodyHtml = `
      <p style="margin:0 0 8px;font-size:13px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#e8a317;">
        Security
      </p>
      <h1 style="margin:0 0 14px;font-size:24px;line-height:1.25;font-weight:700;color:#14261a;">
        Reset your password
      </h1>
      <p style="margin:0 0 22px;font-size:15px;line-height:1.6;color:#33453a;">
        We received a request to reset your Uttar Siri password. Click the button below, then enter your
        <strong>new password</strong> and <strong>confirm password</strong> on the next screen.
        This link expires in 1 hour.
      </p>
      <a href="${resetUrl}" style="display:inline-block;padding:14px 22px;border-radius:999px;background:#0e782c;color:#fff;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:700;text-decoration:none;">
        Set new password
      </a>
      <p style="margin:22px 0 0;font-size:13px;line-height:1.55;color:#6b7c71;">
        If you did not request this, you can ignore this email.
      </p>
    `;
    await sendEmail({
      to: email,
      subject: 'Reset your Uttar Siri password',
      html: emailLayout({
        title: 'Reset your password',
        preheader: 'Reset your Uttar Siri password. Link expires in 1 hour.',
        bodyHtml,
      }),
      text: `Reset your password: ${resetUrl}\n\nThis link expires in 1 hour.\n\n${getSiteUrl()}`,
    });
  } catch (error) {
    logger.error('sendPasswordResetEmail failed', { error: error.message, email });
    throw error;
  }
};

export const sendRegistrationOtpEmail = async ({ email, name, otp, expiresMinutes = 10 }) => {
  await sendEmail({
    to: email,
    subject: 'Your Uttar Siri verification code',
    html: buildOtpEmailHtml({ name, otp, expiresMinutes }),
    text: buildOtpEmailText({ name, otp, expiresMinutes }),
  });
};

export const sendWelcomeEmail = async ({ email, name }) => {
  await sendEmail({
    to: email,
    subject: 'Welcome to Uttar Siri — Freshness Delivered to Your Doorstep',
    html: buildWelcomeEmailHtml({ name }),
    text: buildWelcomeEmailText({ name }),
  });
};

export default {
  sendEmail,
  sendPasswordResetEmail,
  sendRegistrationOtpEmail,
  sendWelcomeEmail,
};
