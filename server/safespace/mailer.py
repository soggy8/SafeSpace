import json
import logging
import smtplib
from dataclasses import dataclass
from email.message import EmailMessage

from safespace.config import Settings

log = logging.getLogger("safespace")


@dataclass
class SentMail:
    to: str
    subject: str
    body: str


class Mailer:
    def send(self, to: str, subject: str, body: str) -> None:
        raise NotImplementedError


class LogMailer(Mailer):
    def __init__(self) -> None:
        self.sent: list[SentMail] = []

    def send(self, to: str, subject: str, body: str) -> None:
        self.sent.append(SentMail(to=to, subject=subject, body=body))
        log.info(json.dumps({"mail": True, "to": to, "subject": subject, "body": body}))


class SmtpMailer(Mailer):
    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    def send(self, to: str, subject: str, body: str) -> None:
        if not self.settings.smtp_host:
            LogMailer().send(to, subject, body)
            return
        message = EmailMessage()
        message["From"] = self.settings.smtp_from
        message["To"] = to
        message["Subject"] = subject
        message.set_content(body)
        with smtplib.SMTP(self.settings.smtp_host, self.settings.smtp_port, timeout=10) as client:
            client.starttls()
            if self.settings.smtp_user and self.settings.smtp_password:
                client.login(self.settings.smtp_user, self.settings.smtp_password)
            client.send_message(message)


def build_mailer(settings: Settings) -> Mailer:
    if settings.smtp_host:
        return SmtpMailer(settings)
    return LogMailer()
