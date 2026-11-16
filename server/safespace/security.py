import base64
import hashlib
import hmac
import secrets

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError

_passwords = PasswordHasher()
_PIN_ROUNDS = 100_000


def hash_password(password: str) -> str:
    return _passwords.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return _passwords.verify(password_hash, password)
    except VerifyMismatchError:
        return False


def new_device_token() -> tuple[str, str]:
    token = secrets.token_urlsafe(32)
    return token, hashlib.sha256(token.encode()).hexdigest()


def hash_pairing_code(code: str) -> str:
    return hashlib.sha256(code.encode()).hexdigest()


def new_pairing_code() -> tuple[str, str]:
    code = f"{secrets.randbelow(1_000_000):06d}"
    return code, hash_pairing_code(code)


def new_pin(pin: str) -> tuple[str, str]:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", pin.encode(), salt, _PIN_ROUNDS, dklen=32)
    return base64.b64encode(digest).decode(), base64.b64encode(salt).decode()


def verify_pin(pin: str, pin_hash: str, pin_salt: str) -> bool:
    salt = base64.b64decode(pin_salt)
    digest = hashlib.pbkdf2_hmac("sha256", pin.encode(), salt, _PIN_ROUNDS, dklen=32)
    actual = base64.b64encode(digest).decode()
    return hmac.compare_digest(actual, pin_hash)


def tokens_match(presented_hash: str, stored_hash: str) -> bool:
    return hmac.compare_digest(presented_hash, stored_hash)
