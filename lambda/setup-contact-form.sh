#!/bin/bash
# Run this in AWS CloudShell, in the folder where you uploaded zion-contact-form.zip.
# It creates: a private upload bucket, a limited IAM role, the Lambda function and its public URL.
set -euo pipefail

DOMAIN="CHANGE-ME.com"     # <-- the domain that is already verified in SES (example: example.com)
REGION="us-east-1"          # <-- the AWS region where that SES domain lives
TO="frontdesk@zionpt.com,intake@zionpt.com"   # <-- where the messages go (comma separated)

ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
BUCKET="zion-form-uploads-$ACCOUNT"
FROM="noreply@$DOMAIN"
FN="zion-contact-form"
ROLE="zion-contact-form-role"
export AWS_DEFAULT_REGION="$REGION"

[ "$DOMAIN" != "CHANGE-ME.com" ] || { echo "Edit DOMAIN at the top of this script first."; exit 1; }
[ -f zion-contact-form.zip ] || { echo "Upload zion-contact-form.zip to CloudShell first."; exit 1; }

echo "== 0. Checking SES"
echo -n "Domain verified for sending: "; aws sesv2 get-email-identity --email-identity "$DOMAIN" --query VerifiedForSendingStatus --output text
echo -n "Out of SES sandbox (production access): "; aws sesv2 get-account --query ProductionAccessEnabled --output text

echo "== 1. Private upload bucket: $BUCKET"
if [ "$REGION" = "us-east-1" ]; then aws s3api create-bucket --bucket "$BUCKET" >/dev/null
else aws s3api create-bucket --bucket "$BUCKET" --create-bucket-configuration LocationConstraint="$REGION" >/dev/null; fi
aws s3api put-public-access-block --bucket "$BUCKET" --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
aws s3api put-bucket-encryption --bucket "$BUCKET" --server-side-encryption-configuration '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"AES256"}}]}'
aws s3api put-bucket-lifecycle-configuration --bucket "$BUCKET" --lifecycle-configuration '{"Rules":[{"ID":"delete-uploads-after-14-days","Status":"Enabled","Filter":{"Prefix":"uploads/"},"Expiration":{"Days":14}}]}'
aws s3api put-bucket-cors --bucket "$BUCKET" --cors-configuration '{"CORSRules":[{"AllowedOrigins":["https://zionpt.com","https://www.zionpt.com"],"AllowedMethods":["PUT"],"AllowedHeaders":["*"],"MaxAgeSeconds":3000}]}'

echo "== 2. IAM role: $ROLE"
aws iam create-role --role-name "$ROLE" --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}' >/dev/null
aws iam attach-role-policy --role-name "$ROLE" --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
aws iam put-role-policy --role-name "$ROLE" --policy-name zion-contact-form --policy-document "{
  \"Version\":\"2012-10-17\",
  \"Statement\":[
    {\"Effect\":\"Allow\",\"Action\":[\"s3:PutObject\",\"s3:GetObject\"],\"Resource\":\"arn:aws:s3:::$BUCKET/uploads/*\"},
    {\"Effect\":\"Allow\",\"Action\":[\"ses:SendEmail\",\"ses:SendRawEmail\"],\"Resource\":\"arn:aws:ses:$REGION:$ACCOUNT:identity/$DOMAIN\"}
  ]}"
echo "Waiting for the role to be ready..."; sleep 12

echo "== 3. Lambda function: $FN"
aws lambda create-function --function-name "$FN" --runtime nodejs22.x --handler index.handler \
  --role "arn:aws:iam::$ACCOUNT:role/$ROLE" --zip-file fileb://zion-contact-form.zip --timeout 30 --memory-size 512 \
  --environment "Variables={BUCKET=$BUCKET,FROM_EMAIL=$FROM,TO_EMAIL=$TO,ALLOWED_ORIGINS=https://zionpt.com\,https://www.zionpt.com}" >/dev/null

echo "== 4. Public URL for the form"
aws lambda create-function-url-config --function-name "$FN" --auth-type NONE >/dev/null
aws lambda add-permission --function-name "$FN" --statement-id FunctionURLAllowPublicAccess --action lambda:InvokeFunctionUrl --principal "*" --function-url-auth-type NONE >/dev/null
aws lambda add-permission --function-name "$FN" --statement-id FunctionURLInvokeFunction --action lambda:InvokeFunction --principal "*" --invoked-via-function-url >/dev/null 2>&1 || true
aws lambda put-function-concurrency --function-name "$FN" --reserved-concurrent-executions 5 >/dev/null 2>&1 || echo "(Skipped the concurrency limit. Optional.)"

echo
echo "DONE. Send me this URL (it is safe to share):"
aws lambda get-function-url-config --function-name "$FN" --query FunctionUrl --output text
