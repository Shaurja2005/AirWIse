#!/usr/bin/env bash
set -euo pipefail

# Deploy AirWise to Google Cloud Run.
# Prerequisite: gcloud auth login, gcloud config set project <PROJECT_ID>,
# and secret `gemini-api-key` created in Secret Manager (optional).

REGION="${REGION:-asia-south1}"
SERVICE="${SERVICE:-airwise}"
GEMINI_MODEL="${GEMINI_MODEL:-gemini-3.8-flash}"

gcloud run deploy "${SERVICE}" \
  --source . \
  --region "${REGION}" \
  --allow-unauthenticated \
  --set-env-vars "NODE_ENV=production,GEMINI_MODEL=${GEMINI_MODEL}" \
  --set-secrets "GEMINI_API_KEY=gemini-api-key:latest" \
  --memory 256Mi \
  --cpu 1 \
  --concurrency 80 \
  --min-instances 0 \
  --max-instances 5
