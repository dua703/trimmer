const nodemailer = require("nodemailer");
const { env } = require("../config/env");

let transport;

function smtpConfigured() {
  return Boolean(env.GMAIL_SCRIPT_URL || (env.SMTP_USER && env.SMTP_PASS));
}

async function sendViaHttpsRelay({ to, replyTo, subject, text, html }) {
  const response = await fetch(env.GMAIL_SCRIPT_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ to, replyTo, subject, text, html }),
    redirect: "follow"
  });
  if (!response.ok) {
    throw new Error(`HTTPS mail relay failed with status ${response.status}`);
  }
}

function getTransport() {
  if (!transport) {
    transport = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: { user: env.SMTP_USER, pass: env.SMTP_PASS.replace(/\s+/g, "") },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 12000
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
  if (env.GMAIL_SCRIPT_URL) {
    await sendViaHttpsRelay({
      to: user.email,
      subject: message.subject,
      text: message.text,
      html: message.html
    });
    return { delivered: true };
  }
  await getTransport().sendMail({
    from: env.MAIL_FROM || env.SMTP_USER,
    to: user.email,
    ...message
  });
  return { delivered: true };
}

function expertEnquiryEmail({ name, email, note, topics, recommendation }) {
  const safeName = escapeHtml(name);
  const safeEmail = escapeHtml(email);
  const safeNote = escapeHtml(note).replace(/\n/g, "<br>");
  const topicList = topics.map((topic) => escapeHtml(topic)).join(", ");
  const hasRecommendation = Boolean(recommendation?.id && recommendation?.title && recommendation?.kind);
  const enquiryType = hasRecommendation ? "Recommendation-based consultation" : "General consultation";
  const lookTitle = hasRecommendation ? escapeHtml(recommendation.title) : "";
  const lookId = hasRecommendation ? escapeHtml(recommendation.id) : "";
  const lookKind = hasRecommendation ? escapeHtml(recommendation.kind) : "";
  const recommendationText = hasRecommendation
    ? [
        `Recommendation: ${recommendation.title}`,
        `Recommendation ID: ${recommendation.id}`,
        `Category: ${recommendation.kind}`
      ]
    : ["Recommendation: none — general consultation"];
  const recommendationHtml = hasRecommendation
    ? `<p><strong>Recommendation:</strong> ${lookTitle}<br>
        <strong>ID:</strong> ${lookId}<br>
        <strong>Category:</strong> ${lookKind}</p>`
    : "<p><strong>Recommendation:</strong> none — general consultation</p>";
  return {
    subject: hasRecommendation
      ? `Trimmer expert enquiry: ${recommendation.title}`
      : "Trimmer expert enquiry: general consultation",
    text: [
      `New Style Studio ${hasRecommendation ? "recommendation-based" : "general"} enquiry from ${name} <${email}>`,
      "",
      `Enquiry type: ${enquiryType}`,
      `Specialities: ${topics.join(", ")}`,
      ...recommendationText,
      "",
      "Question:",
      note,
      "",
      "Reply directly to this email to contact the user."
    ].join("\n"),
    html: `
      <div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#4A2040">
        <h2 style="margin-bottom:8px">New Style Studio enquiry</h2>
        <p><strong>Enquiry type:</strong> ${escapeHtml(enquiryType)}</p>
        <p><strong>From:</strong> ${safeName} &lt;${safeEmail}&gt;</p>
        <p><strong>Specialities:</strong> ${topicList}</p>
        ${recommendationHtml}
        <p><strong>Question:</strong><br>${safeNote}</p>
        <p style="font-size:13px;color:#7A534C">Reply to this email to contact the user.</p>
      </div>`
  };
}

async function sendExpertEnquiry(enquiry) {
  if (!env.EXPERT_EMAIL) {
    const error = new Error("No expert recipient is configured.");
    error.status = 503;
    error.expose = true;
    throw error;
  }
  if (!smtpConfigured()) {
    const error = new Error("Email delivery is not configured. SMTP credentials are required to send expert enquiries.");
    error.status = 503;
    error.expose = true;
    throw error;
  }

  const message = expertEnquiryEmail(enquiry);
  try {
    if (env.GMAIL_SCRIPT_URL) {
      await sendViaHttpsRelay({
        to: env.EXPERT_EMAIL,
        replyTo: enquiry.email,
        subject: message.subject,
        text: message.text,
        html: message.html
      });
      return { delivered: true };
    }
    const info = await getTransport().sendMail({
      from: env.MAIL_FROM || env.SMTP_USER,
      to: env.EXPERT_EMAIL,
      replyTo: enquiry.email,
      ...message
    });
    if (!info || (info.rejected && info.rejected.length > 0)) {
      const error = new Error("The enquiry email was not accepted.");
      error.status = 503;
      error.expose = true;
      throw error;
    }
    return { delivered: true };
  } catch (error) {
    transport = undefined;
    if (error.status) {
      throw error;
    }
    const failure = new Error("The enquiry email could not be sent. Try again later.");
    failure.status = 503;
    failure.expose = true;
    throw failure;
  }
}

module.exports = { sendVerificationEmail, verificationEmail, smtpConfigured, sendExpertEnquiry, expertEnquiryEmail };
