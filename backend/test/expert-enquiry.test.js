process.env.NODE_ENV = "test";
process.env.MONGODB_URI ||= "mongodb://127.0.0.1:27017/trimmer_auth_test";
process.env.JWT_SECRET ||= "test-jwt-secret-with-more-than-thirty-two-characters";
process.env.OAUTH_STATE_SECRET ||= "test-oauth-secret-with-more-than-thirty-two-characters";
process.env.RECOVERY_KEY_SECRET ||= "test-recovery-secret-with-more-than-thirty-two-characters";
process.env.EXPERT_EMAIL = "expert@example.com";
delete process.env.SMTP_USER;
delete process.env.SMTP_PASS;
delete process.env.GMAIL_SCRIPT_URL;

const test = require("node:test");
const assert = require("node:assert/strict");
const app = require("../src/app");
const { expertEnquiryEmail } = require("../src/services/mailer");

const validEnquiry = {
  name: "Alex Rivera",
  email: "alex@example.com",
  note: "I would like advice on the textured crop.",
  topics: ["Hairstyle consultation"],
  recommendation: {
    id: "hair-crop",
    title: "Textured crop",
    kind: "hair"
  }
};

async function withServer(run) {
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await run(base);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

function post(base, body) {
  return fetch(`${base}/expert/enquiries`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
}

test("expert enquiry email includes recommendation, question, and reply-to user", () => {
  const message = expertEnquiryEmail(validEnquiry);
  assert.match(message.subject, /Textured crop/);
  assert.match(message.text, /Enquiry type: Recommendation-based consultation/);
  assert.match(message.text, /alex@example.com/);
  assert.match(message.text, /hair-crop/);
  assert.match(message.text, /Hairstyle consultation/);
  assert.match(message.text, /I would like advice on the textured crop/);
});

test("general expert enquiry email has no recommendation and is labelled clearly", () => {
  const { recommendation, ...general } = validEnquiry;
  const message = expertEnquiryEmail(general);
  assert.match(message.subject, /general consultation/i);
  assert.match(message.text, /Enquiry type: General consultation/);
  assert.match(message.text, /none — general consultation/);
  assert.doesNotMatch(message.text, /hair-crop/);
  assert.match(message.html, /General consultation/);
});

test("invalid expert enquiry is rejected before sending", async () => {
  await withServer(async (base) => {
    const response = await post(base, { ...validEnquiry, email: "not-an-email" });
    assert.equal(response.status, 400);
    const body = await response.json();
    assert.equal(body.error, "Check the enquiry details and try again.");
  });
});

test("expert enquiry without a recommendation is accepted for validation", async () => {
  await withServer(async (base) => {
    const { recommendation, ...rest } = validEnquiry;
    const response = await post(base, rest);
    assert.equal(response.status, 503);
    const body = await response.json();
    assert.equal(body.delivered, undefined);
    assert.match(body.error, /SMTP|email delivery|not configured/i);
  });
});

test("expert enquiry does not claim delivery when SMTP is not configured", async () => {
  await withServer(async (base) => {
    const response = await post(base, validEnquiry);
    assert.equal(response.status, 503);
    const body = await response.json();
    assert.equal(body.delivered, undefined);
    assert.match(body.error, /SMTP|email delivery|not configured/i);
  });
});
