#!/usr/bin/env bash
# Set MSG91 + Send SMS hook secrets for project qtblgcipsbemiichpvjq.
# Usage:
#   export MSG91_AUTH_KEY=... MSG91_FLOW_ID=... MSG91_SENDER_ID=... SEND_SMS_HOOK_SECRET='v1,whsec_...'
#   optional: export MSG91_OTP_VAR=OTP
#   ./scripts/set-msg91-sms-secrets.sh

set -euo pipefail

PROJECT_REF="${SUPABASE_PROJECT_REF:-qtblgcipsbemiichpvjq}"

: "${MSG91_AUTH_KEY:?Set MSG91_AUTH_KEY}"
: "${MSG91_FLOW_ID:?Set MSG91_FLOW_ID}"
: "${MSG91_SENDER_ID:?Set MSG91_SENDER_ID}"
: "${SEND_SMS_HOOK_SECRET:?Set SEND_SMS_HOOK_SECRET (from Auth → Hooks → Send SMS)}"

MSG91_OTP_VAR="${MSG91_OTP_VAR:-OTP}"

npx supabase secrets set \
  --project-ref "$PROJECT_REF" \
  "MSG91_AUTH_KEY=${MSG91_AUTH_KEY}" \
  "MSG91_FLOW_ID=${MSG91_FLOW_ID}" \
  "MSG91_SENDER_ID=${MSG91_SENDER_ID}" \
  "MSG91_OTP_VAR=${MSG91_OTP_VAR}" \
  "SEND_SMS_HOOK_SECRET=${SEND_SMS_HOOK_SECRET}"

echo "Secrets set on ${PROJECT_REF}. Redeploy is not required for secret changes."
echo "Hook URL: https://${PROJECT_REF}.supabase.co/functions/v1/send-sms"
