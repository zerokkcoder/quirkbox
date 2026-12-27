import nodemailer from "nodemailer";

export function mailTransport() {
  const env = process.env;
  if (env.SEND_REAL_EMAIL !== "true" || !env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS || !env.SMTP_FROM) {
    throw Error("Email delivery unavailable");
  }
  const port = Number(env.SMTP_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error("Invalid SMTP port");
  return nodemailer.createTransport({
    host: env.SMTP_HOST, port, secure: port === 465, requireTLS: true,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
    disableFileAccess: true, disableUrlAccess: true,
  });
}

export async function sendMail(email: string, subject: string, text: string) {
  const env = process.env;
  await mailTransport().sendMail({
    from: { name: env.SMTP_FROM_NAME || "StarRudder", address: env.SMTP_FROM },
    to: email, subject, text,
  });
}

export async function sendCode(email: string, code: string, zh: boolean, purpose: string) {
  const action = purpose === "delete" ? (zh ? "删除账号" : "account deletion")
    : purpose === "change" ? (zh ? "更换邮箱" : "email change") : (zh ? "登录" : "sign-in");
  await sendMail(email, zh ? "星舵工坊 · " + action + "验证码" : "StarRudder · " + action + " code",
    zh ? "你正在进行" + action + "操作。验证码为 " + code + "，10 分钟内有效，仅限本次操作。请勿向任何人透露。如非本人操作，请忽略此邮件。"
      : "Your StarRudder " + action + " code is " + code + ". It expires in 10 minutes. Never share it. Ignore this email if you did not request it.");
}
