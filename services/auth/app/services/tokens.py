from __future__ import annotations

import base64
from datetime import datetime, timedelta, timezone
from functools import lru_cache
from typing import Any
from uuid import UUID, uuid4

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.rsa import RSAPrivateKey, RSAPublicKey
from jose import jwt

from services.auth.app.config import Settings, get_settings

ALGO = "RS256"
KID = "auth-key-1"


@lru_cache
def _keys() -> tuple[RSAPrivateKey, RSAPublicKey]:
    s = get_settings()
    priv_bytes = s.jwt_private_key_path.read_bytes()
    pub_bytes = s.jwt_public_key_path.read_bytes()
    priv = serialization.load_pem_private_key(priv_bytes, password=None)
    pub = serialization.load_pem_public_key(pub_bytes)
    return priv, pub  # type: ignore[return-value]


def _private_pem() -> bytes:
    return get_settings().jwt_private_key_path.read_bytes()


def _public_pem() -> bytes:
    return get_settings().jwt_public_key_path.read_bytes()


def issue_token_pair(user_id: UUID, email: str, settings: Settings | None = None) -> dict[str, str]:
    s = settings or get_settings()
    now = datetime.now(timezone.utc)
    access_claims: dict[str, Any] = {
        "sub": str(user_id),
        "email": email,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(seconds=s.jwt_access_ttl_seconds)).timestamp()),
        "iss": s.jwt_issuer,
        "aud": s.jwt_audience,
        "type": "access",
        "jti": str(uuid4()),
    }
    refresh_claims: dict[str, Any] = {
        "sub": str(user_id),
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(seconds=s.jwt_refresh_ttl_seconds)).timestamp()),
        "iss": s.jwt_issuer,
        "aud": s.jwt_audience,
        "type": "refresh",
        "jti": str(uuid4()),
    }
    pem = _private_pem()
    access = jwt.encode(access_claims, pem, algorithm=ALGO, headers={"kid": KID})
    refresh = jwt.encode(refresh_claims, pem, algorithm=ALGO, headers={"kid": KID})
    return {"access_token": access, "refresh_token": refresh}


def decode_token(token: str, *, expected_type: str) -> dict[str, Any]:
    s = get_settings()
    claims = jwt.decode(
        token,
        _public_pem(),
        algorithms=[ALGO],
        audience=s.jwt_audience,
        issuer=s.jwt_issuer,
    )
    if claims.get("type") != expected_type:
        raise ValueError(f"Wrong token type: {claims.get('type')!r}, expected {expected_type!r}")
    return claims


def _b64url_uint(val: int) -> str:
    blen = (val.bit_length() + 7) // 8
    return base64.urlsafe_b64encode(val.to_bytes(blen, "big")).rstrip(b"=").decode("ascii")


def jwks() -> dict[str, Any]:
    _, pub = _keys()
    nums = pub.public_numbers()
    return {
        "keys": [
            {
                "kty": "RSA",
                "use": "sig",
                "alg": ALGO,
                "kid": KID,
                "n": _b64url_uint(nums.n),
                "e": _b64url_uint(nums.e),
            }
        ]
    }
