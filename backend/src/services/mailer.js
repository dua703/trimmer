const nodemailer = require("nodemailer");
const { env } = require("../config/env");

let transport;

function smtpConfigured() {
  return Boolean(env.SMTP_USER && env.SMTP_PASS);
}

function getTransport() {
  if (!transport) {
    transport = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: { user: env.SMTP_USER, pass: env.SMTP_PASS.replace(/\s+/g, "") }
    });
  }
  return transport;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function verificationEmail(firstName, link) {
  const hours = env.EMAIL_VERIFICATION_TTL_HOURS;
  const name = escapeHtml(firstName || "there");
  return {
    subject: "Confirm your Trimmer account",
    text: [
      `Hi ${firstName || "there"},`,
      "",
      "Welcome to Trimmer! Confirm your email address to activate your account:",
      link,
      "",
      `This link expires in ${hours} hours. If you did not create an account, you can ignore this email.`
    ].join("\n"),
    html: `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#4A2040">
        <h2 style="margin-bottom:8px">Welcome to Trimmer, ${name}!</h2>
        <p>Confirm your email address to activate your account.</p>
        <p style="margin:28px 0">
          <a href="${escapeHtml(link)}" style="background:#4A2040;color:#FFF6EF;padding:12px 24px;border-radius:999px;text-decoration:none;font-weight:bold">Confirm email</a>
        </p>
        <p style="font-size:13px;color:#7A534C">Or paste this link into your browser:<br>${escapeHtml(link)}</p>
        <p style="font-size:13px;color:#7A534C">This link expires in ${hours} hours. If you did not create an account, ignore this email.</p>
      </div>`
  };
}

/**
 * Sends the verification email. Without SMTP credentials (development only)
 * the link is printed to the server console so local work is never blocked.
 */
async function sendVerificationEmail(user, link) {
  if (!smtpConfigured()) {
    if (env.NODE_ENV === "production") {
      throw new Error("SMTP is not configured.");
    }
    console.warn(`[mail] SMTP not configured. Verification link for ${user.email}: ${link}`);
    return { delivered: false };
  }

  const message = verificationEmail(user.firstName, link);
  await getTransport().sendMail({
    from: env.MAIL_FROM || env.SMTP_USER,
    to: user.email,
    ...message
  });
  return { delivered: true };
}

async function sendStyleConsultationNotification(consultation) {
  if (!smtpConfigured() || !env.EXPERT_EMAIL) {
    throw new Error("Expert consultation email is not configured.");
  }
  const name = escapeHtml(consultation.customerName);
  const email = escapeHtml(consultation.customerEmail);
  const style = escapeHtml(consultation.styleName);
  const question = escapeHtml(consultation.question);
  const consultationLink = `${env.FRONTEND_URL.replace(/\/+$/, "")}/expert/consultations`;
  await getTransport().sendMail({
    from: env.MAIL_FROM || env.SMTP_USER,
    to: env.EXPERT_EMAIL,
    subject: `New grooming consultation request: ${consultation.styleName}`,
    text: [
      `A consultation request was submitted for ${consultation.styleName} (${consultation.category}).`,
      `From: ${consultation.customerName} <${consultation.customerEmail}>`,
      "",
      consultation.question,
      "",
      `Expert portal: ${consultationLink}`
    ].join("\n"),
    html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#26382d">
      <h2>New grooming consultation</h2>
      <p><strong>Style:</strong> ${style} (${escapeHtml(consultation.category)})</p>
      <p><strong>From:</strong> ${name} &lt;${email}&gt;</p>
      <p style="white-space:pre-wrap">${question}</p>
      <p><a href="${escapeHtml(consultationLink)}">Open the expert response portal</a></p>
    </div>`
  });
  return { delivered: true };
}

async function sendStyleConsultationResponse(consultation) {
  if (!smtpConfigured()) {
    throw new Error("Consultation response email is not configured.");
  }
  const name = escapeHtml(consultation.customerName);
  const style = escapeHtml(consultation.styleName);
  const response = escapeHtml(consultation.expertResponse);
  await getTransport().sendMail({
    from: env.MAIL_FROM || env.SMTP_USER,
    to: consultation.customerEmail,
    subject: `Expert feedback on ${consultation.styleName}`,
    text: [
      `Hi ${consultation.customerName},`,
      "",
      `Your grooming expert has replied about ${consultation.styleName}:`,
      "",
      consultation.expertResponse
    ].join("\n"),
    html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#26382d">
      <h2>Your expert feedback is ready</h2>
      <p>Hi ${name}, here is the response about <strong>${style}</strong>:</p>
      <p style="white-space:pre-wrap">${response}</p>
      <p>You can also find this feedback in your Trimmer style studio.</p>
    </div>`
  });
  return { delivered: true };
}

module.exports = {
  sendStyleConsultationNotification,
  sendStyleConsultationResponse,
  sendVerificationEmail,
  smtpConfigured,
  verificationEmail
};
