import nodemailer from 'nodemailer';

let cachedSmtpBundle = null;
let cachedSmtpSignature = '';
let cachedEtherealTransport = null;

export function hasConfiguredWebhook() {
  return Boolean(process.env.EMAIL_WEBHOOK_URL?.trim());
}

export function hasConfiguredBrevo() {
  return Boolean(process.env.BREVO_API_KEY?.trim() && (process.env.EMAIL_FROM || process.env.SMTP_USER));
}

export function hasConfiguredResend() {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

export function hasConfiguredSmtp() {
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.replace(/\s+/g, '');
  const host =
    process.env.SMTP_HOST?.trim() ||
    (user && /@(gmail|googlemail)\.com$/i.test(user) ? 'smtp.gmail.com' : '');
  return Boolean(host && user && pass);
}

export function getMailTransportStatus() {
  if (hasConfiguredWebhook()) return { configured: true, provider: 'webhook' };
  if (hasConfiguredBrevo()) return { configured: true, provider: 'brevo' };
  if (hasConfiguredResend()) return { configured: true, provider: 'resend' };
  if (hasConfiguredSmtp()) return { configured: true, provider: 'smtp' };
  return { configured: false, provider: 'test' };
}

function buildOtpEmailContent(otp, purpose) {
  const subjectMap = {
    register: 'Your GCP-2.0 account verification code',
    login: 'Your GCP-2.0 sign-in verification code',
    verify_email: 'Confirm your email address for GCP-2.0',
    forgot_password: 'GCP-2.0 password reset code',
  };

  const titleMap = {
    register: 'Complete your account setup',
    login: 'Sign-in verification',
    verify_email: 'Confirm your email address',
    forgot_password: 'Reset your password',
  };

  const subject = subjectMap[purpose] || 'Your GCP-2.0 verification code';
  const heading = titleMap[purpose] || 'Verification code';

  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${subject}</title>
  </head>
  <body style="margin: 0; padding: 24px 12px; background-color: #F2F5F9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; color: #0F172A;">
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width: 480px; margin: 0 auto; background-color: #FFFFFF; border-radius: 12px; border: 1px solid #DCE3EE;">
      <tr>
        <td style="padding: 24px;">
          <p style="margin: 0 0 6px; font-size: 18px; font-weight: 700; color: #2563EB;">GCP-2.0</p>
          <p style="margin: 0 0 14px; font-size: 15px; font-weight: 600; color: #0F172A;">${heading}</p>
          <p style="margin: 0 0 18px; font-size: 14px; line-height: 21px; color: #475569;">
            Use the 6-digit verification code below in the GCP-2.0 app. This code expires in 10 minutes.
          </p>
          <div style="background-color: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 10px; padding: 14px; text-align: center; margin-bottom: 18px;">
            <span style="font-size: 26px; font-weight: 700; letter-spacing: 4px; color: #0F172A;">${otp}</span>
          </div>
          <p style="margin: 0; font-size: 12px; line-height: 18px; color: #64748B;">
            You received this automated transactional email because an action was requested for your GCP-2.0 account. If this was not you, no action is needed.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = `GCP-2.0 - ${heading}\n\nYour 6-digit verification code is: ${otp}\nThis code expires in 10 minutes.\n\nIf you did not request this, you can safely ignore this message.`;

  return { subject, heading, html, text };
}

async function sendViaWebhook(toEmail, content) {
  const url = process.env.EMAIL_WEBHOOK_URL.trim();
  const secret = process.env.EMAIL_WEBHOOK_SECRET?.trim() || '';
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      secret,
      to: toEmail,
      subject: content.subject,
      text: content.text,
      html: content.html,
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`Email webhook returned HTTP ${response.status}${body ? `: ${body.slice(0, 140)}` : ''}`);
  }
  const data = await response.json().catch(() => ({ ok: true }));
  if (data && data.ok === false) {
    throw new Error(data.error || 'Email webhook rejected request');
  }
  console.log(`[Email:webhook] sent -> ${toEmail}`);
  return { mode: 'smtp', previewUrl: null };
}

async function sendViaBrevoApi(toEmail, content) {
  const apiKey = process.env.BREVO_API_KEY.trim();
  const senderEmail = (process.env.EMAIL_FROM || process.env.SMTP_USER || '').trim();
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-key': apiKey,
      Accept: 'application/json',
    },
    body: JSON.stringify({
      sender: { name: 'GCP-2.0', email: senderEmail },
      to: [{ email: toEmail }],
      subject: content.subject,
      htmlContent: content.html,
      textContent: content.text,
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Brevo API error (${response.status}): ${errText.slice(0, 160)}`);
  }
  console.log(`[Email:brevo] sent -> ${toEmail}`);
  return { mode: 'smtp', previewUrl: null };
}

async function sendViaResendApi(toEmail, content) {
  const apiKey = process.env.RESEND_API_KEY.trim();
  const from = process.env.RESEND_FROM?.trim() || 'GCP-2.0 <onboarding@resend.dev>';
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      from,
      to: [toEmail],
      subject: content.subject,
      html: content.html,
      text: content.text,
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Resend API error (${response.status}): ${errText.slice(0, 160)}`);
  }
  console.log(`[Email:resend] sent -> ${toEmail}`);
  return { mode: 'smtp', previewUrl: null };
}

