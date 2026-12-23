import nodemailer from "nodemailer";
import dotenv from "dotenv";
dotenv.config();

const sendEmail = async (to, subject, message, headers = {}) => {
  try {
    const gmailUser = process.env.GMAIL_USER || process.env.GMAIL_USERNAME;
    const gmailPass = process.env.GMAIL_PASS || process.env.GMAIL_PASSCODE;

    if (!gmailUser || !gmailPass) {
      throw new Error(
        "Gmail credentials missing: set GMAIL_USER and GMAIL_PASS in .env"
      );
    }

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: gmailUser,
        pass: gmailPass,
      },
    });

    const mailOption = {
      from: gmailUser,
      to,
      subject,
      html: message,
      headers,
    };

    const res = await transporter.sendMail(mailOption);
    console.log(res);
  } catch (error) {
    console.log(error);
    throw error;
  }
};
export default sendEmail;
