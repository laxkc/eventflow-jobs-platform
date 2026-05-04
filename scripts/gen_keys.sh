#!/bin/sh
# Generate JWT RS256 keypair for the Auth service.
set -e

mkdir -p keys
if [ -f keys/jwt_private.pem ]; then
  echo "keys/jwt_private.pem already exists. Delete it first to regenerate."
  exit 0
fi

openssl genpkey -algorithm RSA -out keys/jwt_private.pem -pkeyopt rsa_keygen_bits:2048
openssl rsa -in keys/jwt_private.pem -pubout -out keys/jwt_public.pem
chmod 600 keys/jwt_private.pem
echo "Wrote keys/jwt_private.pem and keys/jwt_public.pem"