async function getSmtpTransporter() {
  if (hasConfiguredSmtp()) {
    const smtpUser = process.env.SMTP_USER.trim();
    const smtpPass = process.env.SMTP_PASS.replace(/\s+/g, '');
    const host =
      process.env.SMTP_HOST?.trim() ||
      (/@(gmail|googlemail)\.com$/i.test(smtpUser) ? 'smtp.gmail.com' : '');
    const port = Number(process.env.SMTP_PORT || 465);
    const secure =
      process.env.SMTP_SECURE !== undefined
        ? process.env.SMTP_SECURE === 'true'
        : port === 465;

    const from = process.env.SMTP_FROM?.trim() || `"GCP-2.0" <${smtpUser}>`;
    const signature = `${host}:${port}:${secure}:${smtpUser}:${smtpPass}:${from}`;

    if (cachedSmtpBundle && cachedSmtpSignature === signature) {
      return cachedSmtpBundle;
    }

    cachedSmtpSignature = signature;
    cachedSmtpBundle = {
      mode: 'smtp',
      from,
      replyTo: smtpUser,
      port,
      transporter: nodemailer.createTransport({
        host,
        port,
        secure,
        family: 4,
        pool: !process.env.VERCEL,
        maxConnections: 3,
        maxMessages: 50,
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      }),
    };

    return cachedSmtpBundle;
  }

  if (!cachedEtherealTransport) {
    const testAccount = await nodemailer.createTestAccount();
    cachedEtherealTransport = {
      mode: 'test',
      from: `"GCP-2.0" <${testAccount.user}>`,
      port: testAccount.smtp.port,
      transporter: nodemailer.createTransport({
        host: testAccount.smtp.host,
        port: testAccount.smtp.port,
        secure: testAccount.smtp.secure,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass,
        },
      }),
    };
  }

  return cachedEtherealTransport;
}

export async function sendOtpEmail(toEmail, otp, purpose) {
  const content = buildOtpEmailContent(otp, purpose);

  // 1. HTTPS email webhook (e.g. Google Apps Script GmailApp over port 443)
  if (hasConfiguredWebhook()) {
    return sendViaWebhook(toEmail, content);
  }

  // 2. Brevo HTTP API (port 443, works with Gmail sender on free tier)
  if (hasConfiguredBrevo()) {
    return sendViaBrevoApi(toEmail, content);
  }

  // 3. Resend HTTP API (port 443)
  if (hasConfiguredResend()) {
    return sendViaResendApi(toEmail, content);
  }

  // 4. Direct SMTP (works locally, on Vercel, or on port 2525)
  if (hasConfiguredSmtp()) {
    const { transporter, from, replyTo, port } = await getSmtpTransporter();
    try {
      await transporter.sendMail({
        from,
        replyTo,
        to: toEmail,
        subject: content.subject,
        text: content.text,
        html: content.html,
        headers: {
          'Auto-Submitted': 'auto-generated',
          'X-Auto-Response-Suppress': 'OOF, AutoReply',
        },
      });
      console.log(`[Email:smtp] ${purpose} -> ${toEmail}`);
      return { mode: 'smtp', previewUrl: null };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('535') || msg.includes('BadCredentials') || msg.includes('EAUTH')) {
        throw new Error(
          `Email login rejected for ${process.env.SMTP_USER}. Check your mail credentials.`
        );
      }
      if (
        (msg.toLowerCase().includes('timeout') || msg.includes('ETIMEDOUT')) &&
        [25, 465, 587].includes(port)
      ) {
        throw new Error(
          'Mail port is blocked by the hosting provider. Configure EMAIL_WEBHOOK_URL, BREVO_API_KEY, or SMTP port 2525 on the server.'
        );
      }
      throw err;
    }
  }

  try {
    const { transporter, from } = await getSmtpTransporter();
    const info = await transporter.sendMail({
      from,
      to: toEmail,
      subject: content.subject,
      text: content.text,
      html: content.html,
    });
    const previewUrl = nodemailer.getTestMessageUrl(info) || null;
    console.log(`[Email:test] ${purpose} -> ${toEmail} | OTP=${otp} | Preview=${previewUrl}`);
    return { mode: 'test', previewUrl };
  } catch (err) {
    console.warn(`[Email:fallback] Test mailer unavailable (${err.message}). OTP=${otp}`);
    return { mode: 'test', previewUrl: null };
  }
}
