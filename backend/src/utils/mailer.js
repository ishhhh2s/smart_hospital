// Optional e-mail delivery. Works only when SMTP_* variables are configured in .env
let transporter = null;
if (process.env.SMTP_HOST) {
  const nodemailer = require('nodemailer');
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
}

const emailEnabled = () => Boolean(transporter);

async function sendMail(to, subject, text) {
  if (!transporter || !to) return false;
  try {
    await transporter.sendMail({
      from: process.env.MAIL_FROM || 'Smart Hospital <no-reply@smarthospital.local>',
      to,
      subject,
      text,
    });
    return true;
  } catch (err) {
    console.error('E-mail failed:', err.message);
    return false;
  }
}

module.exports = { sendMail, emailEnabled };
